/**
 * Multi-categorize English-site businesses using AI.
 *
 * Each business currently has 1 category. This script uses Claude to assign
 * additional relevant categories (e.g., Texas Roadhouse → American + Steakhouse).
 *
 * Usage:
 *   export $(grep -v '^#' .env.local | xargs)
 *   npx tsx scripts/multi-categorize-en.ts
 *   npx tsx scripts/multi-categorize-en.ts --apply
 *   npx tsx scripts/multi-categorize-en.ts --apply --limit=100
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY!;
const MT_SITE_ID = '4d025761-0a0f-41b7-b03d-684bd1159dc9';

const applyChanges = process.argv.includes('--apply');
const limitArg = parseInt(process.argv.find(a => a.startsWith('--limit='))?.split('=')[1] || '0') || 0;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>;
const H = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' };

async function supaGet(path: string): Promise<AnyRow[]> {
  const all: AnyRow[] = [];
  for (let offset = 0; ; offset += 1000) {
    const sep = path.includes('?') ? '&' : '?';
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}${sep}limit=1000&offset=${offset}`, { headers: H });
    if (!res.ok) throw new Error(`GET ${res.status}: ${await res.text()}`);
    const batch = await res.json();
    all.push(...batch);
    if (batch.length < 1000) break;
  }
  return all;
}

// ─── Build category list for AI prompt ────────────────────────────
interface CatInfo {
  id: string;
  slug: string;
  name_en: string;
  parent_slug: string | null;
}

async function main() {
  console.log(`🏷️  Multi-Categorize EN Businesses — ${applyChanges ? '✅ APPLY' : '👀 DRY RUN'}\n`);

  // 1. Load en-scoped categories
  const allCats = await supaGet('categories?type=eq.business&site_scope=eq.en&select=id,slug,name_en,parent_id');
  const catById = new Map<string, AnyRow>();
  for (const c of allCats) catById.set(c.id, c);

  const parentCats = allCats.filter(c => !c.parent_id);
  const subcats: CatInfo[] = allCats.filter(c => c.parent_id).map(c => ({
    id: c.id,
    slug: c.slug,
    name_en: c.name_en,
    parent_slug: catById.get(c.parent_id)?.slug || null,
  }));

  // Build category list string for the AI prompt (subcategories only — those are what we assign)
  const catListByParent: Record<string, string[]> = {};
  for (const sc of subcats) {
    const pSlug = sc.parent_slug || 'other';
    if (!catListByParent[pSlug]) catListByParent[pSlug] = [];
    catListByParent[pSlug].push(`${sc.slug}: ${sc.name_en}`);
  }
  const catListStr = Object.entries(catListByParent)
    .map(([parent, items]) => {
      const parentName = parentCats.find(p => p.slug === parent)?.name_en || parent;
      return `[${parentName}]\n${items.join('\n')}`;
    })
    .join('\n\n');

  const slugToId = new Map<string, string>();
  for (const sc of subcats) slugToId.set(sc.slug, sc.id);

  // 2. Load MT businesses
  const businesses = await supaGet(
    `businesses?site_id=eq.${MT_SITE_ID}&is_active=eq.true&select=id,display_name,short_desc_en,ai_tags,avg_rating,review_count`
  );
  console.log(`📊 MT businesses: ${businesses.length}`);

  // 3. Load existing category assignments
  const allBizCats = await supaGet('business_categories?select=id,business_id,category_id,is_primary');
  const bizCatMap = new Map<string, Set<string>>(); // business_id → set of category_ids
  for (const bc of allBizCats) {
    if (!bizCatMap.has(bc.business_id)) bizCatMap.set(bc.business_id, new Set());
    bizCatMap.get(bc.business_id)!.add(bc.category_id);
  }

  // 4. Process in batches of 20 using AI
  const BATCH_SIZE = 20;
  const toProcess = limitArg > 0 ? businesses.slice(0, limitArg) : businesses;
  let totalAdded = 0;
  let totalSkipped = 0;
  let batchNum = 0;

  for (let i = 0; i < toProcess.length; i += BATCH_SIZE) {
    batchNum++;
    const batch = toProcess.slice(i, i + BATCH_SIZE);

    // Build business descriptions for AI
    const bizDescriptions = batch.map((b, idx) => {
      const tags = (b.ai_tags || []).filter((t: string) => t !== 'GBP Claimed').slice(0, 5).join(', ');
      const currentCats = [...(bizCatMap.get(b.id) || [])].map(cid => {
        const cat = catById.get(cid);
        return cat ? cat.slug : '?';
      });
      return `${idx + 1}. "${b.display_name}" — ${b.short_desc_en || 'No description'} ${tags ? `| Tags: ${tags}` : ''} | Current: ${currentCats.join(', ') || 'none'}`;
    }).join('\n');

    try {
      const { default: Anthropic } = await import('@anthropic-ai/sdk');
      const anthropic = new Anthropic({ apiKey: ANTHROPIC_API_KEY });

      const response = await anthropic.messages.create({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 2000,
        system: `You are a business categorizer for a local directory platform.

Given a list of businesses, assign 1-3 category slugs to each business from the available categories below.

RULES:
- Assign the MOST SPECIFIC subcategory that fits (e.g., "food-steakhouse" not just "food-american")
- Assign MULTIPLE categories when a business clearly fits more than one (e.g., a steakhouse is also American food)
- Do NOT assign parent categories (e.g., "food-dining" is a parent — assign its children like "food-american")
- Keep existing correct categories, add missing ones
- Maximum 3 categories per business
- For restaurants: consider cuisine type, dining style, and specialty
  · A steakhouse → food-steakhouse + food-american
  · A pizza/Italian place → food-pizza + food-italian
  · A Chinese noodle shop → food-chinese + food-asian-fusion
  · A burger joint with wings → food-burger + food-wings
  · A diner serving breakfast → food-diner + food-american
- For non-food: be precise with subcategory
  · A dentist office → medical-dental (just one is fine)
  · A plumber → home-plumbing (just one)

AVAILABLE CATEGORIES:
${catListStr}

RESPOND with ONLY lines in this format (one per business, same numbering):
1. food-steakhouse, food-american
2. food-pizza, food-italian
3. medical-dental
...`,
        messages: [{ role: 'user', content: bizDescriptions }],
      });

      const text = response.content[0].type === 'text' ? response.content[0].text : '';
      const lines = text.split('\n').filter(l => l.match(/^\d+\.\s/));

      for (const line of lines) {
        const match = line.match(/^(\d+)\.\s*(.+)$/);
        if (!match) continue;
        const idx = parseInt(match[1]) - 1;
        if (idx < 0 || idx >= batch.length) continue;

        const biz = batch[idx];
        const slugs = match[2].split(',').map(s => s.trim()).filter(s => slugToId.has(s));
        const existingCatIds = bizCatMap.get(biz.id) || new Set();

        for (const slug of slugs) {
          const catId = slugToId.get(slug)!;
          if (existingCatIds.has(catId)) continue; // Already assigned

          totalAdded++;
          if (applyChanges) {
            const res = await fetch(`${SUPABASE_URL}/rest/v1/business_categories`, {
              method: 'POST',
              headers: { ...H, Prefer: 'return=minimal' },
              body: JSON.stringify({
                business_id: biz.id,
                category_id: catId,
                is_primary: false,
              }),
            });
            if (!res.ok) {
              const err = await res.text();
              if (!err.includes('duplicate') && !err.includes('unique')) {
                console.error(`  ❌ Insert error for ${biz.display_name}: ${err.slice(0, 80)}`);
              }
              totalAdded--;
              totalSkipped++;
            }
          }

          // Track to avoid duplicate inserts within this run
          existingCatIds.add(catId);
        }
      }

      const progress = Math.min(i + BATCH_SIZE, toProcess.length);
      console.log(`  Batch ${batchNum}: ${progress}/${toProcess.length} processed, +${totalAdded} categories added so far`);

    } catch (err) {
      console.error(`  ❌ Batch ${batchNum} AI error: ${err instanceof Error ? err.message : err}`);
    }

    // Small delay to avoid rate limiting
    if (i + BATCH_SIZE < toProcess.length) {
      await new Promise(r => setTimeout(r, 500));
    }
  }

  console.log(`\n📊 Summary:`);
  console.log(`  Businesses processed: ${toProcess.length}`);
  console.log(`  New category assignments added: ${totalAdded}`);
  console.log(`  Skipped (duplicates/errors):    ${totalSkipped}`);

  if (!applyChanges) {
    console.log(`\n💡 Run with --apply to execute changes`);
  }
}

main().catch(console.error);
