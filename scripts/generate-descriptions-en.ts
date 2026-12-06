/**
 * Generate English Business Descriptions using AI
 *
 * For MT businesses missing short_desc_en, generates a 1-2 sentence
 * English description using Claude Haiku from:
 * - Business name, category, tags, address, rating
 * - Website content (if available, scraped)
 *
 * Usage:
 *   source .env.local && npx tsx scripts/generate-descriptions-en.ts
 *   source .env.local && npx tsx scripts/generate-descriptions-en.ts --apply --limit=100
 *   source .env.local && npx tsx scripts/generate-descriptions-en.ts --apply --limit=500
 */

import Anthropic from '@anthropic-ai/sdk';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL!;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const MT_SITE_ID = '4d025761-0a0f-41b7-b03d-684bd1159dc9';

const args = process.argv.slice(2);
const applyChanges = args.includes('--apply');
const limitArg = args.find(a => a.startsWith('--limit='))?.split('=')[1];
const BATCH_LIMIT = limitArg ? parseInt(limitArg) : 5;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>;
const H = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' };

async function supaGet(path: string): Promise<AnyRow[]> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: H });
  if (!res.ok) throw new Error(`GET ${res.status}`);
  return res.json();
}

async function supaPatch(id: string, data: AnyRow) {
  await fetch(`${SUPABASE_URL}/rest/v1/businesses?id=eq.${id}`, {
    method: 'PATCH', headers: { ...H, Prefer: 'return=minimal' }, body: JSON.stringify(data),
  });
}

async function scrapeWebsite(url: string): Promise<string> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36', Accept: 'text/html' },
      signal: AbortSignal.timeout(6000), redirect: 'follow',
    });
    if (!res.ok) return '';
    const html = await res.text();
    const parts: string[] = [];

    const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
    if (titleMatch) parts.push(`Title: ${titleMatch[1].trim()}`);

    const metaDesc = html.match(/<meta[^>]*name=["']description["'][^>]*content=["']([^"']+)["']/i);
    if (metaDesc) parts.push(`Description: ${metaDesc[1].trim()}`);

    const ogDesc = html.match(/<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']+)["']/i);
    if (ogDesc && ogDesc[1] !== metaDesc?.[1]) parts.push(`About: ${ogDesc[1].trim()}`);

    const headings = html.matchAll(/<h[1-3][^>]*>([^<]{3,100})<\/h[1-3]>/gi);
    const headingTexts: string[] = [];
    for (const m of headings) {
      const text = m[1].replace(/<[^>]+>/g, '').trim();
      if (text.length >= 3 && text.length <= 100) headingTexts.push(text);
    }
    if (headingTexts.length > 0) parts.push(`Key points: ${headingTexts.slice(0, 6).join('; ')}`);

    const aboutMatch = html.match(/(?:about|services|what we do|our mission)[^<]*<\/[^>]+>\s*(?:<[^>]+>)*\s*([^<]{20,400})/i);
    if (aboutMatch) parts.push(`About: ${aboutMatch[1].trim()}`);

    return parts.join('\n').slice(0, 1500);
  } catch {
    return '';
  }
}

async function generateDescription(
  client: Anthropic,
  biz: AnyRow,
  websiteContent: string,
  categoryName: string,
): Promise<string> {
  const prompt = `Write a concise 1-2 sentence English description for this local business listing. Be factual and helpful.

Business: ${biz.display_name}
Category: ${categoryName || 'Local Business'}
Location: ${biz.address_full || `${biz.city || 'Middletown'}, NY`}
Rating: ${biz.avg_rating ? `${biz.avg_rating}/5 (${biz.review_count || 0} reviews)` : 'N/A'}
Phone: ${biz.phone || 'N/A'}
${websiteContent ? `\nWebsite info:\n${websiteContent}` : ''}

Rules:
- Write 1-2 sentences only (40-80 words max)
- Start with what the business does/offers
- Mention location if relevant (neighborhood, street)
- If highly rated, mention it briefly
- Do NOT use phrases like "Welcome to" or "We are proud to"
- Do NOT make up services not mentioned in the data
- Output ONLY the description text, no quotes or labels`;

  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 200,
    messages: [{ role: 'user', content: prompt }],
  });

  return (response.content[0] as { text: string }).text.trim();
}

async function main() {
  console.log('📝 AI English Description Generator for MT Businesses');
  console.log(`   Mode: ${applyChanges ? '✅ APPLY' : '👀 DRY RUN'}`);
  console.log(`   Limit: ${BATCH_LIMIT}\n`);

  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });

  // Get MT businesses without short_desc_en, sorted by rating (best first)
  const allBiz: AnyRow[] = [];
  let offset = 0;
  while (allBiz.length < BATCH_LIMIT + 500) {
    const data = await supaGet(
      `businesses?select=id,display_name,display_name_zh,short_desc_en,address_full,city,phone,website_url,avg_rating,review_count,ai_tags&site_id=eq.${MT_SITE_ID}&is_active=eq.true&order=avg_rating.desc.nullslast&limit=500&offset=${offset}`
    );
    if (!data || data.length === 0) break;
    allBiz.push(...data);
    offset += 500;
    if (data.length < 500) break;
  }

  // Filter to those without descriptions
  const needsDesc = allBiz.filter(b => !(b.short_desc_en || '').trim()).slice(0, BATCH_LIMIT);
  console.log(`📊 Total MT businesses: ${allBiz.length}`);
  console.log(`📊 Already have description: ${allBiz.length - needsDesc.length}`);
  console.log(`📊 Need description: ${needsDesc.length}\n`);

  // Load categories for these businesses
  const catMap = new Map<string, string>();
  for (let i = 0; i < needsDesc.length; i += 100) {
    const chunk = needsDesc.slice(i, i + 100).map(b => b.id);
    const cats = await supaGet(
      `business_categories?select=business_id,categories(name_en)&business_id=in.(${chunk.join(',')})`
    );
    cats.forEach(bc => {
      if (bc.categories?.name_en) catMap.set(bc.business_id, bc.categories.name_en);
    });
  }

  let generated = 0, scraped = 0, errors = 0;

  for (let i = 0; i < needsDesc.length; i++) {
    const biz = needsDesc[i];
    const name = (biz.display_name || '').slice(0, 40);
    const cat = catMap.get(biz.id) || '';

    process.stdout.write(`  [${i + 1}/${needsDesc.length}] ${name.padEnd(42)} `);

    try {
      let websiteContent = '';
      if (biz.website_url) {
        process.stdout.write('🌐 ');
        websiteContent = await scrapeWebsite(biz.website_url);
        if (websiteContent) scraped++;
      }

      const desc = await generateDescription(client, biz, websiteContent, cat);
      generated++;

      console.log(`✅ (${desc.length} chars${websiteContent ? ' +web' : ''})`);

      if (applyChanges) {
        await supaPatch(biz.id, { short_desc_en: desc });
      } else {
        console.log(`     → ${desc.slice(0, 100)}...`);
      }
    } catch (err) {
      errors++;
      console.log(`❌ ${err instanceof Error ? err.message.slice(0, 60) : 'error'}`);
    }

    // Rate limit: ~50ms between calls
    await new Promise(r => setTimeout(r, 50));
  }

  console.log('\n══════════════════════════════════════');
  console.log(`  Generated: ${generated}`);
  console.log(`  With website data: ${scraped}`);
  console.log(`  Errors: ${errors}`);
  console.log(`  Cost: ~$${(generated * 0.0003).toFixed(2)} (Haiku)`);
  console.log('══════════════════════════════════════');
}

main().catch(console.error);
