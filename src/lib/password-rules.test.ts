import { expect, it } from "vitest";
import { validateNewPassword, passwordAuthError } from "./password-rules";
import { safeReturnPath } from "./auth-rules";

it("preserves password spaces and permits unique passphrases", () => {
  const password = "  a long unique passphrase  ";
  expect(validateNewPassword(password, password)).toBe(password);
});
it.each(["short", " ".repeat(20), "a".repeat(73), "🙂".repeat(19)])("rejects insufficient or excessive password input", password => expect(() => validateNewPassword(password, password)).toThrow());
it("requires an exact confirmation without normalization", () => expect(() => validateNewPassword("a long password ", "a long password")).toThrow("match"));
it("keeps password settings return paths internal", () => { expect(safeReturnPath("/account/security")).toBe("/account/security"); expect(safeReturnPath("/account/security?next=https://evil.example")).toBe("/collections"); });
it("uses allowlisted error messages without exposing provider details", () => { expect(passwordAuthError("over_request_rate_limit")).toContain("Too many"); expect(passwordAuthError("insufficient_aal")).toContain("authenticator"); expect(passwordAuthError("private-provider-error")).not.toContain("private-provider-error"); });
