export default function NewsCard({ image, title, summary, source, date, link }) {
  return (
    <article className="group overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <div className="overflow-hidden bg-neutral-100">
        <img
          src={image}
          alt={title}
          loading="lazy"
          className="h-56 w-full object-cover transition duration-500 group-hover:scale-105"
        />
      </div>
      <div className="p-6">
        <p className="text-xs font-bold uppercase tracking-wider text-red-600">
          {source} <span className="px-1 text-neutral-300">•</span> {date}
        </p>
        <h3 className="mt-3 text-xl font-extrabold leading-snug text-neutral-950">{title}</h3>
        <p className="mt-3 text-sm leading-6 text-neutral-600">{summary}</p>
        <a
          href={link}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-red-600 transition hover:gap-3 hover:text-red-700"
        >
          Baca selengkapnya <span aria-hidden="true">→</span>
        </a>
      </div>
    </article>
  );
}
