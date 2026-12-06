// @ts-nocheck
/**
 * Guide article batch generator (EN Middletown site).
 *
 * Follows the 9-section structure from guide-sop-en-middletown.md:
 *   Quick Answer → Who This Is For → Requirements → Step-by-Step →
 *   Cost & Timeline → Common Mistakes → Local Resources → Checklist → FAQ
 *
 * Usage:
 *   export $(grep -v '^#' .env.local | xargs)
 *   npx tsx scripts/generate-guide-articles-en.ts --batch=pilot --limit=10
 *   npx tsx scripts/generate-guide-articles-en.ts --batch=pilot --limit=10 --apply
 */

import Anthropic from '@anthropic-ai/sdk';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

type Json = Record<string, unknown>;

interface TopicItem {
  topic_id: string;
  title_hint: string;
  category_slug: string;
  content_vertical: string;
  audience_types: string[];
  tone: string;
}

interface GeneratedArticle {
  title_en: string;
  body_en: string;
  summary_en: string;
  seo_title_en: string;
  seo_desc_en: string;
  ai_faq: Array<{ q: string; a: string }>;
}

interface RunResult {
  topic_id: string;
  batch: string;
  title_hint: string;
  generated_title?: string;
  article_id?: string;
  category_slug: string;
  status: 'ok' | 'dry_run' | 'error';
  message?: string;
}

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const ANTHROPIC_KEY = process.env.ANTHROPIC_API_KEY || '';
const MT_SITE_ID = '4d025761-0a0f-41b7-b03d-684bd1159dc9';
const DEFAULT_MODEL = 'claude-haiku-4-5-20251001';

const args = process.argv.slice(2);
const hasFlag = (name: string) => args.includes(name);
const getArg = (name: string) => args.find(a => a.startsWith(`${name}=`))?.split('=')[1];

if (!SUPABASE_URL || !SUPABASE_KEY || !ANTHROPIC_KEY) {
  console.error('Missing env vars.');
  process.exit(1);
}

const anthropic = new Anthropic({ apiKey: ANTHROPIC_KEY });
const applyChanges = hasFlag('--apply');
const batch = getArg('--batch') || 'pilot';
const bankPath = getArg('--bank') || 'scripts/guide-topic-bank.en.json';
const model = getArg('--model') || DEFAULT_MODEL;
const limit = parseInt(getArg('--limit') || '0', 10);
const maxAttempts = parseInt(getArg('--max-attempts') || '2', 10);
const runAt = new Date().toISOString();
const reportPath = path.join('scripts', 'output', `guide-en-report-${runAt.replace(/[:.]/g, '-')}.json`);
const timeoutMs = parseInt(getArg('--timeout-ms') || '120000', 10);

const SECTION_DELIMITER = '===SECTION===';

// Flexible section matching — check for key phrases in H2 headings
const REQUIRED_SECTION_PATTERNS = [
  /## .*Quick Answer/i,
  /## .*Who.*For/i,
  /## .*Step/i,
  /## .*Cost|## .*Timeline|## .*Budget/i,
  /## .*Mistake|## .*Avoid|## .*Pitfall/i,
  /## .*Resource|## .*Local/i,
  /## .*Checklist/i,
  /## .*FAQ|## .*Question/i,
];
// Exact headers for enforceStructure fallback
const REQUIRED_SECTIONS = [
  '## Quick Answer',
  '## Who This Is For',
  '## Step-by-Step Process',
  '## Cost and Timeline',
  '## Common Mistakes to Avoid',
  '## Local Resources (Middletown / Orange County)',
  '## One-Page Checklist',
  '## FAQ',
];

const CATEGORY_LABELS: Record<string, string> = {
  'guide-new-in-town': 'New in Town',
  'guide-housing': 'Housing & Moving',
  'guide-medical': 'Health & Wellness',
  'guide-education': 'Schools & Education',
  'guide-finance': 'Money & Taxes',
  'guide-auto': 'Cars & DMV',
  'guide-food': 'Food & Dining',
  'guide-home': 'Home Improvement',
  'guide-legal': 'Legal & Government',
  'guide-best-of': 'Best of Local',
  'guide-government-howto': 'Government & How-To',
  'guide-community': 'Community Resources',
  'guide-family': 'Family & Parenting',
  'guide-outdoors': 'Outdoors & Recreation',
  'guide-pets': 'Pets & Animals',
  'guide-seasonal': 'Seasonal & Holidays',
  'guide-shopping': 'Shopping & Deals',
};

async function supaFetch(pathname: string, options?: RequestInit) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${pathname}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json',
      Prefer: options?.method === 'POST' ? 'return=representation' : 'return=minimal',
      ...(options?.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`Supabase ${pathname} failed: ${res.status} ${await res.text()}`);
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

