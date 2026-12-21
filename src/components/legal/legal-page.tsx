import { Fragment, type ReactNode } from "react";
import type { Locale } from "@/i18n/config";
import { LEGAL_EMAIL, LEGAL_PHONE, type LegalBlock, type LegalDocument } from "@/data/legal/types";

const CONTENTS: Record<Locale, string> = { uz: "Mundarija", ru: "Содержание", en: "Contents" };

/** A legal document laid out for reading: sticky contents on the left, numbered sections on the right. */
export function LegalPage({ doc, lang }: { doc: LegalDocument; lang: Locale }) {
  const id = (i: number) => `section-${i + 1}`;

  return (
    <main id="main" className="mx-auto max-w-screen-xl px-4 pt-10 pb-24 sm:px-6 lg:px-12">
      <header className="max-w-[680px]">
        <h1 className="heading-4 md:heading-3 hero-gradient pb-1">{doc.title}</h1>
        <p className="body-3 mt-3 text-ink-soft">{doc.subtitle}</p>
        <p className="caption-1 mt-1 text-ink-soft">{doc.effective}</p>
      </header>

      <div className="mt-12 grid grid-cols-1 gap-12 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-16">
        <nav aria-labelledby="legal-contents" className="lg:sticky lg:top-8 lg:max-h-[calc(100svh-4rem)] lg:self-start lg:overflow-y-auto">
          <h2 id="legal-contents" className="title-4 text-ink">
            {CONTENTS[lang]}
          </h2>
          <ol className="body-6 mt-4 flex flex-col gap-2 rounded-2xl bg-mist p-4">
            {doc.sections.map((s, i) => (
              <Fragment key={s.title}>
                {s.part && <li className="caption-3 mt-2 text-ink first:mt-0">{s.part}</li>}
                <li>
                  <a
                    href={`#${id(i)}`}
                    className="rounded-sm text-ink-soft underline-offset-4 transition-colors duration-300 hover:text-ink hover:underline"
                  >
                    {s.title}
                  </a>
                </li>
              </Fragment>
            ))}
          </ol>
        </nav>

        <article className="max-w-3xl">
          {doc.intro.split("\n\n").map((para) => (
            <p key={para} className="body-3 text-ink">
              {linkify(para)}
            </p>
          ))}

          {doc.sections.map((s, i) => (
            <Fragment key={s.title}>
              {s.part && <h2 className="heading-5 mt-16 text-ink">{s.part}</h2>}
              <section id={id(i)} aria-labelledby={`${id(i)}-title`} className={`${s.part ? "mt-8" : "mt-12"} scroll-mt-8`}>
                {s.part ? (
                  <h3 id={`${id(i)}-title`} className="title-1 text-ink">
                    {s.title}
                  </h3>
                ) : (
                  <h2 id={`${id(i)}-title`} className="title-1 text-ink">
                    {s.title}
                  </h2>
                )}
                <div className="mt-4 flex flex-col gap-4">
                  {s.blocks.map((b, j) => (
                    <Block key={j} block={b} />
                  ))}
                </div>
              </section>
            </Fragment>
          ))}

          {doc.closing && <p className="body-6 mt-12 rounded-2xl bg-mist p-4 text-ink-soft">{linkify(doc.closing)}</p>}
        </article>
      </div>
    </main>
  );
}

function Block({ block }: { block: LegalBlock }) {
  if ("p" in block) return <p className="body-3 text-ink-soft">{withStrong(block.p, block.strong)}</p>;
  if ("list" in block)
    return (
      <div>
        {block.lead && <p className="body-2 text-ink">{block.lead}</p>}
        <ul className="body-3 mt-2 flex list-disc flex-col gap-1 pl-6 text-ink-soft marker:text-ink/40">
          {block.list.map((item) => (
            <li key={item}>{linkify(item)}</li>
          ))}
        </ul>
      </div>
    );
  if ("rows" in block)
    return (
      <dl className="body-3 grid gap-x-6 gap-y-2 rounded-2xl bg-mist p-6 sm:grid-cols-[160px_minmax(0,1fr)]">
        {block.rows.map(([label, value]) => (
          <div key={label} className="contents">
            <dt className="text-ink-soft">{label}</dt>
            <dd className="text-ink max-sm:mb-2">{linkify(value)}</dd>
          </div>
        ))}
      </dl>
    );
  return (
    <div className="overflow-x-auto rounded-2xl border border-line">
      <table className="body-6 w-full min-w-[480px] text-left">
        <thead className="bg-mist text-ink">
          <tr>
            {block.table.head.map((h) => (
              <th key={h} scope="col" className="title-4 px-4 py-3">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line text-ink-soft">
          {block.table.rows.map((row) => (
            <tr key={row.join()}>
              {row.map((cell, i) => (
                <td key={i} className="px-4 py-3">
                  {linkify(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Bold the first occurrence of `strong` (a defined term or a sub heading) inside the paragraph. */
function withStrong(text: string, strong?: string): ReactNode {
  const at = strong ? text.indexOf(strong) : -1;
  if (!strong || at < 0) return linkify(text);
  return (
    <>
      {linkify(text.slice(0, at))}
      <strong className="body-2 text-ink">{strong}</strong>
      {linkify(text.slice(at + strong.length))}
    </>
  );
}

const linkClass = "rounded-sm text-ink underline underline-offset-4 transition-opacity duration-300 hover:opacity-70";
const PHONE_HREF = `tel:+${LEGAL_PHONE.replace(/\D/g, "")}`;
const TOKENS = new RegExp(`(${escape(LEGAL_EMAIL)}|${escape(LEGAL_PHONE)}|https?://[^\\s,;)]+[^\\s,;).])`);

/** The operator's email and phone, and any web address, become links wherever they appear. */
function linkify(text: string): ReactNode {
  const parts = text.split(TOKENS);
  if (parts.length === 1) return text;
  return parts.map((part, i) => {
    if (i % 2 === 0) return part;
    if (part === LEGAL_EMAIL)
      return (
        <a key={i} href={`mailto:${LEGAL_EMAIL}`} className={linkClass}>
          {part}
        </a>
      );
    if (part === LEGAL_PHONE)
      return (
        <a key={i} href={PHONE_HREF} className={`${linkClass} whitespace-nowrap`}>
          {part}
        </a>
      );
    const own = part.startsWith("https://neoflam.uz");
    return (
      <a key={i} href={part} className={`${linkClass} break-all`} {...(own ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
        {part}
      </a>
    );
  });
}

function escape(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
