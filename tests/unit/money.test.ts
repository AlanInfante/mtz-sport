import { describe, expect, it } from "vitest";
import {
  centsToDecimalString,
  centsToPesosInput,
  formatMoney,
  parsePesosToCents,
} from "../../src/lib/money.ts";

describe("money", () => {
  it("formats cents for display without float math", () => {
    expect(formatMoney(2890000).replace(/\s/g, " ")).toBe("$ 28.900");
    expect(formatMoney(150050).replace(/\s/g, " ")).toBe("$ 1.500,50");
  });

  it("builds a decimal string for structured data", () => {
    expect(centsToDecimalString(2890000)).toBe("28900.00");
    expect(centsToDecimalString(5)).toBe("0.05");
  });

  it("parses operator input into cents", () => {
    expect(parsePesosToCents("28900")).toBe(2890000);
    expect(parsePesosToCents("28.900")).toBe(2890000);
    expect(parsePesosToCents("$ 28.900,50")).toBe(2890050);
    expect(parsePesosToCents("1500.5")).toBe(150050);
    expect(parsePesosToCents("1,5")).toBe(150);
  });

  it("rejects empty, zero and malformed input", () => {
    expect(parsePesosToCents("")).toBeNull();
    expect(parsePesosToCents("abc")).toBeNull();
    expect(parsePesosToCents("0")).toBeNull();
    expect(parsePesosToCents("1,234")).toBe(123400);
    expect(parsePesosToCents("10,123")).toBe(1012300);
    expect(parsePesosToCents("1.5.5")).toBeNull();
  });

  it("round-trips cents through the editable text", () => {
    expect(centsToPesosInput(2890000)).toBe("28900");
    expect(centsToPesosInput(150050)).toBe("1500,50");
    expect(parsePesosToCents(centsToPesosInput(150050))).toBe(150050);
  });
});
