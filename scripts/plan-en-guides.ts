/**
 * Plan English guides: show top businesses per guide category
 * for cross-referencing in articles.
 *
 * Usage: export $(grep -v '^#' .env.local | xargs) && npx tsx scripts/plan-en-guides.ts
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const MT = '4d025761-0a0f-41b7-b03d-684bd1159dc9';
const H = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` };

async function get(path: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers: H });
  return res.json();
}

const GUIDE_BIZ_MAP: Record<string, string[]> = {
  'Food & Dining': ['food-american', 'food-pizza', 'food-steakhouse', 'food-diner', 'food-mexican', 'food-chinese', 'food-coffee', 'food-bakery', 'food-bar-nightlife', 'food-grocery'],
  'Medical & Health': ['medical-primary-care', 'medical-urgent-care', 'medical-dental', 'medical-pediatrics', 'medical-pharmacy'],
  'Auto & DMV': ['auto-repair', 'auto-dealer', 'auto-tire', 'auto-oil-change', 'auto-car-wash'],
  'Housing & Real Estate': ['realestate-agent', 'realestate-home-inspection', 'realestate-property-mgmt'],
  'Education & Kids': ['edu-daycare', 'edu-tutoring', 'edu-music-art', 'edu-sports', 'edu-driving-school'],
  'Legal': ['legal-personal-injury', 'legal-family', 'legal-immigration-visa', 'legal-dui-traffic', 'legal-estate-planning'],
  'Finance & Tax': ['finance-tax-prep', 'finance-insurance', 'finance-mortgage', 'finance-accounting'],
  'Home Services': ['home-plumbing', 'home-electrical', 'home-hvac', 'home-general-contractor', 'home-landscaping', 'home-roofing'],
  'Beauty & Wellness': ['beauty-hair-salon', 'beauty-barber', 'beauty-nail-salon', 'beauty-fitness-gym', 'beauty-spa-massage'],
  'Shopping': ['shop-hardware', 'shop-furniture', 'shop-electronics', 'shop-pet-supply', 'shop-florist'],
  'Local Services': ['svc-dry-cleaning', 'svc-pet', 'svc-phone-repair', 'svc-storage', 'svc-photography'],
  'Outdoors & Community': ['svc-religious', 'svc-community-org', 'edu-sports'],
};

async function main() {
  const cats = await get('categories?type=eq.business&site_scope=eq.en&select=id,slug,name_en') as any[];
  const slugToId = new Map(cats.map(c => [c.slug, c.id]));

  const guideCats = await get('categories_guide?site_scope=eq.en&is_active=eq.true&select=id,slug,name_en&order=sort_order') as any[];
  console.log(`\n${'═'.repeat(70)}`);
  console.log('  ENGLISH GUIDE CONTENT PLAN — 8 Articles per Category');
  console.log(`${'═'.repeat(70)}\n`);
  console.log(`Guide categories: ${guideCats.length}`);
  guideCats.forEach(c => console.log(`  ${c.slug.padEnd(25)} ${c.name_en}`));

  for (const [label, bizSlugs] of Object.entries(GUIDE_BIZ_MAP)) {
    const catIds = bizSlugs.map(s => slugToId.get(s)).filter(Boolean) as string[];
    if (!catIds.length) continue;

    const links = await get(`business_categories?category_id=in.(${catIds.join(',')})&select=business_id&limit=5000`) as any[];
    const bizIds = [...new Set(links.map(l => l.business_id))];

    let topBiz: any[] = [];
    if (bizIds.length > 0) {
      const chunk = bizIds.slice(0, 100).join(',');
      topBiz = await get(`businesses?id=in.(${chunk})&is_active=eq.true&site_id=eq.${MT}&select=display_name,avg_rating,review_count,total_score,phone,address_full&order=total_score.desc.nullslast&limit=8`) as any[];
    }

    console.log(`\n── ${label} (${bizIds.length} businesses) ──`);
    topBiz.forEach(b => {
      console.log(`  ⭐${b.avg_rating || '?'} (${b.review_count || 0}) ${(b.display_name || '').padEnd(35)} 📞${b.phone || ''} 📍${(b.address_full || '').slice(0, 35)}`);
    });
  }
}

main().catch(console.error);
