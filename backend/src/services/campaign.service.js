import { prisma } from "../lib/prisma.js";
import { writeAudit, AUDIT_ACTIONS, AUDIT_ENTITY_TYPES } from "../lib/audit.js";
import { httpError } from "../lib/httpError.js";

// =====================================================================
// STATE MACHINE KAMPANYE — aturan R1 (hanya pasangan status sah)
//
//   DRAFT ──submit──▶ SUBMITTED ──review──▶ UNDER_REVIEW ──approve──▶ PUBLISHED ──close──▶ CLOSED
//     ▲                  │                       │
//     │                withdraw                reject
//     │                  ▼                       ▼
//   (edit)           WITHDRAWN               REJECTED ──(edit + submit ulang)──▶ SUBMITTED
//
// WITHDRAWN dan CLOSED adalah status akhir. REJECTED dapat diperbaiki lalu
// diajukan ulang (spesifikasi §2.1).
// =====================================================================

export const CAMPAIGN_TRANSITIONS = {
  submit: { from: ["DRAFT", "REJECTED"], to: "SUBMITTED", audit: AUDIT_ACTIONS.CAMPAIGN_SUBMIT, actors: ["owner"], label: "diajukan" },
  review: { from: ["SUBMITTED"], to: "UNDER_REVIEW", audit: AUDIT_ACTIONS.CAMPAIGN_REVIEW, actors: ["admin"], label: "direview" },
  approve: { from: ["UNDER_REVIEW"], to: "PUBLISHED", audit: AUDIT_ACTIONS.CAMPAIGN_PUBLISH, actors: ["admin"], label: "disetujui" },
  reject: { from: ["UNDER_REVIEW"], to: "REJECTED", audit: AUDIT_ACTIONS.CAMPAIGN_REJECT, actors: ["admin"], label: "ditolak" },
  withdraw: { from: ["SUBMITTED"], to: "WITHDRAWN", audit: AUDIT_ACTIONS.CAMPAIGN_WITHDRAW, actors: ["owner"], label: "ditarik" },
  close: { from: ["PUBLISHED"], to: "CLOSED", audit: AUDIT_ACTIONS.CAMPAIGN_CLOSE, actors: ["admin", "owner"], label: "ditutup" },
};

// Status yang boleh diubah isinya oleh organisasi pemilik.
export const EDITABLE_STATUSES = ["DRAFT", "REJECTED"];
// Status yang tampil di halaman publik.
export const PUBLIC_STATUSES = ["PUBLISHED", "CLOSED"];

export function isOwner(user, campaign) {
  return user?.role === "ORGANIZATION" && !!user.organization && user.organization.id === campaign.organizationId;
}

// Aksi yang tersedia untuk pemanggil pada kampanye ini — dipakai frontend
// untuk menampilkan/menyembunyikan tombol (tetap divalidasi ulang di server).
export function allowedActions(user, campaign) {
  if (!user) return [];
  const roles = [];
  if (user.role === "ADMIN") roles.push("admin");
  if (isOwner(user, campaign)) roles.push("owner");
  const actions = [];
  if (roles.includes("owner")) {
    if (EDITABLE_STATUSES.includes(campaign.status)) actions.push("edit");
    if (campaign.status === "DRAFT") actions.push("delete");
  }
  for (const [name, rule] of Object.entries(CAMPAIGN_TRANSITIONS)) {
    if (rule.from.includes(campaign.status) && rule.actors.some((a) => roles.includes(a))) actions.push(name);
  }
  return actions;
}

// 409 bila status sekarang tidak termasuk status asal aksi (R1).
export function assertCanTransition(campaign, name) {
  const rule = CAMPAIGN_TRANSITIONS[name];
  if (!rule.from.includes(campaign.status)) {
    throw httpError(
      409,
      `Kampanye berstatus ${campaign.status}; aksi "${name}" hanya dapat dilakukan dari status ${rule.from.join(" / ")}`
    );
  }
}

// Perpindahan status ATOMIK: updateMany bersyarat (status masih salah satu
// status asal) + audit log dalam SATU transaksi. Dua pemanggil konkuren →
// hanya satu yang count === 1, yang lain mendapat 409 (aturan R3).
export async function transitionCampaign({ id, name, actorId, detail, data = {} }) {
  const rule = CAMPAIGN_TRANSITIONS[name];
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.campaign.updateMany({
      where: { id, status: { in: rule.from } },
      data: { status: rule.to, ...data },
    });
    if (count === 0) {
      const current = await tx.campaign.findUnique({ where: { id }, select: { status: true } });
      throw httpError(
        409,
        `Kampanye berstatus ${current?.status ?? "tidak diketahui"}; aksi "${name}" hanya dapat dilakukan dari status ${rule.from.join(" / ")}`
      );
    }
    await writeAudit(tx, {
      actorId,
      action: rule.audit,
      entityType: AUDIT_ENTITY_TYPES.CAMPAIGN,
      entityId: id,
      detail,
    });
    return tx.campaign.findUnique({ where: { id } });
  });
}

// Validasi periode (dipakai create/update/submit/approve).
export function assertPeriod(startAt, endAt) {
  if (endAt.getTime() <= startAt.getTime()) {
    throw httpError(422, "Validasi gagal", { endAt: "Tanggal berakhir harus setelah tanggal mulai" });
  }
}
export function assertNotExpired(endAt) {
  if (endAt.getTime() <= Date.now()) {
    throw httpError(422, "Validasi gagal", { endAt: "Periode kampanye sudah berakhir; ubah tanggal berakhir terlebih dahulu" });
  }
}

// Isu tujuan harus ada dan PUBLISHED.
export async function assertIssuePublished(issueId) {
  const issue = await prisma.issue.findUnique({ where: { id: issueId }, select: { id: true, status: true } });
  if (!issue || issue.status !== "PUBLISHED") {
    throw httpError(422, "Validasi gagal", { issueId: "Isu tidak ditemukan atau belum dipublikasikan" });
  }
}

// Progres dana = SUM(amount) donasi berstatus VERIFIED (spesifikasi §3.2/§7.3).
// Satu query groupBy untuk seluruh daftar. Decimal dikirim sebagai string,
// konsisten dengan targetAmount.
export async function withFunding(campaigns) {
  const list = Array.isArray(campaigns) ? campaigns : [campaigns];
  const ids = list.map((c) => c.id);
  const rows = ids.length
    ? await prisma.donation.groupBy({
        by: ["campaignId"],
        where: { campaignId: { in: ids }, status: "VERIFIED" },
        _sum: { amount: true },
        _count: { _all: true },
      })
    : [];
  const byId = new Map(rows.map((r) => [r.campaignId, r]));
  const out = list.map((c) => {
    const r = byId.get(c.id);
    return {
      ...c,
      raisedAmount: (r?._sum.amount ?? 0).toString(),
      donationCount: r?._count._all ?? 0,
    };
  });
  return Array.isArray(campaigns) ? out : out[0];
}
