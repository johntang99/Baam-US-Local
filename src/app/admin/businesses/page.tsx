import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/admin';
import { getAdminSiteContext } from '@/lib/admin-context';
import BusinessesTable, { ClaimsTable } from './BusinessesTable';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>;

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const mainTabs = [
  { key: 'all', label: 'All Businesses' },
  { key: 'claims', label: 'Pending Claims' },
  { key: 'featured', label: 'Featured' },
];

const statusOptions = [
  { key: '', label: 'All Status' },
  { key: 'active', label: 'Active' },
  { key: 'inactive', label: 'Inactive' },
  { key: 'suspended', label: 'Suspended' },
  { key: 'claimed', label: 'Claimed' },
];

const visibilityOptions = [
  { key: '', label: 'All' },
  { key: 'shown', label: 'Shown on site' },
  { key: 'hidden', label: 'Hidden' },
];

const verificationOptions = [
  { key: '', label: 'All Verification' },
  { key: 'verified', label: 'Verified' },
  { key: 'pending', label: 'Pending' },
  { key: 'unverified', label: 'Unverified' },
  { key: 'rejected', label: 'Rejected' },
];

const planOptions = [
  { key: '', label: 'All Plans' },
  { key: 'free', label: 'Free' },
  { key: 'basic', label: 'Basic' },
  { key: 'premium', label: 'Premium' },
  { key: 'enterprise', label: 'Enterprise' },
];

