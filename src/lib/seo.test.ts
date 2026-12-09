import { describe, expect, it } from 'vitest';
import { createRootRoute, createRoute, createRouter } from '@tanstack/react-router';
import { applySeoPolicy, artistSchema, breadcrumbSchema, isPublicSeoPath, PUBLIC_SEO_PAGES } from './seo';
describe('SEO visibility boundaries', () => {
  it.each(['/settings/profile', '/messages', '/admin/users', '/checkout/return', '/earnings', '/upload', '/stream-studio', '/artist-store/orders', '/deck'])('keeps %s out of search', (path) => {
    expect(isPublicSeoPath(path)).toBe(false);
  });
  it.each(['/', '/music-distribution', '/artists', '/artist/real-id', '/blog/public-story', '/music-store'])('keeps %s public', (path) => {
    expect(isPublicSeoPath(path)).toBe(true);
  });
  it('excludes retired redirects from the sitemap', () => {
    expect(PUBLIC_SEO_PAGES['/tunevio']).toBeUndefined();
  });
  it('uses canonical artist identity in breadcrumbs', () => {
    const schema = breadcrumbSchema('/artist/public-id', 'Aisa Spade');
    expect(schema.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Tunevio', item: 'https://tunevio.com/' },
      { '@type': 'ListItem', position: 2, name: 'Aisa Spade', item: 'https://tunevio.com/artist/public-id' },
    ]);
  });
  it('does not invent artist awards, members or verification', () => {
    const schema = artistSchema({ name: 'Aisa Spade', url: 'https://tunevio.com/artist/public-id', genre: 'Hip-Hop' });
    expect(schema.mainEntity).toEqual({ '@type': 'MusicGroup', '@id': 'https://tunevio.com/artist/public-id#artist', name: 'Aisa Spade', url: 'https://tunevio.com/artist/public-id', genre: 'Hip-Hop' });
  });
});

describe('SEO route head integration', () => {
  it('supports asynchronous heads and does not wrap shared routes twice', async () => {
    const root = createRootRoute();
    const page = createRoute({ getParentRoute: () => root, path: '/music-distribution', head: async () => ({ meta: [{ title: 'Music Distribution | Tunevio' }] }) });
    const router = createRouter({ routeTree: root.addChildren([page]) });
    applySeoPolicy(Object.values(router.routesById));
    const wrapped = page.options.head;
    applySeoPolicy(Object.values(router.routesById));
    expect(page.options.head).toBe(wrapped);
    const head = await page.options.head?.({ params: {} } as Parameters<NonNullable<typeof page.options.head>>[0]);
    expect(head?.links).toContainEqual({ rel: 'canonical', href: 'https://tunevio.com/music-distribution' });
    expect(head?.scripts).toHaveLength(1);
    expect(head?.meta).toContainEqual({ title: 'Music Distribution | Tunevio' });
  });
});
