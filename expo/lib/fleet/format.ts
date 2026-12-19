/** 1234567 -> "12,34,567", the grouping used in India. */
export function inr(value: number): string {
  const n = Math.round(Math.abs(value)).toString();
  const sign = value < 0 ? "-" : "";
  if (n.length <= 3) return sign + n;
  const last = n.slice(-3);
  const rest = n.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
  return `${sign}${rest},${last}`;
}

/** Minutes after midnight -> "22:30"; wraps past midnight. */
export function clock(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${h < 10 ? "0" : ""}${h}:${mm < 10 ? "0" : ""}${mm}`;
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
