import Link from "next/link";
import { ArrowRight } from "lucide-react";

/** Closing call to action. Used at the foot of both marketing pages. */
export function ClosingCta() {
  return (
    <section className="section container-page">
      <div className="flex flex-col items-center gap-6 rounded-2xl border border-periwinkle/40 bg-navy px-6 py-16 text-center text-newsprint shadow-lg">
        <h2 className="max-w-[22ch] text-[28px] leading-[1.2] font-medium tracking-[-0.02em] text-newsprint">
          Find a verified pro, or get verified yourself.
        </h2>
        <p className="max-w-[56ch] text-[16px] leading-[1.4] text-newsprint/85">
          Households request a service and agree on the work directly with a
          verified provider in chat. Both sides confirm before work begins, and
          payment goes directly to the worker.
        </p>

        <div className="flex flex-col items-center gap-3 sm:flex-row">
          <Link href="/browse" className="btn-primary w-full border-gold bg-gold font-semibold text-navy hover:border-gold-200 hover:bg-gold-200 sm:w-auto no-underline">
            Browse verified workers
            <ArrowRight size={15} strokeWidth={1.5} />
          </Link>
          <Link
            href="/signup?role=worker"
            className="btn-neutral w-full border-periwinkle/60 bg-white/10 text-newsprint hover:bg-white/20 sm:w-auto no-underline"
          >
            Join as a worker
          </Link>
        </div>
      </div>
    </section>
  );
}
