// Money is always integer minor units (cents) plus a currency code — never a float.

export const DEFAULT_CURRENCY = "ARS";

/** Formats cents for display: 2890000 -> "$ 28.900" (es-AR, no decimals when they are zero). */
export function formatMoney(cents: number, currency: string = DEFAULT_CURRENCY): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat("es-AR", {
    style: "currency",
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/** Price as a plain decimal string for schema.org / machine consumers: 2890000 -> "28900.00". */
export function centsToDecimalString(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/**
 * Parses what an operator types in a price box into cents. Accepts "28900", "28.900",
 * "28.900,50", "28900.5". Returns null when it is not a positive amount.
 */
export function parsePesosToCents(input: string): number | null {
  const raw = input.replace(/[^\d.,]/g, "");
  if (!raw) return null;

  const lastComma = raw.lastIndexOf(",");
  const lastDot = raw.lastIndexOf(".");
  const decimalAt = Math.max(lastComma, lastDot);
  let integerPart = raw;
  let fraction = "";

  if (decimalAt !== -1) {
    const afterSeparator = raw.slice(decimalAt + 1);
    // A separator followed by exactly 3 digits is a thousands separator ("28.900"), not decimals.
    const isThousands = afterSeparator.length === 3 && (lastComma === -1 || lastDot === -1);
    if (!isThousands) {
      integerPart = raw.slice(0, decimalAt);
      // "1.5.5": the decimal separator cannot also appear in the integer part.
      if (integerPart.includes(raw.charAt(decimalAt))) return null;
      fraction = afterSeparator;
    }
  }

  const digits = integerPart.replace(/[.,]/g, "");
  if (!/^\d+$/.test(digits) || fraction.length > 2) return null;
  const cents = Number(digits) * 100 + Number(fraction.padEnd(2, "0") || "0");
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}

/** Cents back to the editable text an operator expects: 2890000 -> "28900". */
export function centsToPesosInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2).replace(".", ",");
}
