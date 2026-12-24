import { describe, expect, it } from "vitest";
import { formatInr } from "./money";

describe("formatInr", () => {
  it("formats paise as Indian rupees", () => {
    expect(formatInr(69900)).toBe("₹699.00");
  });

  it("rejects amounts that cannot be represented as whole paise", () => {
    expect(() => formatInr(99.5)).toThrow(RangeError);
    expect(() => formatInr(-1)).toThrow(RangeError);
  });
});
