import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_DOMAIN = "ruangaksi.test";
const hash = (s) => bcrypt.hashSync(s, 10);

async function main() {
  console.log("Seeding RuangAksi...");

  // ---------- USERS ----------
  const admin = await prisma.user.upsert({
    where: { email: `admin@${DEMO_DOMAIN}` },
    update: {},
    create: {
      name: "Admin ruangaksi",
      email: `admin@${DEMO_DOMAIN}`,
      passwordHash: hash("admin123"),
      role: "ADMIN",
      status: "ACTIVE",
    },
  });

  const orgUsersData = [
    { name: "Organisasi Satwa Lestari", email: `org1@${DEMO_DOMAIN}`, orgName: "Satwa Lestari Indonesia" },
    { name: "Organisasi Warga Peduli", email: `org2@${DEMO_DOMAIN}`, orgName: "Warga Peduli Nusantara" },
    { name: "Organisasi Baru", email: `org3@${DEMO_DOMAIN}`, orgName: "Komunitas Baru" },
  ];
  const orgUsers = [];
  for (const o of orgUsersData) {
    const u = await prisma.user.upsert({
      where: { email: o.email },
      update: {},
      create: { name: o.name, email: o.email, passwordHash: hash("org123"), role: "ORGANIZATION", status: "ACTIVE" },
    });
    orgUsers.push({ user: u, orgName: o.orgName });
  }

  const donorEmails = [`donatur1@${DEMO_DOMAIN}`, `donatur2@${DEMO_DOMAIN}`, `donatur3@${DEMO_DOMAIN}`];
  const donors = [];
  for (const email of donorEmails) {
    donors.push(await prisma.user.upsert({
      where: { email },
      update: {},
      create: { name: email.split("@")[0].replace(/\d/, " $&"), email, passwordHash: hash("donatur123"), role: "DONOR", status: "ACTIVE" },
    }));
  }

  // ---------- ORGANIZATIONS ----------
  const statuses = ["VERIFIED", "VERIFIED", "PENDING"];
  const orgs = [];
  for (let i = 0; i < orgUsers.length; i++) {
    const o = orgUsers[i];
    orgs.push(await prisma.organization.upsert({
      where: { ownerId: o.user.id },
      update: {},
      create: {
        ownerId: o.user.id,
        name: o.orgName,
        description: `Organisasi demo #${i + 1} untuk keperluan pengujian ruangaksi.`,
        verificationStatus: statuses[i],
        documentUrl: "/uploads/demo-dokumen.pdf",
      },
    }));
  }

  // ---------- ISSUES ----------
  const issuesData = [
    { title: "Karhutla 2026", slug: "karhutla-2026", category: "Lingkungan", location: "Kalimantan & Sumatera",
      summary: "Kebakaran hutan dan lahan musim kemarau berdampak pada satwa, kesehatan warga, dan hilangnya tutupan hutan." },
    { title: "Banjir Rob Pesisir", slug: "banjir-rob-pesisir", category: "Bencana", location: "Pesisir Utara Jawa",
      summary: "Banjir rob merendam permukiman pesisir dan mengganggu mata pencaharian nelayan." },
    { title: "Akses Pendidikan Terbatas", slug: "akses-pendidikan", category: "Pendidikan", location: "Daerah 3T",
      summary: "Keterbatasan guru dan fasilitas mempersulit anak daerah tertinggal menuntut ilmu." },
    { title: "Akses Layanan Kesehatan Dasar", slug: "akses-kesehatan", category: "Kesehatan", location: "Pedalaman Papua & NTT",
      summary: "Puskesmas jauh, tenaga medis terbatas, dan stok obat dasar yang tidak merata membebani warga di wilayah terpencil." },
    { title: "Konflik Agraria Lahan Warga", slug: "konflik-agraria", category: "Hukum & HAM", location: "Sumatera & Sulawesi",
      summary: "Sengketa lahan antara warga, perusahaan, dan pemerintah daerah yang berlarut dan berdampak pada mata pencaharian petani." },
    { title: "Partisipasi Publik dalam Kebijakan", slug: "partisipasi-publik", category: "Partisipasi Publik", location: "Nasional",
      summary: "Ruang konsultasi publik dan literasi kebijakan agar warga dapat menyampaikan aspirasi secara damai dan terinformasi." },
  ];
  const issues = [];
  for (const it of issuesData) {
    issues.push(await prisma.issue.upsert({
      where: { slug: it.slug },
      update: {},
      create: { ...it, status: "PUBLISHED" },
    }));
  }

  // ---------- NEWS + IssueNews ----------
  const newsData = [
    { title: "[DEMO] Titik api karhutla naik dua digit", sourceName: "Media Demo", daysAgo: 1, issueSlugs: ["karhutla-2026"] },
    { title: "[DEMO] Satwa terdampak asap dievakuasi", sourceName: "Media Demo", daysAgo: 2, issueSlugs: ["karhutla-2026"] },
    { title: "[DEMO] Warga minta bantuan filter udara", sourceName: "Media Demo", daysAgo: 3, issueSlugs: ["karhutla-2026"] },
    { title: "[DEMO] Rob rendam ratusan rumah", sourceName: "Media Demo", daysAgo: 2, issueSlugs: ["banjir-rob-pesisir"] },
    { title: "[DEMO] Nelayan kesulitan melaut", sourceName: "Media Demo", daysAgo: 4, issueSlugs: ["banjir-rob-pesisir"] },
    { title: "[DEMO] Sekolah terpencil kekurangan guru", sourceName: "Media Demo", daysAgo: 5, issueSlugs: ["akses-pendidikan"] },
    { title: "[DEMO] Donasi buku untuk pelosok meningkat", sourceName: "Media Demo", daysAgo: 1, issueSlugs: ["akses-pendidikan", "karhutla-2026"] },
    { title: "[DEMO] Puskesmas keliling jangkau desa terpencil", sourceName: "Warta Demo", daysAgo: 2, issueSlugs: ["akses-kesehatan"] },
    { title: "[DEMO] Stok obat dasar menipis di pulau terluar", sourceName: "Warta Demo", daysAgo: 6, issueSlugs: ["akses-kesehatan"] },
    { title: "[DEMO] Warga dan perusahaan sepakat mediasi lahan", sourceName: "Kabar Demo Nusantara", daysAgo: 3, issueSlugs: ["konflik-agraria"] },
    { title: "[DEMO] Forum konsultasi publik dibuka untuk umum", sourceName: "Kabar Demo Nusantara", daysAgo: 1, issueSlugs: ["partisipasi-publik"] },
    { title: "[DEMO] Draf berita belum terbit (contoh status DRAFT)", sourceName: "Warta Demo", daysAgo: 0, status: "DRAFT", issueSlugs: ["partisipasi-publik"] },
  ];
  for (const n of newsData) {
    const existing = await prisma.news.findFirst({ where: { title: n.title } });
    if (existing) continue;
    const news = await prisma.news.create({
      data: {
        title: n.title,
        summary: `Ringkasan demo untuk berita "${n.title}". Konten asli tidak disalin — hanya metadata.` ,
        sourceName: n.sourceName,
        sourceUrl: `https://contoh-sumber.demo/${n.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
        publishedAt: new Date(Date.now() - n.daysAgo * 86400000),
        status: n.status ?? "PUBLISHED",
      },
    });
    for (const slug of n.issueSlugs) {
      const issue = issues.find((i) => i.slug === slug);
      if (issue) await prisma.issueNews.create({ data: { issueId: issue.id, newsId: news.id } });
    }
  }

  // ---------- CAMPAIGNS ----------
  const now = Date.now();
  const D = (ms) => new Date(now + ms);
  const campaignData = [
    { org: 0, issue: 0, title: "Bantuan Satwa Terdampak Karhutla", category: "WILDLIFE", target: 50000000,
      start: D(-6 * 86400000), end: D(24 * 86400000), status: "PUBLISHED", desc: "Evakuasi dan perawatan satwa terdampak asap karhutla." },
    { org: 0, issue: 0, title: "Pemulihan Hutan Pasca Karhutla", category: "FOREST", target: 120000000,
      start: D(-3 * 86400000), end: D(60 * 86400000), status: "UNDER_REVIEW", desc: "Penanaman kembali bibit pohon di lahan terbakar." },
    { org: 1, issue: 1, title: "Bantuan Warga Terdampak Rob", category: "COMMUNITY", target: 30000000,
      start: D(-10 * 86400000), end: D(20 * 86400000), status: "PUBLISHED", desc: "Sembako dan alat kebersihan bagi warga pesisir." },
    { org: 1, issue: 2, title: "Guru Muda untuk Daerah 3T", category: "COMMUNITY", target: 40000000,
      start: D(-1 * 86400000), end: D(90 * 86400000), status: "SUBMITTED", desc: "Beasiswa dan logistik guru relawan." },
    { org: 0, issue: 1, title: "Pompa Air untuk Permukiman Rob", category: "COMMUNITY", target: 25000000,
      start: D(-2 * 86400000), end: D(30 * 86400000), status: "DRAFT", desc: "Pengadaan pompa air untuk genangan rob." },
    { org: 1, issue: 0, title: "Masker dan Filter Udara Anak", category: "COMMUNITY", target: 15000000,
      start: D(-20 * 86400000), end: D(-2 * 86400000), status: "CLOSED", desc: "Kampanye tertutup; laporan penyaluran tersedia." },
    { org: 1, issue: 3, title: "Puskesmas Keliling untuk Desa Terpencil", category: "COMMUNITY", target: 60000000,
      start: D(-4 * 86400000), end: D(45 * 86400000), status: "PUBLISHED", desc: "Operasional puskesmas keliling dan obat dasar untuk desa terpencil." },
    { org: 0, issue: 4, title: "Pendampingan Hukum Petani Sengketa Lahan", category: "CIVIC", target: 35000000,
      start: D(-5 * 86400000), end: D(40 * 86400000), status: "REJECTED", reason: "Rincian penggunaan dana belum dijelaskan; lengkapi anggaran dan penanggung jawab kegiatan.",
      desc: "Pendampingan hukum non-litigasi bagi petani." },
    { org: 1, issue: 5, title: "Forum Warga: Literasi Kebijakan Daerah", category: "CIVIC", target: 20000000,
      start: D(-1 * 86400000), end: D(50 * 86400000), status: "WITHDRAWN", desc: "Forum diskusi damai dan literasi kebijakan untuk warga." },
  ];
  const campaigns = [];
  for (const c of campaignData) {
    const existing = await prisma.campaign.findFirst({ where: { title: c.title } });
    if (existing) { campaigns.push(existing); continue; }
    campaigns.push(await prisma.campaign.create({
      data: {
        organizationId: orgs[c.org].id,
        issueId: issues[c.issue].id,
        title: c.title,
        description: c.desc,
        category: c.category,
        targetAmount: c.target,
        startAt: c.start,
        endAt: c.end,
        status: c.status,
        rejectionReason: c.reason ?? null,
      },
    }));
  }

  // ---------- DONATIONS ----------
  const pub = campaigns.filter((c) => c.status === "PUBLISHED");
  const donationData = [
    { donor: 0, camp: 0, amount: 250000, ref: "TRF-DEMO-0001", status: "VERIFIED" },
    { donor: 1, camp: 0, amount: 500000, ref: "TRF-DEMO-0002", status: "VERIFIED" },
    { donor: 2, camp: 0, amount: 100000, ref: "TRF-DEMO-0003", status: "PROOF_SUBMITTED" },
    { donor: 0, camp: 1, amount: 300000, ref: "TRF-DEMO-0004", status: "VERIFIED" },
    { donor: 1, camp: 1, amount: 150000, ref: "TRF-DEMO-0005", status: "REJECTED" },
    { donor: 2, camp: 1, amount: 200000, ref: "TRF-DEMO-0006", status: "PENDING" },
  ];
  for (const d of donationData) {
    const existing = await prisma.donation.findUnique({ where: { referenceCode: d.ref } });
    if (existing) continue;
    const don = await prisma.donation.create({
      data: {
        donorId: donors[d.donor].id,
        campaignId: pub[d.camp].id,
        amount: d.amount,
        referenceCode: d.ref,
        status: d.status,
        proofUrl: d.status !== "PENDING" ? "/uploads/demo-bukti.jpg" : null,
        verifiedAt: d.status === "VERIFIED" ? new Date(now - 86400000) : null,
      },
    });
    if (d.status === "VERIFIED") {
      await prisma.donationAllocation.create({
        data: { donationId: don.id, type: d.camp === 0 ? "WILDLIFE" : "COMMUNITY", amount: d.amount, note: "Alokasi penuh sesuai kategori kampanye" },
      });
    }
  }

  // ---------- DISBURSEMENT REPORTS (kampanye CLOSED) ----------
  const closed = campaigns.find((c) => c.status === "CLOSED");
  const existingReport = await prisma.disbursementReport.findFirst({ where: { campaignId: closed.id } });
  if (!existingReport) {
    await prisma.disbursementReport.create({
      data: {
        campaignId: closed.id,
        amount: 12000000,
        purpose: "Pembelian 2000 masker N95 untuk anak sekolah",
        recipientOrPartner: "Dinas Kesehatan Kab. Demo",
        evidenceUrl: "/uploads/demo-bukti-penyaluran.jpg",
        reportDate: new Date(now - 86400000 * 3),
      },
    });
  }

  // ---------- AUDIT LOG: siklus hidup kampanye (konsisten dengan status seed) ----------
  const LIFECYCLE = {
    SUBMITTED: ["CAMPAIGN_SUBMIT"],
    UNDER_REVIEW: ["CAMPAIGN_SUBMIT", "CAMPAIGN_REVIEW"],
    PUBLISHED: ["CAMPAIGN_SUBMIT", "CAMPAIGN_REVIEW", "CAMPAIGN_PUBLISH"],
    REJECTED: ["CAMPAIGN_SUBMIT", "CAMPAIGN_REVIEW", "CAMPAIGN_REJECT"],
    WITHDRAWN: ["CAMPAIGN_SUBMIT", "CAMPAIGN_WITHDRAW"],
    CLOSED: ["CAMPAIGN_SUBMIT", "CAMPAIGN_REVIEW", "CAMPAIGN_PUBLISH", "CAMPAIGN_CLOSE"],
  };
  const OWNER_ACTIONS = ["CAMPAIGN_SUBMIT", "CAMPAIGN_WITHDRAW"];
  for (let i = 0; i < campaignData.length; i++) {
    const c = campaigns[i];
    for (const action of LIFECYCLE[c.status] ?? []) {
      const exists = await prisma.auditLog.findFirst({ where: { entityId: c.id, action } });
      if (exists) continue;
      await prisma.auditLog.create({
        data: {
          actorId: OWNER_ACTIONS.includes(action) ? orgUsers[campaignData[i].org].user.id : admin.id,
          action,
          entityType: "CAMPAIGN",
          entityId: c.id,
          detail: `[seed] ${action} — kampanye "${c.title}"`,
        },
      });
    }
  }

  // ---------- AUDIT LOG ----------
  const existingLog = await prisma.auditLog.findFirst({ where: { action: "SEED" } });
  if (!existingLog) {
    await prisma.auditLog.create({
      data: {
        actorId: admin.id,
        action: "SEED",
        entityType: "SYSTEM",
        entityId: "seed",
        detail: "Inisialisasi data demo RuangAksi",
      },
    });
  }

  console.log("Seed selesai.");
  console.log(`  Users: ${orgUsers.length + donors.length + 1} (1 admin, ${orgUsers.length} org, ${donors.length} donatur)`);
  console.log(`  Campaigns: ${campaigns.length} | Issues: ${issues.length}`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
