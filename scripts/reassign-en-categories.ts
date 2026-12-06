/**
 * Reassign MT (English-site) businesses from zh-scoped categories to en-scoped categories.
 *
 * For each business_categories row where the category is zh-scoped and the business
 * belongs to site mt-en, replace the category_id with the matching en-scoped category.
 *
 * Mapping strategy:
 *   1. Direct slug match: if same slug exists in en scope → use it
 *   2. Manual mapping: zh-only slugs → closest en equivalent
 *   3. No match: skip (will be flagged for manual review)
 *
 * Usage:
 *   source .env.local && npx tsx scripts/reassign-en-categories.ts
 *   source .env.local && npx tsx scripts/reassign-en-categories.ts --apply
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const MT_SITE_ID = '4d025761-0a0f-41b7-b03d-684bd1159dc9';

const applyChanges = process.argv.includes('--apply');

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

// ─── Manual mapping for zh-only slugs → en equivalents ────────────────
const MANUAL_MAP: Record<string, string> = {
  // Food: Chinese-specific → broader en categories
  'food-bubble-tea':     'food-coffee',          // Bubble tea → Coffee & Tea
  'food-dim-sum':        'food-chinese',         // Dim Sum → Chinese
  'food-hotpot':         'food-chinese',         // Hot Pot → Chinese
  'food-noodles':        'food-asian-fusion',     // Noodles → Asian Fusion

  // Medical
  'medical-chinese-medicine': 'medical-acupuncture', // Chinese Medicine → Acupuncture & Holistic
  'medical-internal':         'medical-primary-care', // Internal Medicine → Primary Care

  // Legal
  'legal-immigration':   'legal-immigration-visa', // parent slug → subcategory

  // Education
  'edu-college-prep':    'edu-test-prep',         // College Prep → Test Prep & College Counseling
  'edu-dance':           'edu-music-art',         // Dance → Music, Art & Dance
  'edu-preschool':       'edu-daycare',           // Preschool → Daycare & Preschool

  // Finance
  'finance-business-consulting': 'finance-accounting', // Business Consulting → Accounting
  'finance-payroll':     'finance-bookkeeping',   // Payroll → Bookkeeping & Payroll

  // Home
  'home-furniture':      'shop-furniture',        // Furniture → Shopping: Furniture & Home Goods

  // Auto
  'auto-rental':         'auto-dealer',           // Car Rental → Auto Dealer (closest)

  // Shopping: zh-only subcategories → en equivalents
  'shop-auto-parts':     'auto-repair',           // Auto Parts → Auto Repair
  'shop-books':          'shop-clothing',         // Books → Clothing (general retail, no exact match)
  'shop-convenience':    'food-grocery',          // Convenience Store → Grocery
  'shop-department':     'shop-clothing',         // Department Store → Clothing & Fashion
  'shop-dollar':         'shop-thrift',           // Dollar & Discount → Thrift & Consignment
  'shop-gifts':          'shop-jewelry',          // Gifts & Specialty → Jewelry & Watches (specialty retail)
  'shop-liquor':         'food-liquor-store',     // Liquor & Wine → Liquor & Wine Store
  'shop-pharmacy-beauty': 'medical-pharmacy',     // Pharmacy & Beauty → Pharmacy
  'shop-smoke':          'shop-smoke-vape',       // Smoke & Vape → Smoke & Vape Shop

  // Services
  'svc-daycare-senior':  'svc-senior-care',       // Senior Care → Senior Care & Home Health
  'svc-event-venue':     'svc-wedding',           // Event Venue → Wedding & Event Planning
  'svc-hotel':           'svc-travel',            // Hotel & Lodging → Travel Agency (closest)
  'svc-jewelry':         'shop-jewelry',          // Jewelry & Watch → Jewelry & Watches
  'svc-pawn':            'shop-thrift',           // Pawn → Thrift & Consignment
  'svc-translation':     'svc-printing',          // Translation → Printing & Signs (closest service)
};

async function main() {
  console.log(`🔄 Reassign EN Business Categories — ${applyChanges ? '✅ APPLY' : '👀 DRY RUN'}\n`);

  // 1. Load all categories
  const allCats = await supaGet('categories?type=eq.business&select=id,slug,site_scope,parent_id,name_en');
  const zhCats = new Map<string, AnyRow>();
  const enCats = new Map<string, AnyRow>();
  for (const cat of allCats) {
    if (cat.site_scope === 'zh') zhCats.set(cat.slug, cat);
    if (cat.site_scope === 'en') enCats.set(cat.slug, cat);
  }
  console.log(`📊 Categories: ${zhCats.size} zh, ${enCats.size} en`);

  // 2. Build zh_category_id → en_category_id mapping
  const idMap = new Map<string, string>(); // zh_cat_id → en_cat_id
  const unmapped: string[] = [];

  for (const [slug, zhCat] of zhCats) {
    // Direct slug match
    if (enCats.has(slug)) {
      idMap.set(zhCat.id, enCats.get(slug)!.id);
      continue;
    }
    // Manual mapping
    const mappedSlug = MANUAL_MAP[slug];
    if (mappedSlug && enCats.has(mappedSlug)) {
      idMap.set(zhCat.id, enCats.get(mappedSlug)!.id);
      continue;
    }
    unmapped.push(slug);
  }

  console.log(`📊 Mapped: ${idMap.size}, Unmapped: ${unmapped.length}`);
  if (unmapped.length > 0) {
    console.log(`⚠️ Unmapped zh slugs: ${unmapped.join(', ')}`);
  }

  // 3. Load all MT business IDs
  const mtBiz = await supaGet(`businesses?site_id=eq.${MT_SITE_ID}&is_active=eq.true&select=id`);
  const mtBizIds = new Set(mtBiz.map(b => b.id));
  console.log(`📊 MT businesses: ${mtBizIds.size}`);

  // 4. Load all business_categories
  const allBizCats = await supaGet('business_categories?select=id,business_id,category_id,is_primary');
  const mtBizCats = allBizCats.filter(bc => mtBizIds.has(bc.business_id));
  console.log(`📊 MT business-category assignments: ${mtBizCats.length}`);

  // 5. Reassign
  let updated = 0;
  let skipped = 0;
  let alreadyEn = 0;
  let noMapping = 0;
  let duplicateSkipped = 0;

  // Track existing en-scoped assignments per business to avoid duplicates
  const existingEnAssignments = new Map<string, Set<string>>(); // business_id → set of en_category_ids

  for (const bc of mtBizCats) {
    const zhCatId = bc.category_id;
    const enCatId = idMap.get(zhCatId);

    // Check if already pointing to en-scoped category
    const currentCat = allCats.find(c => c.id === zhCatId);
    if (currentCat?.site_scope === 'en') {
      alreadyEn++;
      continue;
    }

    if (!enCatId) {
      noMapping++;
      const slug = currentCat?.slug || 'unknown';
      if (noMapping <= 5) console.log(`  ⚠️ No mapping for category ${slug} (biz ${bc.business_id.slice(0, 8)}...)`);
      skipped++;
      continue;
    }

    // Check for duplicate: would this create a duplicate (business_id, category_id) pair?
    if (!existingEnAssignments.has(bc.business_id)) {
      existingEnAssignments.set(bc.business_id, new Set());
    }
    const bizEnCats = existingEnAssignments.get(bc.business_id)!;
    if (bizEnCats.has(enCatId)) {
      duplicateSkipped++;
      // Delete the duplicate zh assignment instead of creating a dup
      if (applyChanges) {
        await fetch(`${SUPABASE_URL}/rest/v1/business_categories?id=eq.${bc.id}`, {
          method: 'DELETE',
          headers: { ...H, Prefer: 'return=minimal' },
        });
      }
      continue;
    }
    bizEnCats.add(enCatId);

    if (applyChanges) {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/business_categories?id=eq.${bc.id}`, {
        method: 'PATCH',
        headers: { ...H, Prefer: 'return=minimal' },
        body: JSON.stringify({ category_id: enCatId }),
      });
      if (!res.ok) {
        const err = await res.text();
        if (err.includes('unique') || err.includes('duplicate')) {
          // Duplicate — delete this row instead
          await fetch(`${SUPABASE_URL}/rest/v1/business_categories?id=eq.${bc.id}`, {
            method: 'DELETE',
            headers: { ...H, Prefer: 'return=minimal' },
          });
          duplicateSkipped++;
          continue;
        }
        console.error(`  ❌ PATCH error: ${err.slice(0, 100)}`);
        skipped++;
        continue;
      }
    }
    updated++;
  }

  console.log(`\n📊 Summary:`);
  console.log(`  Updated:           ${updated}`);
  console.log(`  Already en-scoped: ${alreadyEn}`);
  console.log(`  Duplicate removed: ${duplicateSkipped}`);
  console.log(`  No mapping:        ${noMapping}`);
  console.log(`  Skipped (errors):  ${skipped}`);

  if (!applyChanges) {
    console.log(`\n💡 Run with --apply to execute changes`);
  }
}

main().catch(console.error);
