/** Development-only request windows. Replace/review these before real commerce.
 * Policies are snapshotted when a request is created; they never rewrite a purchase.
 */
export const operationsPolicies = {
  revision: "development-requests-v1",
  kind: "development-test" as "development-test" | "approved",
  cancellationWindowHours: 72,
  returnWindowHours: 336,
};
