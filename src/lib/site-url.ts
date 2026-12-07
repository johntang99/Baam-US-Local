/**
 * Public base URL of the site (no trailing slash).
 *
 * NEXT_PUBLIC_SITE_URL wins, except a localhost value on a Vercel deploy
 * (a copied local .env), where the project's production domain is used.
 */
export function siteUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || '').replace(/\/+$/, '');
  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const onVercel = Boolean(process.env.VERCEL);
  if (configured && !(onVercel && /localhost|127\.0\.0\.1/.test(configured))) return configured;
  if (vercelProd) return `https://${vercelProd}`;
  return configured || 'http://localhost:6001';
}
