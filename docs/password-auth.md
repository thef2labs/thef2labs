# Password sign-in and recovery

Open `http://127.0.0.1:3100/account/login`. Password is the default sign-in option; email codes remain available. New customers choose **Create an account**, set a password, and confirm their email once with the six-digit signup code. Signup and purchasing never grant staff membership or marketing consent.

Already-registered addresses should sign in rather than repeat signup. Supabase can deliberately return an obscured signup response for an existing confirmed account. The signup confirmation now uses conditional wording and offers **Use email sign-in instead**, retaining the entered email and switching to the correct OTP endpoint. Password, email-code and recovery are separate methods; switching methods clears the client countdown while provider rate limits still apply. Direct links support `/account/login?method=code` and `/account/login?method=reset`; other method values fall back to password. No email address or secret is put in these URLs.

Existing email-code users keep the same account, addresses, history and staff membership. While signed in, open **Account → Password & security**, enter and confirm a new password, then save. If signed out and no password has been set, use the **Email code** tab once first. Future ordinary sign-ins use email and password. Staff still verify their authenticator before entering the admin. An enrolled authenticator must also be verified before changing a password.

**Forgot password?** sends a six-digit recovery code. Enter it on the same sign-in page, then choose a new password in authenticated security settings. Invalid, consumed or expired codes do not establish a session. Recovery does not remove MFA or activate a staff membership. Requests use generic wording to avoid confirming whether an account exists. No password, OTP or session token is placed in a URL.

New passwords require at least twelve characters; unique passphrases are supported, with a 72 UTF-8 byte input limit and exact confirmation. Spaces are not trimmed. Password fields support password managers and accessible Show/Hide controls. Passwords are sent directly to Supabase Auth over its HTTPS API; application code does not store them in business tables, browser storage, logs or environment configuration.

The development Supabase project has `password_min_length=12` (or an existing stronger minimum) and `security_update_password_require_reauthentication=true`. A session older than 24 hours needs the provider's email confirmation nonce before a password change. The form preserves edits, offers **Send confirmation code**, forwards the nonce with the update and enforces a resend cooldown. Email-code requests and signup/recovery depend on `AUTH_EMAIL_ENABLED`; existing password sign-in remains usable while email is paused. Controls are disabled before hydration, and forms use POST as their native method.

`npm run auth:configure-development -- --apply` preserves SMTP credentials and stronger existing character requirements, requires verified email, retains six-digit/600-second OTP settings, enables secure password changes, and installs signup, sign-in, recovery and reauthentication code templates. It is guarded to the configured nonproduction project and sends no email. Apply equivalent reviewed settings separately to any later isolated environment. Auth provider rate limits remain enabled. No new business database tables or migrations are needed.

## Returning to the same browser

The shared server session helper awaits `io()` before cookies and Supabase initialization. Auth SDK time reads therefore run at request time during Next 16.5 partial prefetching, including the password/security route. Private-page Suspense boundaries continue to provide the loading shell. The connected-account browser regression checks security prefetch, navigation and reload for timing errors.

Admin entry first checks the signed-in user's active staff membership on the server. Customers and revoked staff return to `/account` before seeing staff MFA setup. A customer-owned authenticator or an `owner` value in editable profile metadata grants no staff access. Operational APIs still require the active membership, appropriate role and verified MFA; anonymous calls return 401 and non-staff or unverified calls return 403.

An existing verified session is resumed server-side before the login form renders. Visiting /account/login?returnTo=/admin returns directly to /admin while that session remains valid, including remembered MFA assurance. The header Account control opens /account rather than starting another sign-in. Password is still the default for a genuinely signed-out browser; email codes are an optional alternative. A fresh admin session requires authenticator verification once, and sensitive operations retain their separate recent-authenticator requirement.

The browser uses Supabase's persistent session cookies and automatic refresh, with the SDK's established cookie lifetime. The provider continues to validate the session; the application creates no substitute trust flag or manufactured assurance. Closing a tab or browser does not sign out. Explicit Sign out, revoked/expired sessions or cleared browser cookies require a new sign-in. The admin sign-out control now shows a logout symbol and tooltip instead of an external-link arrow.

Local connected account/admin/checkout pages redirect between localhost and127.0.0.1 to APP_ORIGIN so a returning browser uses the host that owns its cookies. Native host-based Next redirects are used, because Proxy URL normalization otherwise converts the cross-host destination into a relative URL. These rules are disabled for fixtures and hosted environments and do not transfer tokens in URLs. The login session check runs inside the existing Suspense boundary after await io(), preventing the Auth SDK's time reads from entering a shared prerendered shell.

Run npm run test:admin-session to verify actual password sign-in, initial MFA enforcement, persistent cookie expiry, provider refresh retaining aal2, real Chrome profile close/reopen, canonical-host navigation, and sign-out that remains effective after restart. Only a disposable development Owner is used. Its browser profile, Auth account and membership are removed; the result file contains boolean evidence only. No email or real user password change is involved.

## Verification

```powershell
npm run test:password-auth
node scripts/verify-password-reauth-ui.mjs
npm run test:signin-ui
npm run test:connected-accounts -- --browser
```

The password acceptance script uses disposable development identities. It establishes an existing passwordless account, saves a password through the real browser/Auth API, checks incorrect/correct password sign-in and session persistence, verifies a real recovery code and rejects replay, changes the password and checks old-password rejection, verifies signup confirmation, and confirms that password-only staff sessions cannot mutate admin records or bypass MFA. It checks password/signup/recovery layouts at five widths. The admin API generates signup/recovery proofs without sending mail; browser email-request endpoints are intercepted. Actual password verification and update calls use the development Auth service. No real user password or authenticator is changed.

The stale-session UI check simulates the provider's reauthentication-needed response, verifies the confirmation request/cooldown and forwarded nonce, and intercepts both password updates and email sending. It does not claim an actual older-than-24-hours provider session was exercised. Separate real-session account checks verify ownership, sign-out and private-page denial. All disposable users, factors, profiles and test memberships are removed. Safe screenshots/results are in ignored `tmp/password-review/`; passwords and codes are never written there. These tests do not establish delivery of a recovery email to a real external inbox.
