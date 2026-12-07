import { Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import NewsCard from "../components/NewsCard";

const newsData = [
  {
    image: "/images/Our home is burning_.jpeg",
    title: "Karhutla dan Dampaknya bagi Masyarakat",
    summary:
      "Kebakaran hutan dan lahan bukan hanya persoalan lingkungan, tetapi juga berdampak pada kesehatan, ruang hidup, dan keberlanjutan masyarakat sekitar.",
    source: "Isu Lingkungan",
    date: "16 November 2026",
    link: "/news",
  },
  {
    image: "/images/Air Bersih Adalah Hak, Bukan Kemewahan _ Poster Kritik Sosial & Environmental Awareness Art.jpeg",
    title: "Akses Air Bersih Adalah Hak Semua Orang",
    summary:
      "Keterbatasan akses air bersih memengaruhi kesehatan dan kehidupan sehari-hari. Kenali persoalannya dan dukung aksi yang membawa perubahan.",
    source: "Isu Sosial",
    date: "Referensi isu",
    link: "/news",
  },
];

const pillars = [
  {
    number: "01",
    title: "INFORM",
    description: "Kenali isu sosial dan lingkungan melalui informasi serta berita yang terkurasi.",
    link: "/issues",
    action: "Jelajahi isu",
  },
  {
    number: "02",
    title: "SUPPORT",
    description: "Dukung kampanye dan organisasi melalui kontribusi yang nyata dan transparan.",
    link: "/campaigns",
    action: "Lihat kampanye",
  },
  {
    number: "03",
    title: "IMPACT",
    description: "Pantau kontribusi dan laporan penyaluran agar setiap aksi punya arti.",
    link: "/campaigns",
    action: "Lihat dampak",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <Navbar />

      <main>
        <section className="relative overflow-hidden bg-neutral-950 text-white">
          <div className="absolute -right-28 -top-36 h-96 w-96 rounded-full bg-red-600/20 blur-3xl" />
          <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 md:grid-cols-[1.05fr_0.95fr] md:py-24">
            <div className="max-w-2xl">
              <p className="mb-5 inline-flex items-center gap-2 rounded-full border border-red-500/50 bg-red-500/10 px-4 py-2 text-xs font-bold tracking-[0.2em] text-red-300">
                <span className="h-2 w-2 rounded-full bg-red-500" /> INFORM • SUPPORT • IMPACT
              </p>
              <h1 className="text-4xl font-black leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
                Satu ruang untuk <span className="text-red-500">peduli,</span> bergerak, dan berdampak.
              </h1>
              <p className="mt-6 max-w-xl text-base leading-7 text-neutral-300 sm:text-lg">
                RuangAksi menghubungkan informasi isu sosial, kampanye donasi, dan transparansi kontribusi dalam satu platform.
              </p>
              <div className="mt-9 flex flex-wrap gap-4">
                <Link to="/issues" className="rounded-lg bg-red-600 px-6 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-red-950/30 transition hover:bg-red-700">
                  Jelajahi Isu <span className="ml-2">→</span>
                </Link>
                <Link to="/campaigns" className="rounded-lg border border-white/30 px-6 py-3.5 text-sm font-bold text-white transition hover:border-red-500 hover:bg-white/5">
                  Mulai Berdonasi
                </Link>
              </div>
              <div className="mt-12 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/15 pt-6 text-sm text-neutral-400">
                <span><strong className="text-white">Informasi</strong> yang terkurasi</span>
                <span><strong className="text-white">Aksi</strong> yang terarah</span>
                <span><strong className="text-white">Dampak</strong> yang transparan</span>
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-md">
              <div className="absolute -inset-3 rotate-3 rounded-3xl bg-red-600/70" />
              <div className="relative overflow-hidden rounded-2xl border border-white/15 bg-neutral-900 shadow-2xl">
                <img
                  src="/images/dashboard.jpeg"
                  alt="Visual berita RuangAksi tentang informasi isu sosial dan transparansi donasi"
                  className="aspect-[4/5] w-full object-cover object-center"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-6 pt-20">
                  <p className="text-xs font-bold tracking-[0.18em] text-red-400">RUANGAKSI DAILY</p>
                  <p className="mt-2 text-2xl font-black leading-tight text-white">Informasi yang menggerakkan aksi.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-extrabold tracking-[0.22em] text-red-600">CARA KAMI BERGERAK</p>
            <h2 className="mt-3 text-3xl font-black tracking-tight text-neutral-950 sm:text-4xl">Tiga pilar, satu tujuan.</h2>
            <p className="mt-4 leading-7 text-neutral-600">Mulai dari memahami persoalan, mengambil bagian, hingga melihat dampak dari kontribusi bersama.</p>
          </div>

          <div className="mt-9 grid gap-5 md:grid-cols-3">
            {pillars.map((pillar) => (
              <article key={pillar.number} className="group rounded-2xl border border-neutral-200 bg-white p-7 transition hover:border-red-200 hover:shadow-xl hover:shadow-red-950/5">
                <p className="text-sm font-black tracking-widest text-red-600">{pillar.number}</p>
                <h3 className="mt-7 text-2xl font-black text-neutral-950">{pillar.title}</h3>
                <p className="mt-3 min-h-20 leading-7 text-neutral-600">{pillar.description}</p>
                <Link to={pillar.link} className="mt-6 inline-flex items-center gap-2 text-sm font-extrabold text-red-600 transition group-hover:gap-3">
                  {pillar.action} <span aria-hidden="true">→</span>
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className="bg-neutral-50 py-16 lg:py-20">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mb-9 flex flex-wrap items-end justify-between gap-5">
              <div>
                <p className="text-xs font-extrabold tracking-[0.22em] text-red-600">INFORM</p>
                <h2 className="mt-3 text-3xl font-black tracking-tight text-neutral-950">Isu yang perlu kita perhatikan.</h2>
                <p className="mt-3 max-w-2xl leading-7 text-neutral-600">Kenali persoalan di sekitar kita sebelum ikut mengambil tindakan.</p>
              </div>
              <Link to="/news" className="text-sm font-extrabold text-red-600 hover:text-red-700">Lihat semua berita →</Link>
            </div>
            <div className="grid gap-7 md:grid-cols-2">
              {newsData.map((news) => <NewsCard key={news.title} {...news} />)}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="overflow-hidden rounded-3xl bg-red-600 px-7 py-10 text-white sm:px-12 sm:py-14">
            <div className="grid items-center gap-8 md:grid-cols-[1fr_auto]">
              <div>
                <p className="text-xs font-extrabold tracking-[0.2em] text-red-100">MULAI DARI SATU LANGKAH</p>
                <h2 className="mt-3 max-w-2xl text-3xl font-black leading-tight sm:text-4xl">Perubahan besar dimulai dari aksi bersama.</h2>
                <p className="mt-4 max-w-xl leading-7 text-red-100">Temukan kampanye yang sejalan dengan kepedulianmu dan ambil bagian hari ini.</p>
              </div>
              <Link to="/campaigns" className="inline-flex items-center justify-center whitespace-nowrap rounded-lg bg-white px-6 py-3.5 text-sm font-extrabold text-red-700 transition hover:bg-neutral-100">Lihat Kampanye <span className="ml-2">→</span></Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-neutral-950 px-5 py-8 text-center text-sm text-neutral-400 sm:px-8">
        <p className="font-bold text-white">Ruang<span className="text-red-500">Aksi</span></p>
        <p className="mt-2">© 2026 RuangAksi. Bersama untuk perubahan.</p>
      </footer>
    </div>
  );
}
