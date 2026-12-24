import { readEnvironment } from "./environment";
import { launchInputs, missingLaunchInputs, type LaunchInputs } from "./launch-inputs";

export const readinessVersion = 1;
export const requiredSchemaVersion = "f2-operations-1";
export type ServiceEvidence = {
  projectRef: string;
  environment: string;
  schemaVersion: string;
  authReady: boolean;
  mailReady: boolean;
  webhookReady: boolean;
  workerReady: boolean;
};

// Evidence must come from authenticated live probes, never environment booleans.
// Until connected adapters exist, absence of evidence always blocks release.
export function assessReadiness(
  variables: Record<string, string | undefined> = process.env,
  evidence?: ServiceEvidence,
  inputs: LaunchInputs = launchInputs,
) {
  const blockers: string[] = [];
  let environment;
  try { environment = readEnvironment(variables); }
  catch (error) {
    return { version: readinessVersion, ready: false, blockers: [error instanceof Error ? error.message : "Invalid configuration."], missingApprovals: missingLaunchInputs(inputs) };
  }
  if (environment.mode !== "connected") blockers.push("Connected services are not configured; fixture preview only.");
  if (!evidence) blockers.push("Connected service verification is pending.");
  else {
    if (evidence.projectRef !== environment.projectRef || evidence.environment !== environment.application) blockers.push("Protected database environment marker does not match this application.");
    if (evidence.schemaVersion !== requiredSchemaVersion) blockers.push("Database schema is incompatible with this release.");
    for (const key of ["authReady", "mailReady", "webhookReady", "workerReady"] as const) {
      if (!evidence[key]) blockers.push(`${key}: verification failed or is missing.`);
    }
  }
  const missingApprovals = missingLaunchInputs(inputs);
  if (missingApprovals.length) blockers.push("Business launch inputs still require approval.");
  return { version: readinessVersion, ready: blockers.length === 0, blockers, missingApprovals };
}
