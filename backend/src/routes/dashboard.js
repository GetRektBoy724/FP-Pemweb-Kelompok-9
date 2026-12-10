import { Router } from "express";
import { prisma } from "../lib/prisma.js";
import { ok } from "../lib/response.js";
import { optionalAuth } from "../middleware/optionalAuth.js";

// GET /api/dashboard/summary: publik. Selalu berisi 3 pilar
//   (INFORM / SUPPORT / IMPACT). Kalau ada sesi login, ditambah bagian
//   "me" sesuai role (ADMIN / ORGANIZATION / DONOR).
// GET /api/dashboard/trending: dari data INTERNAL 7 hari terakhir
//   (berita terbit + donasi terverifikasi). Bukan tren real-time.
// Frontend auto-refresh 15 detik; endpoint ini cuma baca, tanpa cache.

const DAY = 24 * 60 * 60 * 1000;
const num = (v) => Number(v ?? 0);

async function publicPillars() {
  const now = new Date();
  const weekAgo = new Date(Date.now() - 7 * DAY);
  const verified = { status: "VERIFIED" };

  const [issues, news, newsThisWeek, activeCampaigns, donated, donors, disbursed, reportedCampaigns] =
    await Promise.all([
      prisma.issue.count({ where: { status: "PUBLISHED" } }),
      prisma.news.count({ where: { status: "PUBLISHED" } }),
      prisma.news.count({ where: { status: "PUBLISHED", publishedAt: { gte: weekAgo } } }),
      prisma.campaign.count({ where: { status: "PUBLISHED", startAt: { lte: now }, endAt: { gte: now } } }),
      prisma.donation.aggregate({ where: verified, _sum: { amount: true }, _count: true }),
      prisma.donation.groupBy({ by: ["donorId"], where: verified }),
      prisma.disbursementReport.aggregate({ _sum: { amount: true }, _count: true }),
      prisma.disbursementReport.groupBy({ by: ["campaignId"] }),
    ]);

  return {
    inform: { publishedIssues: issues, publishedNews: news, newsLast7Days: newsThisWeek },
    support: {
      activeCampaigns,
      totalDonated: num(donated._sum.amount),
      verifiedDonations: donated._count,
      donors: donors.length,
    },
    impact: {
      totalDisbursed: num(disbursed._sum.amount),
      reports: disbursed._count,
      campaignsReported: reportedCampaigns.length,
    },
  };
}

async function adminSection() {
  const [donationsToVerify, organizationsToVerify, campaignsToReview, usersByRole, donationsByStatus, recentAudit] =
    await Promise.all([
      prisma.donation.count({ where: { status: "PROOF_SUBMITTED" } }),
      prisma.organization.count({ where: { verificationStatus: "PENDING" } }),
      prisma.campaign.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } }),
      prisma.user.groupBy({ by: ["role"], _count: true }),
      prisma.donation.groupBy({ by: ["status"], _count: true, _sum: { amount: true } }),
      prisma.auditLog.findMany({
        take: 5,
        orderBy: { createdAt: "desc" },
        include: { actor: { select: { id: true, name: true } } },
      }),
    ]);

  return {
    queue: { donationsToVerify, organizationsToVerify, campaignsToReview },
    stats: {
      usersByRole: usersByRole.map((r) => ({ role: r.role, count: r._count })),
      donationsByStatus: donationsByStatus.map((d) => ({
        status: d.status,
        count: d._count,
        amount: num(d._sum.amount),
      })),
    },
    recentAudit,
  };
}

async function organizationSection(user) {
  if (!user.organization) return { campaignsByStatus: [], totalCollected: 0, totalDisbursed: 0, donationsToVerify: 0 };
  const orgCampaigns = { campaign: { organizationId: user.organization.id } };

  const [campaignsByStatus, collected, disbursed, donationsToVerify] = await Promise.all([
    prisma.campaign.groupBy({ by: ["status"], where: { organizationId: user.organization.id }, _count: true }),
    prisma.donation.aggregate({ where: { ...orgCampaigns, status: "VERIFIED" }, _sum: { amount: true } }),
    prisma.disbursementReport.aggregate({ where: orgCampaigns, _sum: { amount: true } }),
    prisma.donation.count({ where: { ...orgCampaigns, status: "PROOF_SUBMITTED" } }),
  ]);

  return {
    organization: { id: user.organization.id, name: user.organization.name },
    campaignsByStatus: campaignsByStatus.map((c) => ({ status: c.status, count: c._count })),
    totalCollected: num(collected._sum.amount),
    totalDisbursed: num(disbursed._sum.amount),
    donationsToVerify,
  };
}

async function donorSection(user) {
  const [byStatus, verified, campaigns] = await Promise.all([
    prisma.donation.groupBy({ by: ["status"], where: { donorId: user.id }, _count: true }),
    prisma.donation.aggregate({ where: { donorId: user.id, status: "VERIFIED" }, _sum: { amount: true } }),
    prisma.donation.groupBy({ by: ["campaignId"], where: { donorId: user.id, status: "VERIFIED" } }),
  ]);
  return {
    totalDonated: num(verified._sum.amount),
    campaignsSupported: campaigns.length,
    donationsByStatus: byStatus.map((d) => ({ status: d.status, count: d._count })),
  };
}

const router = Router();

