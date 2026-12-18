// The text of /robots.txt and /sitemap.xml (spec: "The public pages for
// search engines"). Pure, so the request's origin is the only input.

/** The pages a search engine may index, besides nothing else. */
export const INDEXABLE_PATHS = ['/', '/privacy', '/terms'] as const

export function robotsTxt(origin: string): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${origin}/sitemap.xml`,
    '',
  ].join('\n')
}

export function sitemapXml(origin: string): string {
  const urls = INDEXABLE_PATHS.map(
    (path) => `  <url><loc>${origin}${path}</loc></url>`,
  )
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}
