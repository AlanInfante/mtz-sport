/**
 * Builds a wa.me deep link with a prefilled message. The number is digits only, with country code
 * (e.g. 5491100000000); anything else is stripped so a stray "+" or space cannot break the link.
 */
export function buildWhatsAppLink(number: string, message?: string): string {
  const digits = number.replace(/\D/g, "");
  const base = `https://wa.me/${digits}`;
  const text = message?.trim();
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}

export const GENERIC_GREETING = "Hola MTZ Sport! Quiero hacer una consulta.";

export function productInquiryMessage(name: string): string {
  return `Hola MTZ Sport! Quiero consultar por: ${name}`;
}
