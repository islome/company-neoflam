import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, Check, X } from "@phosphor-icons/react/dist/ssr";
import type { Locale } from "@/i18n/config";
import { site } from "@/config/site";
import { Reveal } from "@/components/ui/reveal";
import { STORE_COUNT, type ServicePage as Page } from "@/data/help/service";
import { TitleSnow } from "@/components/layout/title-snow";

/**
 * Delivery, returns and warranty. Built on the landing-page-design rules: named text styles,
 * spacing tokens only, flat backgrounds, full borders or none, hero heading gradient,
 * sections rising in once on scroll.
 */
export function ServicePage({ page, lang, storeCount }: { page: Page; lang: Locale; storeCount?: number }) {
  return (
    <main id="main" className="mx-auto max-w-screen-xl px-4 pt-10 pb-24 sm:px-6 lg:px-12">
      <header className="max-w-[680px]">
        <h1 className="heading-3 md:heading-2 hero-gradient relative pb-1">
          {page.title}
          <TitleSnow />
        </h1>
        <p className="body-3 mt-4 text-ink-soft">{page.intro}</p>
      </header>

      {page.stats && (
        <Reveal className="mt-12">
          <dl className={`grid gap-4 ${page.stats.length > 2 ? "grid-cols-2 lg:grid-cols-4" : "sm:grid-cols-2"}`}>
            {page.stats.map((s) => (
              <div key={s.label} className="flex flex-col gap-2 rounded-2xl bg-mist p-6">
                <dt className="body-6 text-ink-soft">{s.label}</dt>
                <dd className="heading-5 md:heading-4 order-first text-ink">{s.value}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
      )}

      {page.cards && (
        <Reveal className="mt-12 grid gap-4 md:grid-cols-2">
          {page.cards.map((card) => (
            <section key={card.title} aria-labelledby={slug(card.title)} className="flex flex-col rounded-3xl bg-mist p-6 sm:p-8">
              <h2 id={slug(card.title)} className="heading-6 text-ink">
                {card.title}
              </h2>
              <p className="body-3 mt-3 text-ink-soft">{card.body}</p>
              <dl className="mt-8 grid grid-cols-2 gap-6">
                {card.facts.map((f) => (
                  <div key={f.label} className="flex flex-col gap-1">
                    <dt className="body-6 text-ink-soft">{f.label}</dt>
                    <dd className="title-2 order-first text-ink">{f.value.replace(STORE_COUNT, String(storeCount ?? ""))}</dd>
                  </div>
                ))}
              </dl>
              {card.storesLink && (
                <Link
                  href={`/${lang}/stores`}
                  className="button-md mt-8 inline-flex items-center gap-2 self-start rounded-full bg-ink px-3 py-2 text-white transition-opacity duration-300 hover:opacity-80 active:scale-[0.98]"
                >
                  {card.storesLink}
                  <ArrowRight weight="bold" className="size-4" aria-hidden />
                </Link>
              )}
            </section>
          ))}
        </Reveal>
      )}

      {page.conditions && (
        <Reveal className="mt-16">
          <section aria-labelledby="conditions">
            <h2 id="conditions" className="heading-5 text-ink">
              {page.conditions.title}
            </h2>
            <ol className={`mt-6 grid gap-4 ${page.conditions.items.length === 3 ? "md:grid-cols-3" : "sm:grid-cols-2"}`}>
              {page.conditions.items.map((item, i) => (
                <li key={item} className="body-3 flex gap-4 rounded-2xl border border-line p-6 text-ink">
                  <span className="title-3 text-ink-soft tabular-nums">{i + 1}</span>
                  {item}
                </li>
              ))}
            </ol>
          </section>
        </Reveal>
      )}

      {page.coverage && (
        <Reveal className="mt-16 grid gap-4 md:grid-cols-2">
          {[
            { ...page.coverage.covered, id: "covered", Icon: Check, tone: "bg-ink text-white" },
            { ...page.coverage.excluded, id: "excluded", Icon: X, tone: "bg-white text-ink border border-line" },
          ].map(({ id, title, items, Icon, tone }) => (
            <section key={id} aria-labelledby={id} className="rounded-3xl bg-mist p-6 sm:p-8">
              <h2 id={id} className="heading-6 text-ink">
                {title}
              </h2>
              <ul className="mt-6 flex flex-col gap-4">
                {items.map((item) => (
                  <li key={item} className="body-3 flex gap-3 text-ink">
                    <span className={`flex size-6 shrink-0 items-center justify-center rounded-full ${tone}`} aria-hidden>
                      <Icon weight="bold" className="size-3" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </Reveal>
      )}

      <Reveal className="mt-16">
        <section aria-labelledby="steps">
          <h2 id="steps" className="heading-5 text-ink">
            {page.steps.title}
          </h2>
          <ol className={`mt-6 grid gap-4 sm:grid-cols-2 ${page.steps.items.length === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"}`}>
            {page.steps.items.map((step, i) => (
              <li key={step.title} className="rounded-2xl border border-line p-6">
                <span className="caption-3 text-ink-soft tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="title-2 mt-3 text-ink">{step.title}</h3>
                <p className="body-3 mt-2 text-ink-soft">{withContacts(step.body)}</p>
              </li>
            ))}
          </ol>
        </section>
      </Reveal>

      {page.note && (
        <Reveal className="mt-16">
          <section aria-labelledby="note" className="max-w-3xl rounded-3xl bg-mist p-6 sm:p-8">
            <h2 id="note" className="heading-6 text-ink">
              {page.note.title}
            </h2>
            <p className="body-3 mt-3 text-ink-soft">{page.note.body}</p>
          </section>
        </Reveal>
      )}

      <Link
        href={`/${lang}/${page.more.href}`}
        className="title-3 mt-16 inline-flex items-center gap-2 rounded-sm text-ink underline-offset-4 transition-opacity duration-300 hover:underline active:opacity-70"
      >
        {page.more.label}
        <ArrowRight weight="bold" className="size-4" aria-hidden />
      </Link>
    </main>
  );
}

const linkClass = "rounded-sm text-ink underline underline-offset-4 transition-opacity duration-300 hover:opacity-70";

/** {phone} and {email} in the copy become the branch's tappable phone and email. */
function withContacts(text: string): ReactNode {
  return text.split(/(\{phone\}|\{email\})/).map((part, i) =>
    part === "{phone}" ? (
      <a key={i} href={site.branch.phoneHref} className={`${linkClass} whitespace-nowrap`}>
        {site.branch.phone}
      </a>
    ) : part === "{email}" ? (
      <a key={i} href={`mailto:${site.branch.email}`} className={linkClass}>
        {site.branch.email}
      </a>
    ) : (
      part
    ),
  );
}

function slug(s: string) {
  return s.toLowerCase().replace(/[^\p{L}\d]+/gu, "-");
}
