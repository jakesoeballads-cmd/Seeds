import type { MetadataRoute } from 'next';
import { getUpcomingActivities } from '@/lib/data';

const SITE = 'https://benih.earth';

// Sitemap: halaman publik tetap + kegiatan yang akan datang (yang sudah lewat tidak perlu dicari).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { activities } = await getUpcomingActivities();
  return [
    { url: SITE, changeFrequency: 'daily', priority: 1 },
    ...['/cari', '/daftar', '/masuk', '/privasi', '/syarat'].map((p) => ({ url: SITE + p, changeFrequency: 'monthly' as const, priority: 0.5 })),
    ...activities.map((a) => ({ url: `${SITE}/kegiatan/${a.id}`, changeFrequency: 'weekly' as const, priority: 0.8 })),
  ];
}
