import type { Metadata } from "next";
import Link from "next/link";
import { Workflow } from "@/components/sections/Workflow";
import { LiveProductCard } from "@/components/sections/ProductCard";
import { Commission } from "@/components/sections/Commission";
import { Onboarding } from "@/components/sections/Onboarding";
import { Compliance } from "@/components/sections/Compliance";
import { ClosingCta } from "@/components/sections/ClosingCta";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How households and service providers request work, agree in chat, complete jobs, and review the experience.",
};

/**
 * Platform detail page.
 *
 * Everything operational, split out of the landing page: the lifecycle, how
 * workers get onboarded, and the legal
 * posture. The landing page keeps the pitch; this page carries the specifics.
 */
export default function PlatformPage() {
  return (
    <>
      <PlatformHeader />
      <Workflow />
      <LiveProductCard />
      <Commission />
      <Onboarding />
      <Compliance />
      <ClosingCta />
    </>
  );
}

function PlatformHeader() {
  return (
    <div className="bg-gradient-to-b from-navy via-[#002878] to-navy py-14 text-newsprint">
      <section className="container-page">
        <div className="max-w-[70ch]">
          <p className="font-[family-name:var(--font-system-ui)] text-[10px] uppercase tracking-[-0.3px] text-periwinkle">
            Platform
          </p>
          <h1 className="mt-3 text-[clamp(30px,5.2vw,56px)] leading-[1.08] tracking-[-0.02em] text-newsprint">
            How the marketplace actually runs.
          </h1>
          <p className="mt-4 max-w-[64ch] text-[17px] leading-[1.45] text-newsprint/85">
            The job lifecycle, how service professionals
            are verified, and the framework the platform operates inside. The
            details behind the promise on the{" "}
            <Link href="/" className="text-gold underline underline-offset-2 hover:text-gold-200">
              home page
            </Link>
            .
          </p>

          <nav
            className="mt-8 flex flex-wrap gap-2 border-t border-periwinkle/35 pt-6"
            aria-label="On this page"
          >
            {[
              ["#workflow", "Workflow"],
              ["#commission", "Agree & pay"],
              ["#onboarding", "Onboarding"],
              ["#compliance", "Compliance"],
            ].map(([href, label]) => (
              <a
                key={href}
                href={href}
                className="rounded-md border border-periwinkle/50 bg-white/10 px-3 py-1.5 text-[13px] tracking-[-0.02em] text-newsprint no-underline transition-colors hover:bg-white/20"
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </section>
    </div>
  );
}
