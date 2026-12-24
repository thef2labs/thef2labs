import { describe, expect, it } from "vitest";
import { isAdminPreview, readEnvironment } from "./environment";
import { assessReadiness, requiredSchemaVersion, type ServiceEvidence } from "./readiness";
import { launchInputDefinitions, missingLaunchInputs, type LaunchInputs } from "./launch-inputs";

const services = {
  NEXT_PUBLIC_SUPABASE_URL: "https://dev-f2.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test",
  SUPABASE_SECRET_KEY: "sb_secret_test", SUPABASE_PROJECT_REF: "dev-f2", PRODUCTION_SUPABASE_PROJECT_REF: "prod-f2",
  NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_test_example", RAZORPAY_KEY_SECRET: "server-test-value", RAZORPAY_WEBHOOK_SECRET: "webhook-test-value",
};
describe("explicit environment boundaries", () => {
  it("defaults to a credential-free local fixture with purchases disabled", () => {
    expect(readEnvironment({})).toMatchObject({ application: "local", mode: "fixture", payment: "disabled", purchasesEnabled: false });
    expect(isAdminPreview(readEnvironment({}))).toBe(true);
  });
  for (const application of ["local", "preview", "staging", "production"]) {
    for (const mode of ["fixture", "connected"]) {
      for (const payment of ["disabled", "test", "live"]) {
        for (const purchases of ["true", "false"]) {
          const valid = mode === "fixture" ? ["local", "preview"].includes(application) && payment === "disabled" && purchases === "false" :
            (application === "production" ? payment !== "test" : payment !== "live") &&
            (application !== "staging" || payment === "test") && (purchases === "false" || payment !== "disabled");
          it(`${valid ? "accepts" : "rejects"} ${application}/${mode}/${payment}/purchases=${purchases}`, () => {
            const prod = application === "production";
            const variables = { ...services, APP_ENV: application, APP_ORIGIN: "https://f2.example", STOREFRONT_MODE: mode, PAYMENT_MODE: payment, PURCHASES_ENABLED: purchases, COMMERCE_LAUNCH_APPROVAL: "recorded-g7-example", ...(prod ? { NEXT_PUBLIC_SUPABASE_URL: "https://prod-f2.supabase.co", SUPABASE_PROJECT_REF: "prod-f2" } : {}), NEXT_PUBLIC_RAZORPAY_KEY_ID: payment === "live" ? "rzp_live_example" : "rzp_test_example" };
            if (valid) expect(() => readEnvironment(variables)).not.toThrow();
            else expect(() => readEnvironment(variables)).toThrow();
          });
        }
      }
    }
  }
  it.each(["APP_ENV", "STOREFRONT_MODE", "PAYMENT_MODE", "PURCHASES_ENABLED"])("rejects an invalid %s value", key => expect(() => readEnvironment({ [key]: "other" })).toThrow("must be"));
  it("rejects incomplete configuration and wrong project identities", () => {
    expect(() => readEnvironment({ STOREFRONT_MODE: "connected" })).toThrow("configuration is incomplete");
    expect(() => readEnvironment({ ...services, STOREFRONT_MODE: "connected", SUPABASE_PROJECT_REF: "wrong" })).toThrow("does not match");
    expect(() => readEnvironment({ ...services, STOREFRONT_MODE: "connected", PRODUCTION_SUPABASE_PROJECT_REF: "dev-f2" })).toThrow("Nonproduction");
    expect(() => readEnvironment({ ...services, APP_ENV: "production", APP_ORIGIN: "https://f2.example", STOREFRONT_MODE: "connected" })).toThrow("identity");
  });
  it("rejects live keys even while preview payments are disabled", () => expect(() => readEnvironment({ NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_live_example" })).toThrow("forbidden"));
  it("requires explicit hosted identity and safe canonical origins", () => {
    expect(() => readEnvironment({ VERCEL_ENV: "preview" })).toThrow("APP_ENV");
    for (const APP_ORIGIN of ["javascript:alert(1)", "https://user:pass@example.com", "https://example.com/path", "https://example.com?secret=x"]) expect(() => readEnvironment({ APP_ORIGIN })).toThrow("origin");
    expect(() => readEnvironment({ APP_ENV: "preview", APP_ORIGIN: "http://example.com" })).toThrow("HTTPS");
  });
  it("permits a paused live deployment but requires approval to activate purchases", () => {
    const variables = { ...services, APP_ENV: "production", APP_ORIGIN: "https://f2.example", STOREFRONT_MODE: "connected", SUPABASE_PROJECT_REF: "prod-f2", NEXT_PUBLIC_SUPABASE_URL: "https://prod-f2.supabase.co", PAYMENT_MODE: "live", NEXT_PUBLIC_RAZORPAY_KEY_ID: "rzp_live_example" };
    expect(readEnvironment({ ...variables, PURCHASES_ENABLED: "false" }).purchasesEnabled).toBe(false);
    expect(() => readEnvironment({ ...variables, PURCHASES_ENABLED: "true" })).toThrow("LAUNCH_APPROVAL");
  });
});

describe("release readiness", () => {
  const approval = { value: "Reviewed test input", approvedBy: "Test reviewer", approvedAt: "2026-12-10T10:00:00Z", evidence: "review/test-record" };
  const inputs = Object.fromEntries(launchInputDefinitions.map(([id]) => [id, { ...approval }])) as LaunchInputs;
  const evidence: ServiceEvidence = { projectRef: "dev-f2", environment: "staging", schemaVersion: requiredSchemaVersion, authReady: true, mailReady: true, webhookReady: true, workerReady: true };
  const connected = { ...services, APP_ENV: "staging", APP_ORIGIN: "https://staging.f2.example", STOREFRONT_MODE: "connected", PAYMENT_MODE: "test" };
  it("never reports a fixture preview as production-ready", () => {
    const result = assessReadiness({});
    expect(result.ready).toBe(false);
    expect(result.missingApprovals).toHaveLength(7);
    expect(result.blockers).toContain("Connected service verification is pending.");
  });
  it("requires actual service evidence rather than a configuration flag", () => {
    expect(assessReadiness(connected, undefined, inputs).ready).toBe(false);
    expect(assessReadiness(connected, evidence, inputs).ready).toBe(true);
    for (const change of [{ projectRef: "prod-f2" }, { environment: "production" }, { schemaVersion: "old" }, { authReady: false }, { mailReady: false }, { webhookReady: false }, { workerReady: false }]) expect(assessReadiness(connected, { ...evidence, ...change }, inputs).ready).toBe(false);
  });
  it("blocks missing or incomplete business approvals", () => {
    expect(missingLaunchInputs(inputs)).toEqual([]);
    for (const [id] of launchInputDefinitions) {
      const incomplete = { ...inputs, [id]: null };
      expect(assessReadiness(connected, evidence, incomplete).ready).toBe(false);
      expect(missingLaunchInputs(incomplete)).toContain(id);
    }
    expect(missingLaunchInputs({ ...inputs, catalog: { ...approval, evidence: "" } })).toContain("catalog");
  });
});