export default async function AdminBusinessesPage({ searchParams }: Props) {
  const params = await searchParams;
  const ctx = await getAdminSiteContext(params);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const supabase = createAdminClient() as any;

  // Resolve filters from searchParams
  const tab = typeof params.tab === 'string' ? params.tab : 'all';
  const statusFilter = typeof params.status === 'string' ? params.status : '';
  const verificationFilter = typeof params.verification === 'string' ? params.verification : '';
  const planFilter = typeof params.plan === 'string' ? params.plan : '';
  const catFilter = typeof params.cat === 'string' ? params.cat : '';
  const subFilter = typeof params.sub === 'string' ? params.sub : '';
  const visibilityFilter = typeof params.visibility === 'string' ? params.visibility : '';

  // Fetch business categories for filter
  const { data: rawCats } = await supabase
    .from('categories')
    .select('id, name_en, slug, parent_id, icon')
    .eq('type', 'business')
    .eq('site_scope', 'en')
    .order('sort_order', { ascending: true });
  const allCats = (rawCats || []) as AnyRow[];
  const parentCats = allCats.filter((c: AnyRow) => !c.parent_id);
  const activeParentCat = parentCats.find((c: AnyRow) => c.slug === catFilter);
  const childCats = activeParentCat ? allCats.filter((c: AnyRow) => c.parent_id === activeParentCat.id) : [];

  // Page
  const page = Math.max(1, parseInt(typeof params.page === 'string' ? params.page : '1', 10));
  const pageSize = 50;

  // Fetch pending claims count
  const { count: pendingClaimCount } = await supabase
    .from('business_claim_requests')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'pending');

  // Shown/hidden counts for the visibility filter (site only, other filters ignored)
  const [{ count: shownCount }, { count: hiddenCount }] = await Promise.all([
    supabase.from('businesses').select('id', { count: 'exact', head: true }).eq('site_id', ctx.siteId).eq('is_active', true),
    supabase.from('businesses').select('id', { count: 'exact', head: true }).eq('site_id', ctx.siteId).eq('is_active', false),
  ]);
  const visibilityCounts: Record<string, number> = { '': (shownCount || 0) + (hiddenCount || 0), shown: shownCount || 0, hidden: hiddenCount || 0 };

  // Build base URL for filter links
  const baseParams = new URLSearchParams();
  if (params.region) baseParams.set('region', String(params.region));
  if (params.locale) baseParams.set('locale', String(params.locale));

  function filterUrl(overrides: Record<string, string>) {
    const p = new URLSearchParams(baseParams);
    for (const [k, v] of Object.entries(overrides)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    // Preserve existing filters not being overridden
    if (!('tab' in overrides) && tab !== 'all') p.set('tab', tab);
    if (!('status' in overrides) && statusFilter) p.set('status', statusFilter);
    if (!('verification' in overrides) && verificationFilter) p.set('verification', verificationFilter);
    if (!('plan' in overrides) && planFilter) p.set('plan', planFilter);
    if (!('cat' in overrides) && catFilter) p.set('cat', catFilter);
    if (!('sub' in overrides) && subFilter) p.set('sub', subFilter);
    if (!('visibility' in overrides) && visibilityFilter) p.set('visibility', visibilityFilter);
    return `/admin/businesses?${p.toString()}`;
  }

  // Fetch data based on active tab
  let businesses: AnyRow[] = [];
  let totalCount = 0;
  let claims: AnyRow[] = [];
  let crossSiteMatches: Array<{ siteId: string; siteSlug: string; siteName: string; count: number }> = [];

  if (tab === 'claims') {
    // Fetch pending claims
    const { data: rawClaims } = await supabase
      .from('business_claim_requests')
      .select('*')
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(50);
    claims = (rawClaims || []) as AnyRow[];
  } else {
    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;

    const applyBusinessFilters = (q: AnyRow) => {
      let query = q.eq('site_id', ctx.siteId);
      if (tab === 'featured') query = query.eq('is_featured', true);
      if (statusFilter) query = query.eq('status', statusFilter);
      if (verificationFilter) query = query.eq('verification_status', verificationFilter);
      if (planFilter) query = query.eq('current_plan', planFilter);
      if (visibilityFilter === 'shown') query = query.eq('is_active', true);
      if (visibilityFilter === 'hidden') query = query.eq('is_active', false);
      return query;
    };

    // Category filter
    const filterCatSlug = subFilter || catFilter;
    if (filterCatSlug) {
      const matchedCat = allCats.find((c: AnyRow) => c.slug === filterCatSlug);
      if (matchedCat) {
        const filterCatIds: string[] = [matchedCat.id];
        if (!matchedCat.parent_id) {
          filterCatIds.push(
            ...allCats.filter((c: AnyRow) => c.parent_id === matchedCat.id).map((c: AnyRow) => c.id)
          );
        }
        const { data: bizCatRows } = await supabase
          .from('business_categories')
          .select('business_id')
          .in('category_id', filterCatIds)
          .limit(10000);
        const bizIds = Array.from(
          new Set((bizCatRows || []).map((r: AnyRow) => String(r.business_id || '')).filter(Boolean))
        );

        if (bizIds.length === 0) {
          businesses = [];
          totalCount = 0;
        } else {
          // Avoid oversized `in (...)` query URLs by chunking IDs.
          const chunkSize = 200;
          const merged: AnyRow[] = [];
          for (let i = 0; i < bizIds.length; i += chunkSize) {
            const chunk = bizIds.slice(i, i + chunkSize);
            const chunkQuery = applyBusinessFilters(
              supabase
                .from('businesses')
                .select('*')
                .in('id', chunk)
            );
            const { data: rawChunkRows } = await chunkQuery;
            if (rawChunkRows?.length) merged.push(...(rawChunkRows as AnyRow[]));
          }

          merged.sort(
            (a, b) =>
              new Date(String(b.created_at || 0)).getTime() -
              new Date(String(a.created_at || 0)).getTime()
          );

          totalCount = merged.length;
          businesses = merged.slice(from, to + 1);

          // If current site is empty, surface where matching data exists.
          if (totalCount === 0) {
            const siteCounts = new Map<string, number>();
            for (let i = 0; i < bizIds.length; i += chunkSize) {
              const chunk = bizIds.slice(i, i + chunkSize);
              const { data: siteHintRows } = await supabase
                .from('businesses')
                .select('site_id')
                .in('id', chunk);
              for (const row of (siteHintRows || []) as AnyRow[]) {
                const sid = String(row.site_id || '');
                if (!sid) continue;
                siteCounts.set(sid, (siteCounts.get(sid) || 0) + 1);
              }
            }

            const otherSiteIds = Array.from(siteCounts.keys()).filter((sid) => sid !== ctx.siteId);
            if (otherSiteIds.length > 0) {
              const { data: rawSites } = await supabase
                .from('sites')
                .select('id, slug, name')
                .in('id', otherSiteIds);
              const siteRows = (rawSites || []) as AnyRow[];
              crossSiteMatches = siteRows
                .map((site) => ({
                  siteId: String(site.id || ''),
                  siteSlug: String(site.slug || ''),
                  siteName: String(site.name || site.slug || ''),
                  count: siteCounts.get(String(site.id || '')) || 0,
                }))
                .filter((site) => site.siteId && site.siteSlug && site.count > 0)
                .sort((a, b) => b.count - a.count);
            }
          }
        }
      } else {
        let query = applyBusinessFilters(
          supabase
            .from('businesses')
            .select('*', { count: 'exact' })
            .order('created_at', { ascending: false })
        );
        query = query.range(from, to);
        const { data: rawBusinesses, count } = await query;
        businesses = (rawBusinesses || []) as AnyRow[];
        totalCount = count ?? businesses.length;
      }
    } else {
      let query = applyBusinessFilters(
        supabase
          .from('businesses')
          .select('*', { count: 'exact' })
          .order('created_at', { ascending: false })
      );
      query = query.range(from, to);
      const { data: rawBusinesses, count } = await query;
      businesses = (rawBusinesses || []) as AnyRow[];
      totalCount = count ?? businesses.length;
    }
  }

  // Fetch categories for displayed businesses (show all, not just primary)
  const bizCategoryMap: Record<string, string> = {};
  if (businesses.length > 0) {
    const bizIds = businesses.map((b: AnyRow) => b.id);
    const { data: bcRows } = await supabase
      .from('business_categories')
      .select('business_id, categories(name_en)')
      .in('business_id', bizIds)
      .limit(10000);
    // Group by business_id, join category names
    const bizCatNames = new Map<string, string[]>();
    (bcRows || []).forEach((row: AnyRow) => {
      if (row.categories?.name_en) {
        if (!bizCatNames.has(row.business_id)) bizCatNames.set(row.business_id, []);
        bizCatNames.get(row.business_id)!.push(row.categories.name_en);
      }
    });
    for (const [bizId, names] of bizCatNames) {
      bizCategoryMap[bizId] = names.join(', ');
    }
  }

  const from = (page - 1) * pageSize;

  return (
    <div>
      <div className="p-6 space-y-4">
        {/* New business button */}
        <div className="flex justify-end">
          <Link
            href={`/admin/businesses/new?${baseParams.toString()}`}
            className="h-9 px-4 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary/90 inline-flex items-center"
          >
            + Add Business
          </Link>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 bg-bg-page border border-border rounded-lg p-1">
          {mainTabs.map((t) => (
            <Link
              key={t.key}
              href={filterUrl({ tab: t.key === 'all' ? '' : t.key, status: '', verification: '', plan: '', visibility: '', page: '' })}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                tab === t.key
                  ? 'bg-bg-card text-text shadow-sm'
                  : 'text-text-secondary hover:text-text'
              }`}
            >
              {t.label}
              {t.key === 'claims' && (pendingClaimCount || 0) > 0 && (
                <span className="ml-1 badge badge-red text-xs">{pendingClaimCount}</span>
              )}
            </Link>
          ))}
        </div>

        {/* Filter bar (only for all and featured tabs) */}
        {tab !== 'claims' && (
          <div className="flex flex-wrap items-center gap-4">
            {/* Status filter */}
            <div className="flex items-center gap-1">
              {statusOptions.map((opt) => (
                <Link
                  key={opt.key}
                  href={filterUrl({ status: opt.key, page: '' })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                    statusFilter === opt.key
                      ? 'border-primary text-primary bg-primary/5'
                      : 'border-border text-text-muted hover:text-text'
                  }`}
                >
                  {opt.label}
                </Link>
              ))}
            </div>

            {/* Visibility filter (public site shows only is_active businesses) */}
            <div className="flex items-center gap-1">
              {visibilityOptions.map((opt) => (
                <Link
                  key={opt.key}
                  href={filterUrl({ visibility: opt.key, page: '' })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                    visibilityFilter === opt.key
                      ? 'border-primary text-primary bg-primary/5'
                      : 'border-border text-text-muted hover:text-text'
                  }`}
                >
                  {opt.label} ({visibilityCounts[opt.key].toLocaleString()})
                </Link>
              ))}
            </div>

            {/* Verification filter */}
            <div className="flex items-center gap-1">
              {verificationOptions.map((opt) => (
                <Link
                  key={opt.key}
                  href={filterUrl({ verification: opt.key, page: '' })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                    verificationFilter === opt.key
                      ? 'border-primary text-primary bg-primary/5'
                      : 'border-border text-text-muted hover:text-text'
                  }`}
                >
                  {opt.label}
                </Link>
              ))}
            </div>

            {/* Plan filter */}
            <div className="flex items-center gap-1">
              {planOptions.map((opt) => (
                <Link
                  key={opt.key}
                  href={filterUrl({ plan: opt.key, page: '' })}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                    planFilter === opt.key
                      ? 'border-primary text-primary bg-primary/5'
                      : 'border-border text-text-muted hover:text-text'
                  }`}
                >
                  {opt.label}
                </Link>
              ))}
            </div>

            {/* Category filter */}
            <div className="w-full flex flex-wrap items-center gap-1 pt-2 border-t border-border">
              <span className="text-sm text-text-secondary mr-1">Category:</span>
              <Link
                href={filterUrl({ cat: '', sub: '', page: '' })}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                  !catFilter ? 'bg-primary text-white' : 'text-text-secondary hover:text-text hover:bg-bg-page'
                }`}
              >
                All
              </Link>
              {parentCats.map((cat) => (
                <Link
                  key={cat.id}
                  href={filterUrl({ cat: cat.slug, sub: '', page: '' })}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    catFilter === cat.slug ? 'bg-primary text-white' : 'text-text-secondary hover:text-text hover:bg-bg-page'
                  }`}
                >
                  {cat.icon} {cat.name_en}
                </Link>
              ))}
            </div>

            {/* Subcategory filter */}
            {childCats.length > 0 && (
              <div className="w-full flex flex-wrap items-center gap-1">
                <span className="text-sm text-text-secondary mr-1">Subcategory:</span>
                <Link
                  href={filterUrl({ sub: '', page: '' })}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                    !subFilter ? 'bg-primary/15 text-primary' : 'text-text-secondary hover:text-text hover:bg-bg-page'
                  }`}
                >
                  All
                </Link>
                {childCats.map((sub) => (
                  <Link
                    key={sub.id}
                    href={filterUrl({ sub: sub.slug, page: '' })}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                      subFilter === sub.slug ? 'bg-primary/15 text-primary' : 'text-text-secondary hover:text-text hover:bg-bg-page'
                    }`}
                  >
                    {sub.icon} {sub.name_en}
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Content based on tab */}
        {tab === 'claims' ? (
          <ClaimsTable claims={claims} />
        ) : businesses.length === 0 ? (
          <div className="bg-bg-card border border-border rounded-xl p-12 text-center">
            <p className="text-text-muted">No business data available</p>
            <p className="text-sm text-text-muted mt-1">Change filters or create a new business</p>
            {crossSiteMatches.length > 0 && (
              <div className="mt-4 space-y-2">
                <p className="text-sm text-amber-700">
                  This filter has results in other sites. Click to switch:
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {crossSiteMatches.slice(0, 4).map((site) => (
                    <Link
                      key={site.siteId}
                      href={filterUrl({ region: site.siteSlug, locale: ctx.locale, page: '' })}
                      className="px-3 py-1.5 text-xs font-medium rounded-md border border-amber-300 text-amber-800 bg-amber-50 hover:bg-amber-100 transition-colors"
                    >
                      Switch to {site.siteName} ({site.count})
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <BusinessesTable businesses={businesses} siteParams={baseParams.toString()} categoryMap={bizCategoryMap} />
        )}

        {/* Pagination (not for claims tab) */}
        {tab !== 'claims' && (
          <div className="flex items-center justify-between text-sm text-text-muted">
            <span>
              {totalCount === 0
                ? 'Showing 0 of 0'
                : `Showing ${from + 1}-${Math.min(from + businesses.length, totalCount)} of ${totalCount}`}
            </span>
            <div className="flex items-center gap-2">
              {page > 1 && (
                <Link
                  href={filterUrl({ page: String(page - 1) })}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-border hover:bg-bg-page"
                >
                  Previous
                </Link>
              )}
              {from + pageSize < totalCount && (
                <Link
                  href={filterUrl({ page: String(page + 1) })}
                  className="px-3 py-1.5 text-xs font-medium rounded-md border border-border hover:bg-bg-page"
                >
                  Next
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
