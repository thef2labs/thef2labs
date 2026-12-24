export const launchInputDefinitions = [
  ["catalog", "Approved products and SKU-specific media", "Product owner"],
  ["identity", "Business identity, public domain and support contacts", "Owner"],
  ["pricing", "Delivery, serviceable PIN codes, fees and tax rules", "Owner"],
  ["policies", "Shipping, returns, personalization, privacy and terms", "Owner"],
  ["retention", "Retention periods, holds and erasure ownership", "Owner"],
  ["sender", "Verified email domain and approved templates", "Operations"],
  ["operations", "Support, incident and recovery owners", "Owner"],
] as const;

export type LaunchInputId = typeof launchInputDefinitions[number][0];
export type LaunchApproval = { value: string; approvedBy: string; approvedAt: string; evidence: string };
export type LaunchInputs = Record<LaunchInputId, LaunchApproval | null>;

// No business values are invented. Replace null only after a recorded business review.
export const launchInputs: LaunchInputs = {
  catalog: null, identity: null, pricing: null, policies: null,
  retention: null, sender: null, operations: null,
};

export function missingLaunchInputs(inputs: LaunchInputs = launchInputs) {
  return launchInputDefinitions.filter(([id]) => {
    const approval = inputs[id];
    return !approval || !approval.value.trim() || !approval.approvedBy.trim() ||
      !approval.evidence.trim() || !Number.isFinite(Date.parse(approval.approvedAt));
  }).map(([id]) => id);
}
