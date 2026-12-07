import { createAdminClient } from '@/lib/supabase/admin';
import { getDefaultSite } from '@/lib/sites';
import { siteUrl } from '@/lib/site-url';
import type { MetadataRoute } from 'next';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRow = Record<string, any>;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const BASE = `${siteUrl()}/en`;
  const supabase = createAdminClient();
  const defaultSite = await getDefaultSite();
  const defaultSiteId = defaultSite?.id ?? '';

  // Fetch all published content slugs
  const [
    { data: articles },
    { data: businesses },
    { data: events },
    { data: threads },
    { data: boards },
  ] = await Promise.all([
    supabase.from('articles').select('slug, updated_at, content_vertical').eq('editorial_status', 'published').eq('site_id', defaultSiteId),
    supabase.from('businesses').select('slug, updated_at').eq('site_id', defaultSiteId).eq('is_active', true).eq('status', 'active'),
    supabase.from('events').select('slug, updated_at').eq('status', 'published').eq('site_id', defaultSiteId),
    supabase.from('forum_threads').select('slug, updated_at, board_id').eq('status', 'published').eq('site_id', defaultSiteId),
    supabase.from('categories_forum').select('id, slug'),
  ]);

  const staticPages: MetadataRoute.Sitemap = [
    { url: BASE, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
    { url: `${BASE}/news`, lastModified: new Date(), changeFrequency: 'hourly', priority: 0.9 },
    { url: `${BASE}/guides`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.9 },
    { url: `${BASE}/businesses`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.8 },
    { url: `${BASE}/forum`, lastModified: new Date(), changeFrequency: 'hourly', priority: 0.8 },
    { url: `${BASE}/discover`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.7 },
    { url: `${BASE}/events`, lastModified: new Date(), changeFrequency: 'daily', priority: 0.7 },
  ];

  const articlePages = ((articles || []) as AnyRow[])
    .filter((a) => String(a.content_vertical || '').startsWith('news_'))
    .map((a) => ({
      url: `${BASE}/news/${a.slug}`,
      lastModified: new Date(a.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.7,
    }));

  const guidePages = ((articles || []) as AnyRow[])
    .filter((a) => String(a.content_vertical || '').startsWith('guide_'))
    .map((a) => ({
      url: `${BASE}/guides/${a.slug}`,
      lastModified: new Date(a.updated_at),
      changeFrequency: 'monthly' as const,
      priority: 0.8,
    }));

  const businessPages = ((businesses || []) as AnyRow[]).map((b) => ({
    url: `${BASE}/businesses/${b.slug}`,
    lastModified: new Date(b.updated_at),
    changeFrequency: 'weekly' as const,
    priority: 0.6,
  }));

  const eventPages = ((events || []) as AnyRow[]).map((e) => ({
    url: `${BASE}/events/${e.slug}`,
    lastModified: new Date(e.updated_at),
    changeFrequency: 'weekly' as const,
    priority: 0.5,
  }));

  const boardSlug = new Map(((boards || []) as AnyRow[]).map((b) => [b.id, b.slug]));
  const threadPages = ((threads || []) as AnyRow[])
    .filter((t) => boardSlug.has(t.board_id))
    .map((t) => ({
      url: `${BASE}/forum/${boardSlug.get(t.board_id)}/${t.slug}`,
      lastModified: new Date(t.updated_at),
      changeFrequency: 'weekly' as const,
      priority: 0.5,
    }));

  return [...staticPages, ...articlePages, ...guidePages, ...businessPages, ...eventPages, ...threadPages];
}
