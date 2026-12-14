import type { MetadataRoute } from 'next';
import { SITE_URL } from '../lib/site';
import { getAllDraws } from '../lib/drawsServer';
import { GUIDES } from '../lib/guides';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const pages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/hot-numbers`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/draw`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${SITE_URL}/guide`, changeFrequency: 'monthly', priority: 0.7 },
    ...GUIDES.map((g) => ({
      url: `${SITE_URL}/guide/${g.slug}`,
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.5 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${SITE_URL}/contact`, changeFrequency: 'yearly', priority: 0.3 },
  ];

  try {
    const draws = await getAllDraws();
    for (const d of draws) {
      pages.push({
        url: `${SITE_URL}/draw/${d.draw_no}`,
        lastModified: d.draw_date,
        changeFrequency: 'yearly',
        priority: d.draw_no === draws[0]?.draw_no ? 0.9 : 0.6,
      });
    }
  } catch {
    // DB 연결 실패 시 기본 페이지만 제공
  }
  return pages;
}
