export const passwordHelp = "Use at least 12 characters. A unique passphrase works well.";

export function validateNewPassword(password: string, confirmation: string) {
  if (Array.from(password).length < 12 || new TextEncoder().encode(password).length > 72 || !password.trim()) throw new Error("Use at least 12 characters and no more than 72 bytes for your password.");
  if (password !== confirmation) throw new Error("The passwords do not match.");
  return password; // Spaces are intentional; passwords are never trimmed.
}

export function passwordAuthError(code?: string) {
  if (["over_request_rate_limit", "over_email_send_rate_limit", "over_sms_send_rate_limit"].includes(code ?? "")) return "Too many attempts. Please wait a little before trying again.";
  if (code === "email_not_confirmed") return "Confirm your email first. You can use the email-code option to verify your address.";
  if (code === "weak_password") return "Choose a stronger, unique password with at least 12 characters.";
  if (code === "same_password") return "Choose a different password from your current one.";
  if (["insufficient_aal", "mfa_verification_required"].includes(code ?? "")) return "Verify your authenticator before changing your password. Reload this page to continue.";
  return "We could not complete that request. Check your details and try again.";
}
