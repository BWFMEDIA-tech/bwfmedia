import type { AnyRoute } from '@tanstack/react-router';

export const SEO_ORIGIN = 'https://tunevio.com';
// Only public destinations, not account tools, redirects or search-result variants.
export const PUBLIC_SEO_PAGES: Record<string, string> = {
  '/': 'Tunevio', '/home': 'Independent Music', '/discover': 'Discover',
  '/artists': 'Artists', '/live': 'Live Music', '/play': 'Play Arena',
  '/leaderboard': 'Artist Leaderboard', '/charts': 'Music Charts',
  '/studio': 'Studio Bookings', '/off-the-block': 'Off Da Block',
  '/videos': 'Music Videos', '/events': 'Music Events', '/pricing': 'Artist Plans',
  '/music-distribution': 'Music Distribution', '/music-store': 'Music Store',
  '/store': 'Tunevio Store', '/artist-store': 'Artist Store', '/mic-drop': 'Mic Drop Arena',
  '/blog': 'Blog', '/contact': 'Contact', '/help': 'Help', '/support': 'Support',
  '/install': 'Install Tunevio', '/network': 'Tunevio Network',
  '/terms': 'Terms of Service', '/privacy': 'Privacy Policy', '/cookie-policy': 'Cookie Policy',
  '/acceptable-use': 'Acceptable Use', '/creator-agreement': 'Creator Agreement',
  '/dmca': 'Copyright Policy', '/refund-policy': 'Refund Policy',
  '/blog/how-to-live-stream-music': 'How to Live Stream Music',
  '/blog/live-stream-music-twitch-youtube-facebook': 'Live Stream Music on Twitch, YouTube and Facebook',
  '/blog/how-artists-get-paid-for-streaming-music': 'How Artists Get Paid for Streaming Music',
  '/blog/can-you-play-music-on-live-stream': 'Can You Play Music on a Live Stream?',
};

export function normalizeSeoPath(path: string) {
  return path === '/' ? '/' : path.replace(/\/+$/, '');
}
export function isPublicSeoPath(path: string) {
  const clean = normalizeSeoPath(path);
  return Boolean(PUBLIC_SEO_PAGES[clean]) || /^\/(artist|blog|videos)\/[^/]+$/.test(clean);
}
export function breadcrumbSchema(path: string, name: string) {
  const clean = normalizeSeoPath(path);
  const parent = '/' + (clean.split('/')[1] ?? '');
  const items = [{ name: 'Tunevio', item: SEO_ORIGIN + '/' }];
  if (parent !== clean && PUBLIC_SEO_PAGES[parent]) {
    items.push({ name: PUBLIC_SEO_PAGES[parent] ?? parent, item: SEO_ORIGIN + parent });
  }
  if (clean !== '/') items.push({ name, item: SEO_ORIGIN + clean });
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, ...item })),
  };
}
export function artistSchema(input: { name: string; url: string; genre?: string | null; bio?: string | null }) {
  return {
    '@context': 'https://schema.org', '@type': 'ProfilePage', url: input.url,
    mainEntity: {
      // MusicGroup includes a solo musical act; no invented members, awards or verification.
      '@type': 'MusicGroup', '@id': input.url + '#artist', name: input.name, url: input.url,
      ...(input.genre ? { genre: input.genre } : {}),
      ...(input.bio ? { description: input.bio } : {}),
    },
  };
}

/** Extend leaf head() definitions, never add canonicals or noindex to the root. */
const seoWrappedRoutes = new WeakSet<AnyRoute>();
export function applySeoPolicy(routes: AnyRoute[]) {
  for (const route of routes) {
    if (route.id === '__root__' || route.children?.length || seoWrappedRoutes.has(route)) continue;
    const originalHead = route.options.head;
    route.update({ head: async (context) => {
      const original = await originalHead?.(context) ?? {};
      const path = normalizeSeoPath(route.fullPath.replace(/\$([\w]+)/g, (_: string, key: string) =>
        encodeURIComponent(String(context.params[key] ?? key))));
      const meta = [...(original.meta ?? [])];
      const titleEntry = meta.find((entry) => entry && 'title' in entry);
      const title = titleEntry && 'title' in titleEntry ? String(titleEntry.title) : `${PUBLIC_SEO_PAGES[path] ?? 'Account'} | Tunevio`;
      const descriptionEntry = meta.find((entry) => entry && 'name' in entry && entry.name === 'description');
      const description = descriptionEntry && 'content' in descriptionEntry ? String(descriptionEntry.content) : `${PUBLIC_SEO_PAGES[path] ?? 'Account tools'} on Tunevio.`;
      const add = (name: string, content: string, property = false) => {
        if (!meta.some((entry) => entry && (property ? 'property' in entry && entry.property === name : 'name' in entry && entry.name === name))) {
          meta.push(property ? { property: name, content } : { name, content });
        }
      };
      if (!titleEntry) meta.push({ title });
      add('description', description); add('og:title', title, true); add('og:description', description, true);
      add('og:type', 'website', true); add('twitter:card', 'summary_large_image');
      // Root twitter defaults otherwise mask individual artist/page names.
      add('twitter:title', title); add('twitter:description', description);
      const publicPage = isPublicSeoPath(path);
      if (!publicPage) {
        const filtered = meta.filter((entry) => !(entry && 'name' in entry && entry.name === 'robots'));
        return { ...original, meta: [...filtered, { name: 'robots', content: 'noindex, follow' }] };
      }
      const existingCanonical = original.links?.find((link) => link?.rel === 'canonical');
      const canonical = existingCanonical?.href ?? SEO_ORIGIN + path;
      // Existing dynamic heads own their canonical identity (legacy artist IDs resolve there).
      const filtered = meta.filter((entry) => !(entry && 'property' in entry && entry.property === 'og:url'));
      filtered.push({ property: 'og:url', content: canonical });
      return {
        ...original, meta: filtered,
        links: [...(original.links ?? []).filter((link) => link?.rel !== 'canonical'), { rel: 'canonical', href: canonical }],
        scripts: [...(original.scripts ?? []), { type: 'application/ld+json', children: JSON.stringify(breadcrumbSchema(new URL(canonical).pathname, title.replace(/\s*[|—]\s*(TUNEVIO|Tunevio).*$/, ''))) }],
      };
    } });
    seoWrappedRoutes.add(route);
  }
}
