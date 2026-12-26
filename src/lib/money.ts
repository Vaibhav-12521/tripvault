// All money is whole paise (integers). Rupees with decimals exist only at the edges: forms and display.
export const MAX_PAISE = 10_000_000_000; // ₹10 crore for one expense

const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
const cents = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** "1,250.50" -> 125050. Returns null for anything that isn't a plain amount. */
export function parseRupees(input: unknown): number | null {
  const s = String(input ?? "").replace(/[₹,\s]/g, "");
  const m = /^(\d{1,10})(?:\.(\d{0,2}))?$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 100 + Number((m[2] ?? "").padEnd(2, "0"));
}

export function formatPaise(paise: number): string {
  const n = Number(paise) || 0;
  const abs = Math.abs(n);
  const text = "₹" + (abs % 100 === 0 ? whole.format(abs / 100) : cents.format(abs / 100));
  return n < 0 ? "-" + text : text;
}

export const formatSigned = (paise: number) => (Number(paise) > 0 ? "+" : "") + formatPaise(paise);

/** For form fields and CSV: 125050 -> "1250.50", 125000 -> "1250" */
export const plainRupees = (paise: number) => (Number(paise) % 100 === 0 ? String(Number(paise) / 100) : (Number(paise) / 100).toFixed(2));
