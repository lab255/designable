import type { MetadataRoute } from 'next';
import { docs } from '@/lib/docs';
import { site } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/product', '/pricing', '/docs', ...docs.map((doc) => `/docs/${doc.slug}`), '/changelog', '/contact', '/privacy'].map((path) => ({ url: site.url + path }));
}
