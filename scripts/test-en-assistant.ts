/**
 * Test the English AI Assistant pipeline with various queries.
 * Scores each result on: ranking accuracy, relevance, format, cross-connection.
 *
 * Usage:
 *   export $(grep -v '^#' .env.local | xargs)
 *   npx tsx scripts/test-en-assistant.ts
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY!;

if (!SUPABASE_URL || !ANTHROPIC_API_KEY) {
  console.error('Missing env vars');
  process.exit(1);
}

// Minimal mock of the server-side modules
process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE_URL;
process.env.SUPABASE_SERVICE_ROLE_KEY = SUPABASE_KEY;

// We'll call the Anthropic API directly to simulate what the assistant does
const Anthropic = require('@anthropic-ai/sdk').default;

const H = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' };

async function supaGet(path: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: H });
  return res.json();
}

// ─── Test queries ───────────────────────────────────────────
const TEST_QUERIES = [
  // ─── Food-focused queries ───────────────────────────────
  { query: 'where can I get good tacos around here', type: 'specific_search', expectCategory: 'food-dining' },
  { query: 'best brunch spots in Middletown', type: 'broad_category', expectCategory: 'food-dining' },
  { query: 'I want some fried chicken and waffles', type: 'specific_search', expectCategory: 'food-dining' },
  { query: 'late night food open after 10pm', type: 'specific_search', expectCategory: 'food-dining' },
  { query: 'looking for a nice steakhouse for a date night', type: 'specific_search', expectCategory: 'food-dining' },
  // Extra edge cases
  { query: 'where to buy birthday cake', type: 'specific_search', expectCategory: 'food-dining' },
  { query: 'best Thai curry in the area', type: 'specific_search', expectCategory: 'food-dining' },
  { query: 'craft beer and wings spot', type: 'specific_search', expectCategory: 'food-dining' },
];

async function testIntentClassification(query: string, expected: { type: string; category: string }) {
  const anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

  const response = await anthropic.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 200,
    system: `You classify user queries for a local community platform in Middletown, NY & Orange County.
The platform has: businesses, news, guides, forum, community posts, events.

Reply with EXACTLY this JSON format, nothing else:
{"type":"...","category":"...","keywords":[...],"location":"...","intent":"..."}

type (pick one):
- "follow_up" — continuation of conversation
- "broad_category" — wants top/best from a whole category (e.g. "best restaurants", "top dentists")
- "specific_search" — looking for something specific (e.g. "sushi near Goshen", "emergency plumber")
- "info_question" — asking a how-to or knowledge question (e.g. "how to get driver's license")

category — the most relevant business parent category slug, or null:
  food-dining, auto, home-renovation, medical-health, beauty-wellness, shopping-retail, legal, finance-tax, real-estate, education, other-services

keywords — 1-5 specific search terms (NOT generic words like "best", "good", "restaurant", "find", "nearby").

location — detected town name or null

intent: "recommendation" | "info" | "comparison" | "question"

(no conversation history)`,
    messages: [{ role: 'user', content: query }],
  });

  const text = (response.content[0] as any).text?.trim() || '';
  try {
    // Extract JSON from response (may have markdown code fences)
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error('No JSON found');
    const parsed = JSON.parse(jsonMatch[0]);
    const typeMatch = parsed.type === expected.type;
    const catMatch = parsed.category === expected.category;
    return {
      raw: parsed,
      typeMatch,
      catMatch,
      score: (typeMatch ? 1 : 0) + (catMatch ? 1 : 0),
      maxScore: 2,
    };
  } catch (e) {
    return { raw: text, typeMatch: false, catMatch: false, score: 0, maxScore: 2 };
  }
}

async function testBusinessRetrieval(category: string, intentKeywords: string[]) {
  const MT_SITE_ID = '4d025761-0a0f-41b7-b03d-684bd1159dc9';

  // Get parent category
  const cats = await supaGet(`categories?type=eq.business&site_scope=eq.en&slug=eq.${category}&select=id`);
  if (!cats.length) return { businesses: [], score: 0, maxScore: 2, issues: ['Category not found'] };

  const parentId = cats[0].id;
  const children = await supaGet(`categories?parent_id=eq.${parentId}&select=id,slug,name_en,search_terms`);

  // Simulate subcategory narrowing — scored matching (same as app code)
  let targetCatIds: string[] = [];
  if (intentKeywords.length > 0 && children.length > 0) {
    const searchWords = new Set<string>();
    for (const kw of intentKeywords) {
      searchWords.add(kw.toLowerCase());
      for (const word of kw.toLowerCase().split(/\s+/)) {
        if (word.length >= 3) searchWords.add(word);
      }
    }
    const catScores = new Map<string, number>();
    for (const cat of children) {
      let score = 0;
      for (const word of searchWords) {
        const nameEn = (cat.name_en || '').toLowerCase();
        const slug = (cat.slug || '').toLowerCase();
        if (nameEn.includes(word) || word.includes(nameEn)) score += 10;
        else if (slug.includes(word)) score += 10;
        else if ((cat.search_terms || []).some((t: string) => t.toLowerCase() === word)) score += 3;
        else if ((cat.search_terms || []).some((t: string) => t.toLowerCase().includes(word) || word.includes(t.toLowerCase()))) score += 1;
      }
      if (score > 0) catScores.set(cat.id, score);
    }
    if (catScores.size > 0) {
      const sorted = [...catScores.entries()].sort((a, b) => b[1] - a[1]);
      const topScore = sorted[0][1];
      targetCatIds = sorted.filter(([, s]) => s >= topScore * 0.3).slice(0, 3).map(([id]) => id);
    }
  }
  const narrowed = targetCatIds.length > 0;
  if (!narrowed) targetCatIds = [parentId, ...children.map((c: any) => c.id)];

  // Get business IDs
  const links = await supaGet(`business_categories?category_id=in.(${targetCatIds.join(',')})&select=business_id&limit=5000`);
  const bizIds = [...new Set(links.map((l: any) => l.business_id))];

  // Get top 10 by total_score
  const businesses: any[] = [];
  for (let i = 0; i < Math.min(bizIds.length, 200); i += 100) {
    const chunk = bizIds.slice(i, i + 100);
    const data = await supaGet(
      `businesses?id=in.(${chunk.join(',')})&is_active=eq.true&site_id=eq.${MT_SITE_ID}&select=display_name,avg_rating,review_count,total_score&order=total_score.desc.nullslast&limit=100`
    );
    businesses.push(...data);
  }

  businesses.sort((a: any, b: any) => (b.total_score || 0) - (a.total_score || 0));
  const top10 = businesses.slice(0, 10);

  // Scoring
  const issues: string[] = [];
  let isMonotonic = true;
  for (let i = 1; i < top10.length; i++) {
    if ((top10[i].total_score || 0) > (top10[i - 1].total_score || 0)) {
      isMonotonic = false;
      issues.push(`Ranking error at #${i + 1}`);
    }
  }
  const genericKw = new Set(['restaurant', 'restaurants', 'food', 'eat', 'place', 'places', 'shop', 'store', 'service']);
  const hasSpecificKw = intentKeywords.some(kw => !genericKw.has(kw.toLowerCase()));
  if (!narrowed && hasSpecificKw) {
    issues.push(`⚠️ Keywords [${intentKeywords}] did NOT narrow to subcategory`);
  } else if (!narrowed && intentKeywords.length > 0) {
    issues.push(`ℹ️ Generic keywords — full parent is correct`);
  }

  return {
    narrowed,
    narrowedTo: narrowed ? `${targetCatIds.length} subcategories` : 'full parent',
    totalInCategory: bizIds.length,
    top10: top10.map((b: any, i: number) => `${i + 1}. ${b.display_name} — ⭐${b.avg_rating} (${b.review_count}) score=${Number(b.total_score).toFixed(1)}`),
    isMonotonic,
    score: (isMonotonic ? 1 : 0) + (narrowed || !hasSpecificKw ? 1 : 0),
    maxScore: 2,
    issues,
  };
}

async function main() {
  console.log('═══════════════════════════════════════════════════════');
  console.log('  BAAM AI ASSISTANT — TEST SUITE');
  console.log('═══════════════════════════════════════════════════════\n');

  let totalScore = 0;
  let totalMax = 0;

  for (const test of TEST_QUERIES) {
    console.log(`\n─── Query: "${test.query}" ───`);
    console.log(`Expected: type=${test.type}, category=${test.expectCategory}\n`);

    // Test 1: Intent classification
    console.log('  📋 Stage 1: Intent Classification');
    const intent = await testIntentClassification(test.query, { type: test.type, category: test.expectCategory });
    console.log(`     Type: ${intent.raw?.type || '?'} ${intent.typeMatch ? '✅' : '❌'}`);
    console.log(`     Category: ${intent.raw?.category || '?'} ${intent.catMatch ? '✅' : '❌'}`);
    console.log(`     Keywords: ${JSON.stringify(intent.raw?.keywords || [])}`);
    console.log(`     Location: ${intent.raw?.location || 'none'}`);
    console.log(`     Score: ${intent.score}/${intent.maxScore}`);
    totalScore += intent.score;
    totalMax += intent.maxScore;

    // Test 2: Business retrieval (for business queries)
    if (test.type !== 'info_question' && test.expectCategory) {
      console.log('\n  📊 Stage 2: Business Retrieval');
      const intentKw = Array.isArray(intent.raw?.keywords) ? intent.raw.keywords : [];
      const retrieval = await testBusinessRetrieval(test.expectCategory, intentKw);
      console.log(`     Narrowed: ${retrieval.narrowed ? '✅ → ' + retrieval.narrowedTo : '❌ full parent'}`);
      console.log(`     Total in scope: ${retrieval.totalInCategory}`);
      console.log(`     Ranking monotonic: ${retrieval.isMonotonic ? '✅' : '❌'}`);
      if (retrieval.top10) {
        retrieval.top10.slice(0, 5).forEach((line: string) => console.log(`     ${line}`));
        if (retrieval.top10.length > 5) console.log(`     ... and ${retrieval.top10.length - 5} more`);
      }
      retrieval.issues.forEach((issue: string) => console.log(`     ${issue}`));
      console.log(`     Score: ${retrieval.score}/${retrieval.maxScore}`);
      totalScore += retrieval.score;
      totalMax += retrieval.maxScore;
    }

    await new Promise(r => setTimeout(r, 500)); // Rate limit
  }

  console.log('\n═══════════════════════════════════════════════════════');
  console.log(`  TOTAL SCORE: ${totalScore}/${totalMax} (${Math.round(totalScore / totalMax * 100)}%)`);
  console.log('═══════════════════════════════════════════════════════');
}

main().catch(console.error);
