import { managementConfig } from "./supabase-management.mjs";

try {
  const { ref, token } = managementConfig();
  const endpoint = `https://api.supabase.com/v1/projects/${ref}/config/auth`;
  const previous = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` }, redirect: "error", signal: AbortSignal.timeout(15000) });
  if (!previous.ok) throw new Error(`Auth configuration inspection failed (HTTP ${previous.status}).`);
  const current = await previous.json();
  if (process.argv.includes("--apply")) {
    const response = await fetch(endpoint, {
      method: "PATCH", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        external_email_enabled: true,
        mailer_autoconfirm: false,
        mailer_otp_length: 6,
        mailer_otp_exp: 600,
        password_min_length: Math.max(12, Number(current.password_min_length) || 0),
        security_update_password_require_reauthentication: true,
        ...(current.smtp_host ? {
        mailer_subjects_magic_link: "Your F2 Labs sign-in code",
        mailer_subjects_confirmation: "Confirm your F2 Labs account",
        mailer_templates_magic_link_content: "<h2>Sign in to F2 Labs</h2><p>Your sign-in code is <strong>{{ .Token }}</strong>.</p><p>This code expires in 10 minutes. If you did not request it, you can ignore this email.</p>",
        mailer_templates_confirmation_content: "<h2>Welcome to F2 Labs</h2><p>Confirm your email with this code: <strong>{{ .Token }}</strong>.</p><p>This code expires in 10 minutes. If you did not request it, you can ignore this email.</p>",
        mailer_subjects_recovery: "Reset your F2 Labs password",
        mailer_templates_recovery_content: "<h2>Reset your F2 Labs password</h2><p>Your recovery code is <strong>{{ .Token }}</strong>.</p><p>Return to the F2 Labs page where you requested it and enter the code. It expires in 10 minutes. If you did not request a reset, ignore this email.</p>",
        mailer_subjects_reauthentication: "Confirm your F2 Labs password change",
        mailer_templates_reauthentication_content: "<h2>Confirm your password change</h2><p>Your confirmation code is <strong>{{ .Token }}</strong>.</p><p>Enter it only on the F2 Labs password settings page where you requested it. If you did not request this change, do not share this code.</p>",
        } : {}),
      }), redirect: "error", signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error(`Auth configuration update failed (HTTP ${response.status}).`);
  }
  const response = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` }, redirect: "error", signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Auth configuration inspection failed (HTTP ${response.status}).`);
  const config = await response.json();
  console.log(JSON.stringify({ otpLength: config.mailer_otp_length, otpExpirySeconds: config.mailer_otp_exp, requiresEmailVerification: config.mailer_autoconfirm === false, customSmtpConfigured: Boolean(config.smtp_host), minimumPasswordLength: config.password_min_length, securePasswordChange: config.security_update_password_require_reauthentication, signupTemplateContainsCode: config.mailer_templates_confirmation_content?.includes("{{ .Token }}"), signinTemplateContainsCode: config.mailer_templates_magic_link_content?.includes("{{ .Token }}"), recoveryTemplateContainsCode: config.mailer_templates_recovery_content?.includes("{{ .Token }}"), reauthenticationTemplateContainsCode: config.mailer_templates_reauthentication_content?.includes("{{ .Token }}") }));
  console.log("No email was sent. SMTP credentials were not printed or modified.");
  if (!config.smtp_host) console.log("Configure custom SMTP, then rerun --apply to install the code templates. Supabase blocks template changes on this project's default sender.");
} catch (error) { console.error(error.message); process.exitCode = 1; }
