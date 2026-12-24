import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
vi.mock("@/lib/use-hydrated", () => ({ useHydrated: () => true }));
import { ConnectedLogin } from "./connected-login";

it("keeps password sign-in available when email sending is paused", () => {
  const html = renderToStaticMarkup(createElement(ConnectedLogin, { returnTo: "/account", enabled: false }));
  expect(html).toContain('aria-label="Password sign-in"');
  expect(html).toContain('autoComplete="current-password"');
  expect(html).not.toContain("<fieldset disabled");
});
it("explains the additional staff authenticator check", () => {
  const html = renderToStaticMarkup(createElement(ConnectedLogin, { returnTo: "/admin", enabled: true }));
  expect(html).toContain("Staff access also requires authenticator verification.");
});
it("opens the actual sign-in-code flow directly without creating another account", () => {
  const html = renderToStaticMarkup(createElement(ConnectedLogin, { returnTo: "/admin", enabled: true, initialMethod: "code" }));
  expect(html).toContain('aria-label="Email sign-in"');
  expect(html).toContain("Send sign-in code");
  expect(html).not.toContain('autoComplete="current-password"');
});
