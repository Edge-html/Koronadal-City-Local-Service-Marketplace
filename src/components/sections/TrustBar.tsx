/** Monochrome partner wordmarks for the trust bar. No color logos allowed. */
const TRUST_BAR = [
  "PESO Koronadal",
  "City Government",
  "Barangay Hall Network",
  "TESDA Region XII",
  "7-Eleven CliQQ",
  "GCash",
];

export function TrustBar() {
  return (
    <section className="container-page pt-10">
      <div className="flex flex-col items-center gap-5 rounded-xl border border-periwinkle/35 bg-white/10 px-6 py-6 backdrop-blur-sm">
        <p className="caption text-center text-newsprint/80">
          Aligned with local government and national service networks
        </p>
        <ul className="flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
          {TRUST_BAR.map((name) => (
            <li
              key={name}
              className="text-[14px] leading-none font-medium tracking-[-0.02em] whitespace-nowrap text-newsprint"
            >
              {name}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