router.get("/summary", optionalAuth, async (req, res, next) => {
  try {
    const user = req.user ?? null;
    const pillars = await publicPillars();

    let me = null;
    if (user?.role === "ADMIN") me = await adminSection();
    else if (user?.role === "ORGANIZATION") me = await organizationSection(user);
    else if (user?.role === "DONOR") me = await donorSection(user);

    // recentTransactions: 5 donasi VERIFIED terbaru — bentuknya sama dengan
    // yang dibaca frontend (referenceCode, amount, verifiedAt, status, campaign).
    const [recentTransactions, verifiedOrgCount] = await Promise.all([
      prisma.donation.findMany({
        where: { status: "VERIFIED" },
        orderBy: [{ verifiedAt: "desc" }, { id: "asc" }],
        take: 5,
        select: {
          id: true,
          referenceCode: true,
          amount: true,
          status: true,
          verifiedAt: true,
          createdAt: true,
          campaign: { select: { id: true, title: true } },
          donor: { select: { name: true } },
        },
      }),
      prisma.organization.count({ where: { verificationStatus: "VERIFIED" } }),
    ]);

    // Antrean admin di level atas untuk AdminDashboard (bila login sebagai ADMIN).
    let pendingOrganizations;
    let pendingCampaigns;
    let pendingDonations;
    if (user?.role === "ADMIN") {
      [pendingOrganizations, pendingCampaigns, pendingDonations] = [
        me.queue.organizationsToVerify,
        me.queue.campaignsToReview,
        me.queue.donationsToVerify,
      ];
    }
    // totalDisbursed/totalVerifiedDonations (nominal dana, bukan jumlah baris)
    // dipromosikan ke level atas karena itu yang dibaca Dashboard publik.
    res.json(
      ok({
        role: user?.role ?? "PUBLIC",
        pillars,
        me,
        generatedAt: new Date(),
        totalDisbursed: pillars.impact.totalDisbursed,
        totalVerifiedDonations: pillars.support.totalDonated,
        totalDonors: pillars.support.donors,
        verifiedOrganizations: verifiedOrgCount,
        activeCampaigns: pillars.support.activeCampaigns,
        publishedCampaigns: pillars.support.activeCampaigns,
        recentTransactions,
        ...(pendingOrganizations !== undefined
          ? { pendingOrganizations, pendingCampaigns, pendingDonations }
          : {}),
      })
    );
  } catch (err) {
    next(err);
  }
});

// Bentuk ARRAY datar berperingkat — Home.jsx/Dashboard.jsx membaca res.data
// sebagai array isu dengan { id, title, slug, category, score }. ?limit=
// dihormati (default 5, maks 20). Objek rincian per-kategori tetap disertakan
// sebagai kunci tambahan untuk konsumen API lain.
router.get("/trending", async (req, res, next) => {
  try {
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit ?? "5", 10) || 5));
    const since = new Date(Date.now() - 7 * DAY);

    const [news, issueGroups, campaignGroups] = await Promise.all([
      prisma.news.findMany({
        where: { status: "PUBLISHED", publishedAt: { gte: since } },
        orderBy: { publishedAt: "desc" },
        take: 5,
        include: { issues: { include: { issue: { select: { id: true, title: true, slug: true } } } } },
      }),
      prisma.issueNews.groupBy({
        by: ["issueId"],
        where: { news: { status: "PUBLISHED", publishedAt: { gte: since } } },
        _count: true,
      }),
      prisma.donation.groupBy({
        by: ["campaignId"],
        where: { status: "VERIFIED", verifiedAt: { gte: since } },
        _count: true,
        _sum: { amount: true },
      }),
    ]);

    // Skor isu = berita 7 hari + 2 × kampanye PUBLISHED baru 7 hari (formula §10).
    const campaignCountByIssue = new Map(
      (
        await prisma.campaign.groupBy({
          by: ["issueId"],
          where: { status: "PUBLISHED", createdAt: { gte: since } },
          _count: true,
        })
      ).map((r) => [r.issueId, r._count])
    );

    const topIssues = issueGroups
      .map((g) => ({
        issueId: g.issueId,
        newsCount: g._count,
        score: g._count + 2 * (campaignCountByIssue.get(g.issueId) ?? 0),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);

    const topCampaigns = campaignGroups.sort((a, b) => num(b._sum.amount) - num(a._sum.amount)).slice(0, 5);

    const [issues, campaigns] = await Promise.all([
      prisma.issue.findMany({
        where: { id: { in: topIssues.map((i) => i.issueId) }, status: "PUBLISHED" },
        select: { id: true, title: true, slug: true, category: true, summary: true, location: true },
      }),
      prisma.campaign.findMany({
        where: { id: { in: topCampaigns.map((c) => c.campaignId) } },
        select: { id: true, title: true, status: true, targetAmount: true },
      }),
    ]);

    // Array datar untuk frontend (item.score dipakai Home/Dashboard), urut skor.
    const items = topIssues
      .map((g) => {
        const issue = issues.find((i) => i.id === g.issueId);
        if (!issue) return null;
        return { ...issue, newsCount: g.newsCount, score: g.score };
      })
      .filter(Boolean);

    // res.data = array datar (itu yang dibaca frontend); rincian per-kategori
    // ikut sebagai meta.
    res.json(
      ok(items, {
        windowDays: 7,
        note: "Dihitung dari data internal RuangAksi 7 hari terakhir, bukan tren real-time",
        campaigns: topCampaigns
          .map((g) => ({
            ...campaigns.find((c) => c.id === g.campaignId),
            donationsLast7Days: g._count,
            amountLast7Days: num(g._sum.amount),
          }))
          .filter((c) => c.id),
        news: news.map((n) => ({
          id: n.id,
          title: n.title,
          sourceName: n.sourceName,
          sourceUrl: n.sourceUrl,
          publishedAt: n.publishedAt,
          issues: n.issues.map((x) => x.issue),
        })),
      })
    );
  } catch (err) {
    next(err);
  }
});

export default router;
