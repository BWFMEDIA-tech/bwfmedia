import { describe, expect, it } from 'vitest';
import { artistSchema, breadcrumbSchema, isPublicSeoPath, PUBLIC_SEO_PAGES } from './seo';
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
