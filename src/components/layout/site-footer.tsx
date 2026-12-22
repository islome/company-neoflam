import {
  ArrowUp,
  ArrowUpRight,
  EnvelopeSimple,
  FacebookLogo,
  InstagramLogo,
  MapPin,
  Phone,
  TelegramLogo,
} from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Dictionary } from "@/i18n/dictionaries/uz";
import { neoflamUzPage, site } from "@/config/site";
import { Logo } from "./logo";
import { FooterSnow } from "./snowfall";

type T = Dictionary["footer"];

const link = "rounded-sm underline-offset-4 transition-opacity duration-300 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";

/** A page on neoflam.uz in the visitor's language (company and legal pages this site doesn't have yet). */
const neoflamUz = neoflamUzPage;

export function SiteFooter({ t, lang }: { t: T; lang: Locale }) {
  const social = [
    { href: site.links.social.instagram, label: "Instagram", icon: InstagramLogo },
    { href: site.links.social.telegram, label: "Telegram", icon: TelegramLogo },
    { href: site.links.social.facebook, label: "Facebook", icon: FacebookLogo },
  ];
  const company = [
    { page: "certificates", label: t.certificates },
    { page: "blog", label: t.blog },
    { page: "partners", label: t.partners },
  ] as const;
  const help = [
    { href: `/${lang}/delivery`, label: t.delivery },
    { href: `/${lang}/returns`, label: t.returns },
    { href: `/${lang}/warranty`, label: t.warranty },
    { href: `/${lang}/stores`, label: t.stores },
  ];
  const legal = [
    { href: `/${lang}/privacy`, label: t.privacy },
    { href: `/${lang}/terms`, label: t.terms },
    { href: `/${lang}/data-policy`, label: t.dataPolicy },
  ];

  return (
    <footer className="relative isolate overflow-hidden bg-brand text-white">
      <FooterSnow />
      <div className="mx-auto max-w-[1392px] px-4 py-16 sm:px-8">
        <div className="flex items-center justify-between gap-6">
          <Logo className="h-6 w-auto text-white" />
          <a
            href="#top"
            className="button-sm inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 transition-colors duration-300 hover:bg-white/20 active:scale-[0.98]"
          >
            <ArrowUp weight="bold" className="size-4" />
            {t.top}
          </a>
        </div>

        <div className="mt-12 grid gap-10 sm:grid-cols-2 lg:flex lg:justify-between lg:gap-20">
          <div>
            <h2 className="caption-3 text-white/70">{t.contact}</h2>
            <address className="body-6 mt-4 flex flex-col gap-3 not-italic">
              <a href={site.branch.phoneHref} className={`${link} title-4 inline-flex items-center gap-2 self-start`}>
                <Phone weight="fill" className="size-4 shrink-0" aria-hidden />
                {site.branch.phone}
              </a>
              <a href={`mailto:${site.branch.email}`} className={`${link} inline-flex items-center gap-2 self-start whitespace-nowrap`}>
                <EnvelopeSimple weight="fill" className="size-4 shrink-0" aria-hidden />
                {site.branch.email}
              </a>
              <a
                href={site.branch.map}
                target="_blank"
                rel="noopener noreferrer"
                className={`${link} inline-flex items-start gap-2 self-start`}
              >
                <MapPin weight="fill" className="mt-0.5 size-4 shrink-0" aria-hidden />
                {t.address}
              </a>
            </address>
          </div>

          <nav aria-labelledby="footer-help">
            <h2 id="footer-help" className="caption-3 text-white/70">
              {t.help}
            </h2>
            <ul className="body-6 mt-4 flex flex-col gap-3">
              {help.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className={link}>
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="footer-company">
            <h2 id="footer-company" className="caption-3 text-white/70">
              {t.company}
            </h2>
            <ul className="body-6 mt-4 flex flex-col gap-3">
              <li>
                <Link href={`/${lang}/about`} className={link}>
                  {t.about}
                </Link>
              </li>
              {company.map(({ page, label }) => (
                <li key={page}>
                  <a href={neoflamUz(lang, page)} target="_blank" rel="noopener noreferrer" className={`${link} inline-flex items-center gap-1`}>
                    {label}
                    <ArrowUpRight weight="bold" className="size-3.5" aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div>
            <h2 className="caption-3 text-white/70">{t.follow}</h2>
            <ul className="mt-4 flex gap-2">
              {social.map(({ href, label, icon: Icon }) => (
                <li key={label}>
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="flex size-10 items-center justify-center rounded-full bg-white/10 transition-colors duration-300 hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white active:scale-[0.98]"
                  >
                    <Icon weight="fill" className="size-5" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

        </div>

        <div className="caption-5 mt-12 flex flex-col gap-4 border-t border-white/20 pt-6 text-white/70 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex flex-col gap-1">
            <p>© {t.rights}</p>
            <p>{t.distributor}</p>
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {legal.map(({ href, label }) => (
              <li key={href}>
                <Link href={href} className={`${link} hover:text-white`}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