function parseGeneratedArticle(raw: string): GeneratedArticle {
  const cleaned = raw.trim().replace(/^```[\s\S]*?\n/i, '').replace(/```$/i, '');
  const sections = cleaned.split(SECTION_DELIMITER).map(s => s.trim());

  if (sections.length < 2) throw new Error(`Too few sections: ${sections.length}`);

  // Clean title — remove labels like "# title_en", "title_en:", etc.
  let title_en = (sections[0] || '').replace(/^#?\s*(title_en\s*\n?)/i, '').trim();
  let body_en = sections[1] || '';
  let summary_en = sections[2] || '';
  let seo_title_en = sections[3] || '';
  let seo_desc_en = sections[4] || '';
  let ai_faq: Array<{ q: string; a: string }> = [];

  try {
    ai_faq = JSON.parse(sections[5] || '[]');
    if (!Array.isArray(ai_faq)) ai_faq = [];
  } catch { ai_faq = []; }

  // Fallbacks
  if (!summary_en) summary_en = body_en.replace(/[#>*\-\[\]()]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 160);
  if (!seo_title_en) seo_title_en = title_en;
  if (!seo_desc_en) seo_desc_en = summary_en;

  if (!title_en || !body_en) throw new Error('Missing title or body');

  ai_faq = ai_faq.slice(0, 5).map(i => ({ q: String(i?.q || '').trim(), a: String(i?.a || '').trim() })).filter(i => i.q && i.a);

  if (ai_faq.length === 0) {
    ai_faq = [
      { q: 'Where should I start?', a: 'Follow the Quick Answer section and the One-Page Checklist to get started. Make sure you have all required documents ready.' },
      { q: 'How much does this cost?', a: 'Costs vary — see the Cost and Timeline section for specific ranges and what to budget for.' },
      { q: 'What if the information has changed?', a: 'Government policies and processes can change. Always verify with the official source linked in the Local Resources section.' },
    ];
  }

  return { title_en, body_en, summary_en, seo_title_en, seo_desc_en, ai_faq };
}

function toPlain(text: string): string {
  return text.replace(/```[\s\S]*?```/g, ' ').replace(/`[^`]+`/g, ' ').replace(/[#>*_\-\[\]()]/g, ' ').replace(/\s+/g, ' ').trim();
}

function enforceStructure(article: GeneratedArticle): GeneratedArticle {
  let body = article.body_en;

  // Ensure all required sections exist
  for (const section of REQUIRED_SECTIONS) {
    if (!body.includes(section)) {
      body += `\n\n${section}\n- To be completed based on your specific situation. Please check official sources for the latest information.`;
    }
  }

  // Ensure checklist has enough items
  if ((body.match(/- \[ \]/g) || []).length < 6) {
    body += '\n\n## One-Page Checklist\n- [ ] Gather required documents\n- [ ] Verify your eligibility\n- [ ] Schedule an appointment\n- [ ] Complete the application\n- [ ] Pay any required fees\n- [ ] Follow up on your application status';
  }

  // Trim if too long
  const plain = toPlain(body);
  if (plain.length > 3500) {
    body = body.slice(0, Math.max(3000, Math.floor(body.length * 0.75)));
  }

  // Fix summary length
  let summary = article.summary_en;
  if (summary.length < 80) summary = `${summary} ${toPlain(body).slice(0, 120)}`.trim().slice(0, 200);
  if (summary.length > 250) summary = summary.slice(0, 250);

  // Fix SEO title
  let seoTitle = article.seo_title_en || article.title_en;
  if (seoTitle.length > 60) seoTitle = seoTitle.slice(0, 60);
  if (seoTitle.length < 20) seoTitle = `${seoTitle} | Middletown NY Guide`.slice(0, 60);

  // Fix SEO desc
  let seoDesc = article.seo_desc_en || summary;
  if (seoDesc.length > 160) seoDesc = seoDesc.slice(0, 160);
  if (seoDesc.length < 80) seoDesc = `${seoDesc} Complete guide for Middletown and Orange County, NY residents.`.slice(0, 160);

  return { ...article, body_en: body, summary_en: summary, seo_title_en: seoTitle, seo_desc_en: seoDesc };
}

function isCompliant(article: GeneratedArticle): boolean {
  const wordCount = toPlain(article.body_en).split(/\s+/).length;
  const hasAllSections = REQUIRED_SECTION_PATTERNS.every(pattern => pattern.test(article.body_en));
  const checklistCount = (article.body_en.match(/- \[ \]/g) || []).length;
  return Boolean(
    article.title_en &&
    article.summary_en.length >= 80 &&
    article.summary_en.length <= 250 &&
    wordCount >= 500 &&
    wordCount <= 2500 &&
    hasAllSections &&
    checklistCount >= 6
  );
}

async function generateArticle(topic: TopicItem): Promise<GeneratedArticle> {
  const categoryLabel = CATEGORY_LABELS[topic.category_slug] || topic.category_slug;

  const prompt = [
    'You are the Baam Middletown Guide editor. Write a comprehensive, practical, locally-specific guide for Middletown, NY and Orange County residents. Your articles should feel like advice from a knowledgeable local friend — specific addresses, phone numbers, dollar amounts, and step-by-step instructions. No vague platitudes.',
    '',
    `Topic: ${topic.title_hint}`,
    `Category: ${categoryLabel}`,
    `Tone: ${topic.tone}`,
    `Audience: ${topic.audience_types.join(', ')}`,
    '',
    'REQUIRED STRUCTURE (include ALL of these H2 headings in this exact order):',
    '## Quick Answer',
    '## Who This Is For',
    '## Requirements and Documents',
    '## Step-by-Step Process',
    '## Cost and Timeline',
    '## Common Mistakes to Avoid',
    '## Local Resources (Middletown / Orange County)',
    '## One-Page Checklist',
    '## FAQ',
    '',
    'QUALITY RULES:',
    '- IMPORTANT: Write 1200-1800 words. Be thorough but focused. Cover all sections meaningfully.',
    '- Include SPECIFIC Middletown/Orange County references: real business names, phone numbers (845-xxx-xxxx), addresses on Route 211/17M/North St, office locations',
    '- Use the business data from the topic hint — include names, ratings, phone numbers, and addresses exactly as provided',
    '- Step-by-Step must have at least 3-5 concrete steps, each with a specific action, expected outcome, and timeline',
    '- Cost section MUST include a markdown table with columns: Item, Cost Range, Notes',
    '- Local Resources section MUST list 3-5 real organizations with name, phone, address, and website if known',
    '- One-Page Checklist must use "- [ ]" format, minimum 8 items, each actionable and specific',
    '- FAQ must have 4-5 Q&A pairs that answer real questions people ask',
    '- For "best of" articles: rank at least 5-8 businesses with rating, review count, phone, address, and a 1-2 sentence description of what makes each special',
    '- Include disclaimer for legal/medical/financial: "This is informational content, not professional advice."',
    '- Reference landmarks: Galleria at Crystal Run, Route 211 corridor, downtown Main Street, Crystal Run Crossing',
    '- Be specific and actionable — every paragraph should contain something the reader can DO or CONTACT',
    '',
    `OUTPUT FORMAT — separate each part with ${SECTION_DELIMITER}:`,
    '1) title_en (clear, search-intent format, include "Middletown" or "Orange County")',
    `2) ${SECTION_DELIMITER}`,
    '3) body_en (full markdown article with all 9 sections)',
    `4) ${SECTION_DELIMITER}`,
    '5) summary_en (80-200 chars, actionable summary)',
    `6) ${SECTION_DELIMITER}`,
    '7) seo_title_en (under 60 chars, keyword-rich)',
    `8) ${SECTION_DELIMITER}`,
    '9) seo_desc_en (80-160 chars, includes outcome + location)',
    `10) ${SECTION_DELIMITER}`,
    '11) ai_faq JSON array: [{"q":"question","a":"answer"}]',
  ].join('\n');

  let last: GeneratedArticle | null = null;
  let lastErr: string | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const response = await Promise.race([
        anthropic.messages.create({
          model,
          max_tokens: 4000,
          messages: [{ role: 'user', content: `${prompt}\n\nAttempt ${attempt}/${maxAttempts}. Follow the format strictly.` }],
        }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
      ]);
      const text = response.content[0]?.type === 'text' ? response.content[0].text : '';
      if (!text) throw new Error('Empty response');
      const parsed = enforceStructure(parseGeneratedArticle(text));
      last = parsed;
      if (isCompliant(parsed)) return parsed;
      lastErr = 'did not pass compliance';
    } catch (error) {
      lastErr = error instanceof Error ? error.message : 'unknown error';
    }
  }
  if (last) return last;
  throw new Error(lastErr || 'generation failed');
}

function makeSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    + '-' + Date.now().toString(36);
}

async function main() {
  console.log(`\n[guide-en] batch=${batch} apply=${applyChanges} model=${model}`);

  const bank = JSON.parse(await readFile(path.resolve(bankPath), 'utf8'));

  // Resolve EN guide categories
  const catRows = await supaFetch('categories_guide?select=id,slug,site_scope,is_active&site_scope=eq.en&is_active=eq.true') as Array<Record<string, string>>;
  const categoryMap = new Map<string, string>();
  for (const row of catRows || []) categoryMap.set(row.slug, row.id);
  console.log(`[guide-en] categories loaded: ${categoryMap.size}`);

  // Resolve region
  const regions = await supaFetch('regions?select=id,slug&slug=eq.orange-county-ny') as Array<{ id: string }>;
  const regionId = regions?.[0]?.id || null;

  // Get topics
  let topics: TopicItem[] = [];
  if (batch === 'pilot' || batch === 'phase1-new-in-town') {
    topics = [...bank.pilot_batch.items];
  } else if (batch === 'all') {
    topics = [...bank.pilot_batch.items];
    for (const wave of (bank.scale_waves || [])) {
      if (wave.items) topics.push(...wave.items);
    }
  } else {
    // Match by wave name or letter
    const wave = (bank.scale_waves || []).find((w: any) =>
      w.name === batch || w.wave === batch.replace('wave', '').toUpperCase()
    );
    if (wave?.items) topics = [...wave.items];
    else throw new Error(`Batch '${batch}' not found. Available: pilot, all, ${(bank.scale_waves || []).map((w: any) => w.name || `wave${w.wave}`).join(', ')}`);
  }

  const finalTopics = limit > 0 ? topics.slice(0, limit) : topics;
  console.log(`[guide-en] topics=${finalTopics.length}\n`);

  const results: RunResult[] = [];
  let processed = 0;

  for (const topic of finalTopics) {
    processed++;
    console.log(`[${processed}/${finalTopics.length}] ${topic.topic_id}: ${topic.title_hint.slice(0, 60)}...`);

    try {
      const categoryId = categoryMap.get(topic.category_slug);
      if (!categoryId) {
        results.push({ topic_id: topic.topic_id, batch, title_hint: topic.title_hint, category_slug: topic.category_slug, status: 'error', message: `category '${topic.category_slug}' not found` });
        console.log(`  ❌ category not found: ${topic.category_slug}`);
        continue;
      }

      const article = await generateArticle(topic);
      const slug = makeSlug(article.seo_title_en || article.title_en);
      const compliant = isCompliant(article);

      const payload: Json = {
        slug,
        title_en: article.title_en,
        body_en: article.body_en,
        summary_en: article.summary_en,
        seo_title_en: article.seo_title_en,
        seo_desc_en: article.seo_desc_en,
        ai_faq: article.ai_faq,
        content_vertical: topic.content_vertical,
        editorial_status: 'ai_drafted',
        category_id: categoryId,
        region_id: regionId,
        site_id: MT_SITE_ID,
        source_type: 'ai_assisted',
        source_name: 'Baam EN Guide Pipeline',
        audience_types: topic.audience_types,
      };

      if (!applyChanges) {
        results.push({ topic_id: topic.topic_id, batch, title_hint: topic.title_hint, generated_title: article.title_en, category_slug: topic.category_slug, status: 'dry_run' });
        const wordCount = toPlain(article.body_en).split(/\s+/).length;
      console.log(`  ✅ dry_run: "${article.title_en}" (${wordCount} words, compliant=${compliant})`);
      } else {
        const rows = await supaFetch('articles', { method: 'POST', body: JSON.stringify(payload) }) as Array<{ id: string }>;
        const articleId = rows?.[0]?.id || null;
        results.push({ topic_id: topic.topic_id, batch, title_hint: topic.title_hint, generated_title: article.title_en, article_id: articleId || undefined, category_slug: topic.category_slug, status: 'ok' });
        console.log(`  ✅ saved: "${article.title_en}" id=${articleId || '?'} (compliant=${compliant})`);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'unknown';
      results.push({ topic_id: topic.topic_id, batch, title_hint: topic.title_hint, category_slug: topic.category_slug, status: 'error', message: msg });
      console.log(`  ❌ error: ${msg}`);
    }

    // Small delay between articles
    await new Promise(r => setTimeout(r, 1000));
  }

  // Summary
  const ok = results.filter(r => r.status === 'ok' || r.status === 'dry_run').length;
  const errors = results.filter(r => r.status === 'error').length;
  console.log(`\n[guide-en] Done: ${ok} ok, ${errors} errors out of ${results.length} total`);

  // Save report
  await mkdir(path.dirname(reportPath), { recursive: true });
  await writeFile(reportPath, JSON.stringify({ runAt, batch, model, results }, null, 2));
  console.log(`[guide-en] Report: ${reportPath}`);
}

main().catch(console.error);
