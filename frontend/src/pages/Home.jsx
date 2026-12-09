import { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import StatusBadge from "../components/StatusBadge";
import { ErrorBanner } from "../components/StateViews";
import {
  api,
  ensureArray,
  formatDate,
  formatRupiah,
  CATEGORY_LABELS,
} from "../lib/api";

const teamRoles = [
  {
    code: "Anggota A",
    role: "Backend Lead",
    scope: "Auth, User & Organization",
    points: ["Identity & role guard", "Organization verification", "Audit log helper"],
  },
  {
    code: "Anggota B",
    role: "Backend",
    scope: "Issue, News & Campaign",
    points: ["M2M IssueNews curator", "State machine R1", "DRAFT → PUBLISHED"],
  },
  {
    code: "Anggota C",
    role: "DB & Financials",
    scope: "Donation, Report & Dashboard",
    points: ["Prisma schema & seed", "Transaction safety R2/R3", "SUM aggregator"],
  },
  {
    code: "Anggota D",
    role: "Frontend Lead",
    scope: "UI/UX Architecture",
    points: ["Vite + Tailwind CSS", "React Router portals", "16+ UI pages & states"],
  },
];

const timelinePhases = [
  { week: "Minggu 14", title: "Setup & Kontrak", desc: "Schema Prisma, seed, kontrak API & UI foundation" },
  { week: "Minggu 15", title: "Integrasi Vertikal", desc: "Auth, kampanye, transaksi verifikasi & dashboard" },
  { week: "Minggu 16", title: "Demo & Hardening", desc: "Positive/negative case, audit konsistensi & PR" },
];

export default function Home() {
  const [issues, setIssues] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [trending, setTrending] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadDashboardData = useCallback(async () => {
    setError(null);
    try {
      const [issuesRes, campRes, trendRes, sumRes] = await Promise.allSettled([
        api("/issues?limit=2&sort=newest"),
        api("/campaigns?limit=3&sort=newest"),
        api("/dashboard/trending?limit=3"),
        api("/dashboard/summary"),
      ]);

      if (issuesRes.status === "fulfilled") {
        setIssues(ensureArray(issuesRes.value.data));
      }
      if (campRes.status === "fulfilled") {
        setCampaigns(ensureArray(campRes.value.data));
      }
      if (trendRes.status === "fulfilled") {
        setTrending(ensureArray(trendRes.value.data));
      }
      if (sumRes.status === "fulfilled" && sumRes.value.data && !sumRes.value.data.message) {
        setSummary(sumRes.value.data);
      }

      if (
        issuesRes.status === "rejected" &&
        campRes.status === "rejected" &&
        sumRes.status === "rejected"
      ) {
        setError(issuesRes.reason ?? new Error("Gagal terhubung ke server API"));
      }
      setLastUpdated(new Date());
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboardData();
    const timer = setInterval(loadDashboardData, 15000);
    return () => clearInterval(timer);
  }, [loadDashboardData]);

  // Agregasi ringkasan yang aman jika summary belum diimplementasikan penuh di backend
  const computedCollected = campaigns.reduce((acc, c) => acc + Number(c.raisedAmount ?? 0), 0);
  const computedDonations = campaigns.reduce((acc, c) => acc + Number(c.donationCount ?? 0), 0);
  const totalCollected = summary?.totalVerifiedDonations ?? summary?.totalRaised ?? computedCollected;
  const activeCampaignCount = summary?.publishedCampaigns ?? summary?.activeCampaigns ?? campaigns.length;
  const totalDonors = summary?.totalDonors ?? summary?.verifiedDonationCount ?? computedDonations;
  const totalOrganizations = summary?.verifiedOrganizations ?? summary?.totalOrganizations ?? 0;
  const totalDisbursed = summary?.totalDisbursed ?? 0;
  const recentTransactions = ensureArray(summary?.recentTransactions ?? summary?.recentDonations);
  const informList = trending.length > 0 ? trending.slice(0, 2) : issues.slice(0, 2);

  return (
    <div className="bg-paper text-ink">
      {/* 01 / GERAKAN BERSAMA */}
      <section className="mx-auto max-w-7xl px-4 pb-12 pt-10 sm:px-8 lg:pt-14">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-burgundy">
            01 / GERAKAN BERSAMA
          </p>
          <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-paper-border bg-white px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-ink-muted shadow-sm">
            <span>Kolaborasi 4 Mahasiswa</span>
            <span>•</span>
            <span>Final Project Pemrograman Web</span>
          </div>
          <h1 className="mt-5 font-serif text-3xl font-extrabold leading-[1.15] tracking-tight text-ink sm:text-5xl">
            Satu Ruang, Sejuta Aksi: Ketika Kepedulian Bertemu Transparansi Nyata.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
            Menghubungkan isu sosial, kampanye donasi terverifikasi, dan transparansi mutlak dari hulu ke hilir.
            Dikelola terstruktur oleh 4 anggota, dipantau langsung oleh publik.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/campaigns"
              className="rounded-xl bg-burgundy px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-burgundy-light"
            >
              Jelajahi Kampanye →
            </Link>
            <a
              href="#transparansi"
              className="rounded-xl border border-paper-border bg-white px-6 py-3 text-sm font-bold text-ink transition hover:border-burgundy hover:text-burgundy"
            >
              Pelajari Sistem Audit
            </a>
          </div>
        </div>

        {/* Hero Editorial Frame with dashboard.jpeg */}
        <div className="relative mx-auto mt-10 max-w-5xl overflow-hidden rounded-3xl border border-paper-border bg-burgundy-dark shadow-2xl">
          <img
            src="/images/dashboard.jpeg"
              width={922}
              height={1152}
            alt="RuangAksi Daily News — Dashboard informasi isu sosial, kampanye donasi, dan transparansi"
            className="h-[260px] w-full object-cover object-center sm:h-[380px] lg:h-[430px]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/10" />
          <Link
            to="/dashboard"
            className="absolute bottom-4 right-4 flex items-center gap-3 rounded-2xl border border-white/25 bg-black/75 px-4 py-2.5 text-left text-white backdrop-blur transition hover:bg-burgundy"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-red-600 text-xs font-extrabold">
              !
            </span>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                Liputan Isu Utama
              </p>
              <p className="text-xs text-white/90">Klik untuk buka Dashboard Transparansi →</p>
            </div>
          </Link>
        </div>
      </section>

      {/* 02 / TIGA PILAR UTAMA */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-burgundy">
              02 / STRUKTUR RUANGAN
            </p>
            <h2 className="mt-1 font-serif text-2xl font-extrabold text-ink sm:text-3xl">
              TIGA PILAR UTAMA
            </h2>
          </div>
          <Link to="/dashboard" className="text-xs font-extrabold text-burgundy hover:underline">
            Lihat detail →
          </Link>
        </div>

        <ErrorBanner error={error} onRetry={loadDashboardData} className="mb-6" />

        <div className="grid gap-5 lg:grid-cols-3">
          {/* PILAR 01 INFORM */}
          <div className="flex flex-col justify-between rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
            <div>
              <div className="flex items-start gap-3">
                <span className="font-serif text-3xl font-extrabold text-burgundy/40">01</span>
                <div>
                  <p className="font-serif text-lg font-extrabold text-ink">INFORM</p>
                  <p className="text-xs text-ink-muted">Pilar Isu & Berita</p>
                </div>
              </div>
              <p className="mt-2 text-xs font-bold text-ink">
                Kurasi Isu Sosial & Relasi IssueNews
              </p>

              <div className="mt-4 space-y-2.5">
                {loading ? (
                  <p className="text-xs text-ink-muted">Memuat isu terkini...</p>
                ) : informList.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-paper-border bg-paper-soft/50 p-4 text-xs text-ink-muted">
                    Belum ada isu terpublikasi dari API.{" "}
                    <Link to="/issues" className="font-bold text-burgundy underline">
                      Buka daftar isu
                    </Link>
                  </div>
                ) : (
                  informList.map((item) => (
                    <Link
                      key={item.id}
                      to={`/issues/${item.slug ?? item.id}`}
                      className="block rounded-xl border border-paper-border bg-paper-soft/50 p-3 transition hover:border-burgundy/40 hover:bg-paper-soft"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-serif text-sm font-bold text-ink">{item.title}</p>
                        <StatusBadge status="PUBLISHED" label="Verified" />
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{item.summary}</p>
                      <p className="mt-2 text-[11px] font-semibold text-burgundy">
                        {item.category ?? "Isu Sosial"} • {item.newsCount ?? 0} berita terkait
                      </p>
                    </Link>
                  ))
                )}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-paper-border pt-3 text-xs font-bold">
              <Link to="/issues" className="text-burgundy hover:underline">
                Jelajahi Isu →
              </Link>
              <Link to="/news" className="text-ink-muted hover:text-burgundy">
                Berita Terkini →
              </Link>
            </div>
          </div>

          {/* PILAR 02 SUPPORT */}
          <div className="flex flex-col justify-between rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
            <div>
              <div className="flex items-start gap-3">
                <span className="font-serif text-3xl font-extrabold text-burgundy/40">02</span>
                <div>
                  <p className="font-serif text-lg font-extrabold text-ink">SUPPORT</p>
                  <p className="text-xs text-ink-muted">Pilar Kampanye Donasi</p>
                </div>
              </div>
              <p className="mt-2 text-xs font-bold text-ink">
                State Machine Donasi & Verifikasi
              </p>

              <div className="mt-4 space-y-2.5">
                {loading ? (
                  <p className="text-xs text-ink-muted">Memuat kampanye aktif...</p>
                ) : campaigns.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-paper-border bg-paper-soft/50 p-4 text-xs text-ink-muted">
                    Belum ada kampanye terpublikasi dari API.{" "}
                    <Link to="/campaigns" className="font-bold text-burgundy underline">
                      Lihat katalog kampanye
                    </Link>
                  </div>
                ) : (
                  campaigns.slice(0, 3).map((camp) => (
                    <Link
                      key={camp.id}
                      to={`/campaigns/${camp.id}`}
                      className="block rounded-xl border border-paper-border bg-paper-soft/50 p-3 transition hover:border-burgundy/40 hover:bg-paper-soft"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-serif text-sm font-bold text-ink line-clamp-1">
                          {camp.title}
                        </p>
                        <StatusBadge status={camp.status} />
                      </div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] text-ink-muted">
                        <span>Target: {formatRupiah(camp.targetAmount)}</span>
                        <span className="font-bold text-burgundy">
                          {formatRupiah(camp.raisedAmount ?? 0)}
                        </span>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-paper-border pt-3 text-xs font-bold">
              <Link to="/campaigns" className="text-burgundy hover:underline">
                Donation Hub →
              </Link>
              <Link to="/organization/campaigns" className="text-ink-muted hover:text-burgundy">
                Kelola Kampanye →
              </Link>
            </div>
          </div>

          {/* PILAR 03 IMPACT */}
          <div className="flex flex-col justify-between rounded-2xl border border-paper-border bg-white p-5 shadow-sm">
            <div>
              <div className="flex items-start gap-3">
                <span className="font-serif text-3xl font-extrabold text-burgundy/40">03</span>
                <div>
                  <p className="font-serif text-lg font-extrabold text-ink">IMPACT</p>
                  <p className="text-xs text-ink-muted">Pilar Akuntabilitas</p>
                </div>
              </div>
              <p className="mt-2 text-xs font-bold text-ink">
                Laporan Penyaluran & Audit Publik
              </p>

              <div className="mt-4 grid grid-cols-3 gap-2">
                <div className="rounded-xl border border-paper-border bg-paper-soft/70 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-ink-muted">Dana Masuk</p>
                  <p className="mt-1 text-xs font-extrabold text-ink">
                    {formatRupiah(totalCollected)}
                  </p>
                </div>
                <div className="rounded-xl border border-paper-border bg-paper-soft/70 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-ink-muted">Tersalurkan</p>
                  <p className="mt-1 text-xs font-extrabold text-ink">
                    {formatRupiah(totalDisbursed)}
                  </p>
                </div>
                <div className="rounded-xl border border-paper-border bg-paper-soft/70 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-ink-muted">Kampanye</p>
                  <p className="mt-1 text-xs font-extrabold text-burgundy">
                    {activeCampaignCount} Aktif
                  </p>
                </div>
              </div>

              <div className="mt-4 rounded-xl border border-paper-border bg-paper-soft/40 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  Ringkasan Kategori
                </p>
                <div className="mt-2 space-y-1.5 text-xs">
                  {Object.entries(CATEGORY_LABELS).slice(0, 4).map(([key, label]) => {
                    const count = campaigns.filter((c) => c.category === key).length;
                    return (
                      <div key={key} className="flex items-center justify-between">
                        <span className="text-ink-muted">{label}</span>
                        <span className="font-bold text-ink">{count} kampanye</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-paper-border pt-3 text-xs font-bold">
              <Link to="/dashboard" className="text-burgundy hover:underline">
                Laporan & Grafik →
              </Link>
              <Link to="/admin/audit" className="text-ink-muted hover:text-burgundy">
                Audit Log →
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 03 / TRANSPARANSI NYATA — DASHBOARD LIVE */}
      <section id="transparansi" className="bg-burgundy py-14 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-amber-200/90">
                03 / TRANSPARANSI NYATA
              </p>
              <h2 className="mt-1 font-serif text-2xl font-extrabold text-white sm:text-3xl">
                DASHBOARD LIVE & REAL-TIME AUDIT
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={loadDashboardData}
                className="rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-bold text-white transition hover:bg-white/20"
              >
                ↻ Segarkan Data
              </button>
              <Link to="/dashboard" className="text-xs font-extrabold text-amber-200 hover:underline">
                Lihat detail →
              </Link>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
            {/* Live Stats Cards + dashboard.jpeg mini visual */}
            <div className="space-y-4 rounded-2xl border border-white/15 bg-white/5 p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-200">
                Live Stats Cards
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-paper p-4 text-ink shadow-sm">
                  <p className="text-[11px] font-bold text-ink-muted">Total Dana Terkumpul</p>
                  <p className="mt-1.5 font-serif text-xl font-extrabold text-burgundy">
                    {formatRupiah(totalCollected)}
                  </p>
                  <p className="mt-1 text-[11px] text-emerald-700 font-semibold">
                    Hanya donasi VERIFIED
                  </p>
                </div>
                <div className="rounded-xl bg-paper p-4 text-ink shadow-sm">
                  <p className="text-[11px] font-bold text-ink-muted">Kampanye Aktif</p>
                  <p className="mt-1.5 font-serif text-2xl font-extrabold text-ink">
                    {activeCampaignCount}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-muted">Status PUBLISHED</p>
                </div>
                <div className="rounded-xl bg-paper p-4 text-ink shadow-sm">
                  <p className="text-[11px] font-bold text-ink-muted">Donasi Terverifikasi</p>
                  <p className="mt-1.5 font-serif text-2xl font-extrabold text-ink">
                    {totalDonors}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-muted">Transaksi tercatat</p>
                </div>
                <div className="rounded-xl bg-paper p-4 text-ink shadow-sm">
                  <p className="text-[11px] font-bold text-ink-muted">Organisasi Terdaftar</p>
                  <p className="mt-1.5 font-serif text-2xl font-extrabold text-ink">
                    {totalOrganizations || "—"}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-muted">Terverifikasi admin</p>
                </div>
              </div>

              <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-black/25 p-3">
                <img
                  src="/images/dashboard.jpeg"
              width={922}
              height={1152}
                  alt="Buletin Dashboard Transparansi RuangAksi"
                  className="h-14 w-20 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-white">Buletin Transparansi RuangAksi</p>
                  <p className="text-[11px] text-paper-soft/80">
                    Buka halaman Dashboard untuk grafik kategori & rekap penyaluran penuh.
                  </p>
                </div>
                <Link
                  to="/dashboard"
                  className="rounded-lg bg-white px-3 py-1.5 text-xs font-extrabold text-burgundy hover:bg-paper-soft"
                >
                  Buka
                </Link>
              </div>
            </div>

            {/* Real-Time Transaction & Audit Ledger */}
            <div className="flex flex-col justify-between rounded-2xl bg-paper p-5 text-ink shadow-lg">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-serif text-lg font-extrabold text-ink">
                    Real-Time Transaction & Audit Ledger
                  </p>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                    ● Auto-refresh 15s
                  </span>
                </div>

                <div className="mt-4 overflow-x-auto">
                  {recentTransactions.length > 0 ? (
                    <table className="min-w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-paper-border text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                          <th className="py-2 pr-3">Tanggal</th>
                          <th className="py-2 pr-3">Keterangan</th>
                          <th className="py-2 pr-3">Nominal</th>
                          <th className="py-2">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-paper-border/70">
                        {recentTransactions.slice(0, 5).map((tx, idx) => (
                          <tr key={tx.id ?? idx}>
                            <td className="py-2.5 pr-3 whitespace-nowrap text-ink-muted">
                              {formatDate(tx.verifiedAt ?? tx.createdAt)}
                            </td>
                            <td className="py-2.5 pr-3 font-medium text-ink">
                              {tx.referenceCode ?? tx.detail ?? tx.campaign?.title ?? "Transaksi"}
                            </td>
                            <td className="py-2.5 pr-3 font-bold text-ink">
                              {tx.amount ? formatRupiah(tx.amount) : "—"}
                            </td>
                            <td className="py-2.5">
                              <StatusBadge status={tx.status ?? "VERIFIED"} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div className="space-y-2">
                      {campaigns.length > 0 ? (
                        campaigns.map((camp) => (
                          <div
                            key={camp.id}
                            className="flex items-center justify-between gap-3 rounded-xl border border-paper-border bg-white px-3.5 py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-bold text-ink">{camp.title}</p>
                              <p className="text-[11px] text-ink-muted">
                                {camp.organization?.name} • {camp.donationCount ?? 0} donasi terverifikasi
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-extrabold text-burgundy">
                                {formatRupiah(camp.raisedAmount ?? 0)}
                              </p>
                              <StatusBadge status={camp.status} />
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="rounded-xl border border-dashed border-paper-border bg-white p-4 text-center text-xs text-ink-muted">
                          Menunggu transaksi dari endpoint `/api/dashboard/summary` (Anggota C) dan `/api/campaigns`.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-paper-border bg-paper-soft px-3.5 py-2.5 text-[11px] text-ink-muted">
                <span>
                  Sistem auto-refresh setiap 15 detik. Terkoneksi dengan AuditLog & Prisma DB.
                </span>
                {lastUpdated ? (
                  <span className="font-semibold text-ink">
                    Diperbarui: {lastUpdated.toLocaleTimeString("id-ID")}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 04 / TIM & RENCANA KERJA */}
      <section id="tim" className="mx-auto max-w-7xl px-4 py-14 sm:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-burgundy">
              04 / TIM & RENCANA KERJA
            </p>
            <h2 className="mt-1 font-serif text-2xl font-extrabold text-ink sm:text-3xl">
              PEMBAGIAN TUGAS & TIMELINE TIM
            </h2>
          </div>
          <Link to="/login" className="text-xs font-extrabold text-burgundy hover:underline">
            Coba akun demo →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {teamRoles.map((member) => (
            <div
              key={member.code}
              className="rounded-2xl border border-paper-border bg-white p-5 shadow-sm"
            >
              <p className="font-serif text-lg font-extrabold text-ink">
                {member.code}{" "}
                <span className="text-sm font-semibold text-burgundy">({member.role})</span>
              </p>
              <p className="mt-0.5 text-xs font-semibold text-ink-muted">{member.scope}</p>
              <ul className="mt-3 space-y-1 text-xs text-ink-muted">
                {member.points.map((pt) => (
                  <li key={pt}>• {pt}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-4 rounded-2xl border border-paper-border bg-white p-6 md:grid-cols-3">
          {timelinePhases.map((phase) => (
            <div key={phase.week} className="flex items-start gap-3">
              <span className="mt-1 h-3 w-3 shrink-0 rounded-full bg-burgundy" />
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-burgundy">
                  {phase.week}
                </p>
                <p className="font-serif text-base font-bold text-ink">{phase.title}</p>
                <p className="mt-0.5 text-xs text-ink-muted">{phase.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
