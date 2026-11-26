import Link from "next/link";
import { Wordmark } from "@/components/Wordmark";

const COLUMNS = [
  {
    title: "Marketplace",
    links: [
      { href: "/browse", label: "Browse workers" },
      { href: "/#categories", label: "Service categories" },
      { href: "/platform#workflow", label: "How it works" },
      { href: "/platform#commission", label: "Service agreements" },
    ],
  },
  {
    title: "For workers",
    links: [
      { href: "/signup?role=worker", label: "Create a profile" },
      { href: "/platform#onboarding", label: "Onboarding pathways" },
      { href: "/dashboard/worker", label: "Worker dashboard" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/platform#compliance", label: "Regulatory alignment" },
      { href: "/platform#fairness", label: "Fair competition" },
      { href: "/platform#privacy", label: "Data privacy" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-periwinkle/35 bg-navy text-newsprint">
      <div className="container-page py-16">
        <div className="grid gap-10 md:grid-cols-[1.4fr_repeat(3,1fr)]">
          <div className="flex flex-col gap-4">
            <Wordmark variant="light" />
            <p className="max-w-[34ch] text-[14px] leading-[1.4] text-newsprint/80">
              A verified marketplace connecting Koronadal City households with
              vetted, accountable blue-collar service professionals.
            </p>
            <p className="caption text-periwinkle">Koronadal City, South Cotabato</p>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="mb-3 font-[family-name:var(--font-system-ui)] text-[10px] uppercase tracking-[-0.3px] text-periwinkle">
                {col.title}
              </h3>
              <ul className="flex flex-col gap-2">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-[14px] text-newsprint/85 no-underline transition-colors hover:text-gold hover:underline hover:underline-offset-2">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="mt-12 flex flex-col gap-3 border-t border-periwinkle/30 pt-6 sm:flex-row sm:items-center sm:justify-between">
          <p className="caption text-newsprint/70">
            Platform intermediary status under the Philippine Labor Code. Not an
            employer of record.
          </p>
          <p className="caption text-newsprint/70">
            Operates in alignment with RA 10173 and RA 7394.
          </p>
        </div>
      </div>
    </footer>
  );
}
