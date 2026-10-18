import { describe, expect, it } from "vitest";
import {
  buildWhatsAppLink,
  GENERIC_GREETING,
  productInquiryMessage,
} from "../../src/lib/whatsapp.ts";

const NUMBER = "5491155551234";

function parse(link: string) {
  const url = new URL(link);
  return { origin: url.origin, path: url.pathname, text: url.searchParams.get("text") };
}

describe("buildWhatsAppLink", () => {
  it("points at wa.me/<number> with the greeting prefilled", () => {
    const link = buildWhatsAppLink(NUMBER, GENERIC_GREETING);

    expect(parse(link)).toEqual({
      origin: "https://wa.me",
      path: `/${NUMBER}`,
      text: GENERIC_GREETING,
    });
  });

  it("omits the text parameter when there is no message", () => {
    expect(buildWhatsAppLink(NUMBER)).toBe(`https://wa.me/${NUMBER}`);
    expect(buildWhatsAppLink(NUMBER, "   ")).toBe(`https://wa.me/${NUMBER}`);
  });

  it("keeps only digits of the number so a stray + or spaces cannot break the link", () => {
    expect(buildWhatsAppLink("+54 9 11 5555-1234")).toBe(`https://wa.me/${NUMBER}`);
  });

  it("encodes accents and URL-reserved characters so the message arrives intact", () => {
    const message = "Hola! ¿Tenés creatina & whey? #urgente 100%";
    const link = buildWhatsAppLink(NUMBER, message);

    expect(link).not.toContain(" ");
    expect(link).not.toMatch(/[&#](?!text)/); // no raw & or # from the message leaked into the URL
    expect(parse(link).text).toBe(message);
  });
});

describe("productInquiryMessage", () => {
  it("names the real product so the operator knows what the customer is asking about", () => {
    const message = productInquiryMessage("Creatina Monohidratada 300g");

    expect(message).toContain("Creatina Monohidratada 300g");
    expect(message).not.toBe(GENERIC_GREETING);
  });

  it("produces a distinct, correct link per product and per combo", () => {
    const product = parse(buildWhatsAppLink(NUMBER, productInquiryMessage("Whey Protein 1kg")));
    const comboLink = parse(buildWhatsAppLink(NUMBER, productInquiryMessage("Combo Fuerza")));

    expect(product.text).toContain("Whey Protein 1kg");
    expect(comboLink.text).toContain("Combo Fuerza");
    expect(product.text).not.toBe(comboLink.text);
  });

  it("survives names with special characters", () => {
    const name = 'Pre-Entreno "Explosive" 300g & más';
    expect(parse(buildWhatsAppLink(NUMBER, productInquiryMessage(name))).text).toContain(name);
  });
});
