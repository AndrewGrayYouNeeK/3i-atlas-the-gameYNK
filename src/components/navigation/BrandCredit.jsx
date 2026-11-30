/** Exact site credit line. Keep the wording unchanged. */
export const BRAND_CREDIT = 'YouNeeK™ · © 2026 Andrew Gray';

export default function BrandCredit({ className = '' }) {
  return (
    <p
      className={`font-orbitron text-[9px] tracking-[0.12em] text-white/45 text-center leading-none whitespace-nowrap ${className}`}
      data-brand-credit
    >
      {BRAND_CREDIT}
    </p>
  );
}
