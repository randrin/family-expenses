export function amountToMinor(value: string): number | null {
  const normalized = value.trim().replace(/[\s\u00A0\u202F]/g, "").replace(/,/g, ".");
  if (normalized === "" || normalized === ".") return 0;
  if (!/^\d+(\.\d{0,2})?$/.test(normalized)) return null;
  const [whole = "0", fraction = ""] = normalized.split(".");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0").slice(0, 2));
  return Number.isSafeInteger(cents) && cents >= 0 && cents <= 2_000_000_000 ? cents : null;
}

export function minorToInput(amountMinor: number, locale: string): string {
  const whole = Math.trunc(Math.max(0, amountMinor) / 100);
  const fraction = String(Math.abs(amountMinor) % 100).padStart(2, "0");
  return `${whole}${locale === "en" ? "." : ","}${fraction}`;
}

export function monthStart(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-01`;
}

export function localToday(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
