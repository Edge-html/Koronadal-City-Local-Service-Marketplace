"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, CirclePlay } from "lucide-react";
import { BARANGAYS } from "@/lib/constants";

export function Hero() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <section className="flex flex-col items-center px-6 pt-20 pb-6 text-center sm:pt-24">
      <LaunchPill mounted={mounted} />

      {/* Two lines: crisp off-white and periwinkle on dominant Azul Brant navy. */}
      <h1 className="font-display mt-8 text-[clamp(34px,8vw,100px)] leading-[0.82]">
        <span className="block text-newsprint">Verified trades.</span>
        <span className="-mt-0.06em block text-periwinkle">One clear price.</span>
      </h1>

      <p className="mt-8 max-w-[58ch] text-[16px] leading-[1.45] text-newsprint/85 sm:text-[17px]">
        KoroHanap connects Koronadal City households with verified local
        service providers. Agree on the work and service rate in chat, then pay
        the worker directly using the method you choose together.
      </p>

      <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row">
        <Link href="/browse" className="btn-primary w-full border-gold bg-gold font-semibold text-navy hover:border-gold-200 hover:bg-gold-200 sm:w-auto">
          Browse verified workers
          <ArrowRight size={15} strokeWidth={1.5} />
        </Link>
        <Link href="/signup" className="btn-neutral w-full border-periwinkle/60 bg-white/10 text-newsprint hover:bg-white/20 sm:w-auto">
          Join as a worker
        </Link>
      </div>

      <dl className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
        {[
          ["Local", "home services"],
          [String(BARANGAYS.length), "barangays served"],
          ["Direct", "worker payment"],
        ].map(([value, label]) => (
          <div key={label} className="flex items-baseline gap-2">
            <dt className="sr-only">{label}</dt>
            <dd className="text-[20px] leading-none font-medium tracking-[-0.4px] text-gold tabular-nums">
              {value}
            </dd>
            <span className="caption text-newsprint/75">{label}</span>
          </div>
        ))}
      </dl>
    </section>
  );
}

function LaunchPill({ mounted }: { mounted: boolean }) {
  return (
    <Link
      href="/platform"
      className="inline-flex items-center gap-2 rounded-full border border-periwinkle/50 bg-white/10 py-1.5 pr-3 pl-3 text-[12px] font-medium tracking-[-0.02em] text-newsprint no-underline transition-colors hover:bg-white/20"
    >
      <span className="flex h-4 w-4 items-center justify-center rounded-full bg-gold">
        <CirclePlay size={11} strokeWidth={1.5} className="text-navy" />
      </span>
      <span className={mounted ? "animate-in" : undefined}>
        Local providers &middot; Koronadal City
      </span>
    </Link>
  );
}
