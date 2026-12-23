# Login, signup and admin verification — 23 December 2026

Verified against the optimized connected development preview on
`http://127.0.0.1:3100` and its configured development Supabase project.
All checks below passed. No application change was needed.

## Completed checks

| Flow | Verified behavior |
| --- | --- |
| Password sign-in | Correct credentials enter the account; incorrect credentials are rejected; reload keeps the session; password visibility controls work; a simulated provider outage displays an error and leaves the form retryable |
| Signup | Short passwords are blocked before a request; mismatched confirmation is rejected; unconfirmed accounts cannot sign in; verification of a real provider-generated signup proof confirms the disposable account and opens its account page |
| Email-code sign-in | Address normalization; spaced-code paste; resend cooldown; actual provider rejection of an incorrect code; successful verification and internal return navigation; used-code replay denied |
| Password recovery | Incorrect code rejected, actual recovery proof verified, password reset saved, previous password rejected, new password accepted and recovery-proof replay denied |
| Safe navigation and logout | External return destinations resolve to the account; internal destinations work; method changes clear passwords; logout removes private access |
| Admin eligibility | Anonymous users redirect to sign-in; customers are denied even with owner metadata or a real verified authenticator; password-only staff stop at MFA; revoked membership loses access immediately |
| Admin APIs and database | Six connected API entry points reject unauthorized users; private responses use no-store headers; fixture admin API is unavailable; customer inquiry reads and admin overview RPC access are denied |
| First-time authenticator | Actual Supabase QR decodes; unfinished enrollment can be replaced; wrong-code feedback works; confirming the new factor opens the dashboard; reload retains access |
| Remembered admin session | Password plus initial MFA, persistent cookies, valid-session login bypass, provider refresh retaining aal2, actual browser profile close/reopen, canonical local-host alias and durable explicit logout |
| Admin pages and roles | All nine connected admin sections load for a verified Owner; Support restrictions remain in place; layouts fit 320, 390, 768, 1280 and 1920px widths |

No uncaught browser errors were recorded by the completed browser checks.
The password, signup and recovery forms also passed their five-width review.

## Commands and regression coverage

- `npm run test:password-auth` — passed.
- `npm run test:auth-entry` — passed; new repeatable entry/validation/OTP check.
- `npm run test:signin-ui` — passed, including corrected-address flow and disabled email controls without JavaScript.
- `npm run test:mfa-qr` — passed; extended to complete first-time enrollment and verify dashboard access.
- `npm run test:admin-session` — passed, including actual browser restart.
- `npm run test:admin-access` — passed, including live membership revocation.
- `npm run test:admin-layout` — passed for all nine sections.
- Targeted connected-login, password-rules and session unit suites — **24 tests passed**.
- Zero-warning ESLint for the added/updated verification scripts — passed.

Only verification scripts, their test helper, the package script entry and these
documents changed. The application build was unchanged, so no rebuild was needed.
The new MFA test scopes its error assertion to the application message; the
framework has its own alert announcer as well.

## Isolation and limits

All connected identities, passwords, authenticator factors and membership
changes belonged to disposable accounts created by the checks. Those accounts
and factors were removed. Existing customer/admin accounts were not changed.
No order, payment, email or operational record was created.

Email-capable browser requests were intercepted. Signup, recovery and sign-in
proofs were generated through the provider's admin API for disposable identities
without sending email, then verified against the actual provider. This verifies
the application and provider confirmation paths; SMTP delivery, inbox placement
and real recipient delivery were not retested. The simulated provider-error
case and email request UI responses were intentionally intercepted.

Ignored local results are stored under `tmp/password-review/result.json`,
`tmp/auth-entry-review/result.json`, `tmp/admin-session-review/result.json` and
`tmp/admin-access-review/result.json`. Enrollment secrets and authenticator codes
are not included in the reports or screenshots.

The connected optimized preview remains running on port 3100.
