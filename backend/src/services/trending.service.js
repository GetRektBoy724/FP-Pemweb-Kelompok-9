import { prisma } from "../lib/prisma.js";

// Trending MVP — rumus transparan dari data internal (spesifikasi §5.4/§10):
//   skor = (berita PUBLISHED terbit ≤ 7 hari) + 2 × (kampanye PUBLISHED dibuat ≤ 7 hari)
// BUKAN tren nasional real-time.
export const TRENDING_FORMULA = "skor = jumlah berita terbit 7 hari terakhir + 2 × jumlah kampanye aktif baru 7 hari terakhir";

export async function getTrendingIssues({ days = 7, limit = 5 } = {}) {
  const since = new Date(Date.now() - days * 86_400_000);
  const [newsRows, campaignRows, issues] = await Promise.all([
    prisma.issueNews.groupBy({
      by: ["issueId"],
      where: { news: { status: "PUBLISHED", publishedAt: { gte: since } } },
      _count: { _all: true },
    }),
    prisma.campaign.groupBy({
      by: ["issueId"],
      where: { status: "PUBLISHED", createdAt: { gte: since } },
      _count: { _all: true },
    }),
    prisma.issue.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, title: true, slug: true, category: true, summary: true, location: true },
    }),
  ]);
  const newsBy = new Map(newsRows.map((r) => [r.issueId, r._count._all]));
  const campBy = new Map(campaignRows.map((r) => [r.issueId, r._count._all]));

  const items = issues
    .map((i) => {
      const newsCount = newsBy.get(i.id) ?? 0;
      const campaignCount = campBy.get(i.id) ?? 0;
      return { ...i, newsCount, campaignCount, score: newsCount + 2 * campaignCount };
    })
    .filter((i) => i.score > 0)
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, limit);

  return { items, meta: { days, since: since.toISOString(), formula: TRENDING_FORMULA } };
}
