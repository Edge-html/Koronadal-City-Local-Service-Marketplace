import Link from "next/link";
import { cx } from "@/lib/utils";

/**
 * Compact monogram mark. Deliberately monochrome: the single saturated color
 * in this system belongs to the primary action button and nothing else.
 *
 * Defaults to /landing, not /. The masthead is the brand's front door and
 * should introduce the marketplace; `/` is the signed-in working home, which
 * bounces a visitor straight back here when they have no account.
 */
export function Wordmark({
  href = "/landing",
  variant = "dark",
  className,
}: {
  href?: string;
  variant?: "dark" | "light";
  className?: string;
}) {
  const light = variant === "light";
  return (
    <Link
      href={href}
      className={cx(
        "group inline-flex items-center gap-2 rounded-md no-underline",
        className,
      )}
      aria-label="KoroHanap — landing page"
    >
      <span
        aria-hidden
        className={cx(
          "flex h-6 w-6 items-center justify-center rounded-[3px] text-[11px] leading-none font-bold tracking-[-0.04em]",
          light ? "bg-gold text-navy" : "bg-char text-newsprint",
        )}
      >
        KH
      </span>
      <span
        className={cx(
          "text-[15px] leading-none font-medium tracking-[-0.02em]",
          light ? "text-newsprint" : "text-char",
        )}
      >
        Koro<span className={light ? "text-periwinkle" : "text-stone-500"}>Hanap</span>
      </span>
    </Link>
  );
}
