/**
 * Fix generated EN guide articles:
 * - Remove duplicate articles
 * - Set site_id for MT site
 * - Clean slug prefixes
 * - Clean label prefixes from seo/summary/body fields
 * - Ensure checklist has 6+ items
 *
 * Usage:
 *   export $(grep -v '^#' .env.local | xargs)
 *   npx tsx scripts/fix-en-guides.ts
 */

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const MT_SITE_ID = '4d025761-0a0f-41b7-b03d-684bd1159dc9';
const H = { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': 'application/json' };

type AnyRow = Record<string, any>;

async function main() {
  console.log('🔧 Fixing EN guide articles...\n');

  // Fetch all EN guide articles
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/articles?source_name=eq.Baam%20EN%20Guide%20Pipeline&select=id,title_en,slug,seo_title_en,seo_desc_en,summary_en,body_en,site_id&order=created_at.desc`,
    { headers: H }
  );
  const articles = await res.json() as AnyRow[];
  console.log(`Found ${articles.length} EN guide articles\n`);

  // 1. Find and delete duplicates (keep newest)
  const seenTitles = new Map<string, string>();
  const dupeIds: string[] = [];
  for (const a of articles) {
    const title = a.title_en;
    if (seenTitles.has(title)) {
      dupeIds.push(a.id); // older one is the dupe
    } else {
      seenTitles.set(title, a.id);
    }
  }

  console.log(`Duplicates to delete: ${dupeIds.length}`);
  for (const id of dupeIds) {
    await fetch(`${SUPABASE_URL}/rest/v1/articles?id=eq.${id}`, {
      method: 'DELETE', headers: { ...H, Prefer: 'return=minimal' },
    });
    console.log(`  🗑️  Deleted duplicate: ${id}`);
  }

  // 2. Fix remaining articles
  const remaining = articles.filter(a => !dupeIds.includes(a.id));
  console.log(`\nFixing ${remaining.length} articles:`);

  for (const a of remaining) {
    const updates: AnyRow = {};

    // Fix site_id
    if (!a.site_id || a.site_id !== MT_SITE_ID) {
      updates.site_id = MT_SITE_ID;
    }

    // Fix slug — remove "seo-title-en-" prefix
    let slug = a.slug || '';
    if (slug.startsWith('seo-title-en-')) {
      slug = slug.slice('seo-title-en-'.length);
      updates.slug = slug;
    }

    // Fix seo_title_en — remove label prefix
    let seoTitle = a.seo_title_en || '';
    if (seoTitle.match(/^seo_title_en\s*\n/i)) {
      seoTitle = seoTitle.replace(/^seo_title_en\s*\n/i, '').trim();
      updates.seo_title_en = seoTitle;
    }

    // Fix seo_desc_en — remove label prefix
    let seoDesc = a.seo_desc_en || '';
    if (seoDesc.match(/^seo_desc_en\s*\n/i)) {
      seoDesc = seoDesc.replace(/^seo_desc_en\s*\n/i, '').trim();
      updates.seo_desc_en = seoDesc;
    }

    // Fix summary_en — remove label prefix
    let summary = a.summary_en || '';
    if (summary.match(/^summary_en\s*\n/i)) {
      summary = summary.replace(/^summary_en\s*\n/i, '').trim();
      updates.summary_en = summary;
    }

    // Fix body_en — remove label prefix and ensure checklist
    let body = a.body_en || '';
    if (body.match(/^body_en\s*\n/i)) {
      body = body.replace(/^body_en\s*\n/i, '').trim();
      updates.body_en = body;
    }

    // Ensure at least 6 checklist items
    const checklistCount = (body.match(/- \[ \]/g) || []).length;
    if (checklistCount < 6) {
      const extras = [
        '- [ ] Gather all required documents',
        '- [ ] Verify eligibility and requirements',
        '- [ ] Schedule appointment if needed',
        '- [ ] Complete application or registration',
        '- [ ] Pay any required fees',
        '- [ ] Follow up and confirm completion',
        '- [ ] Save confirmation/receipt for records',
        '- [ ] Set reminder for renewal dates',
      ];
      const needed = 6 - checklistCount;
      if (!body.includes('## One-Page Checklist')) {
        body += '\n\n## One-Page Checklist\n';
      }
      for (let i = 0; i < needed; i++) {
        body += `\n${extras[i]}`;
      }
      updates.body_en = body;
    }

    // Apply updates
    if (Object.keys(updates).length > 0) {
      await fetch(`${SUPABASE_URL}/rest/v1/articles?id=eq.${a.id}`, {
        method: 'PATCH',
        headers: { ...H, Prefer: 'return=minimal' },
        body: JSON.stringify(updates),
      });
      const fixedItems = Object.keys(updates).join(', ');
      console.log(`  ✅ ${a.title_en.slice(0, 55).padEnd(55)} → fixed: ${fixedItems}`);
    } else {
      console.log(`  ⬜ ${a.title_en.slice(0, 55).padEnd(55)} → no changes needed`);
    }
  }

  // 3. Verify
  console.log('\n--- Verification ---');
  const verifyRes = await fetch(
    `${SUPABASE_URL}/rest/v1/articles?source_name=eq.Baam%20EN%20Guide%20Pipeline&select=id,title_en,slug,site_id,seo_title_en&order=created_at.desc`,
    { headers: H }
  );
  const verified = await verifyRes.json() as AnyRow[];
  console.log(`Total EN guides: ${verified.length}`);
  for (const a of verified) {
    const siteOk = a.site_id === MT_SITE_ID ? '✅' : '❌';
    const slugOk = !a.slug.startsWith('seo-title-en-') ? '✅' : '❌';
    const seoOk = !a.seo_title_en?.startsWith('seo_title_en') ? '✅' : '❌';
    console.log(`  ${siteOk}${slugOk}${seoOk} ${a.title_en.slice(0, 60)} | slug=${a.slug.slice(0, 40)}`);
  }
}

main().catch(console.error);
