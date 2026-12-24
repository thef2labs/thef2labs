# F2 Labs isolated staging deployment

The Owner now uses one Supabase project for a protected production candidate at `thef2labs-staging.vercel.app`, with `APP_ENV=production` and purchases disabled. Follow [live-payments.md](live-payments.md) and [the current environment reference](live-payments.env.example) for that setup. The instructions below describe the optional alternative with separate staging/production databases; they are not required for the selected single-project setup.

This publishes a protected review copy with purchases disabled. It does not enable real payments or approve a customer launch. Prepared 23 December 2026; no repository has been pushed and no hosting project has been created.

## 1. Put the reviewed source in a private repository

Create a private GitHub repository under your account, for example `f2labs-store`. The local repository currently has no commits or remote. Use `main` for the initial branch so the existing verification workflow runs on pushes.

Review the files before the initial commit. Include source, `public/`, migrations, scripts, package files, docs and the workflow. `.env.local`, dependencies, build output and temporary test files are already ignored. `sample assets/` is currently untracked and is not ignored: leave the original asset directory out of the initial commit unless you intentionally want to version it. The website uses its prepared assets in `public/`.

Inspect staged changes and run a secret scan before pushing. Never commit database passwords, Supabase server secrets/management tokens, Razorpay secrets, SMTP keys or populated environment files. The two committed environment examples contain placeholders only.

Require a passing verification workflow and a fresh-clone install/build before accepting this as the deployment baseline. Local test results are recorded in [verification.md](verification.md); the remote workflow has not run yet.

## 2. Prepare the two database identities

Use the existing development Supabase project as the private staging database. Its existing staff, catalog, policies and storage remain in that environment.

Reserve a separate clean Supabase project for eventual production. Copy its project reference from its dashboard. The current environment guard requires `PRODUCTION_SUPABASE_PROJECT_REF` on every hosted connected deployment and rejects staging if it equals the staging reference. Do not invent a reference or use the same project for both. Staging only needs the future production reference, not that project's keys. Do not run development seed/cleanup/bootstrap scripts against production.

Copy the staging URL, publishable key and server secret from that staging project's API settings into the host in step 3. Keep the existing Brevo SMTP configuration in staging Supabase Auth. Real email delivery is tested after deployment.

## 3. Create a separate staging hosting project

Vercel is one suitable Next.js host. Use an account/plan suitable for a business: its [Hobby plan is for personal, non-commercial use](https://vercel.com/pricing). No paid subscription is created by this guide.

In Vercel, import the private repository as a project such as `f2labs-staging`. Use the repository root, Next.js preset, Node **26.x**, install command `npm ci`, and build command `npm run build`; leave the framework's output settings at their defaults. This app requires a server runtime, so do not choose static export. Vercel supports [Node 26.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions).

Before deploying connected data, enable **Settings → Deployment Protection → All Deployments → Vercel Authentication**. Verify it covers the assigned project domain as well as deployment URLs. Standard Protection excludes production domains; the staging project's default domain must also be protected. See [deployment protection](https://vercel.com/docs/deployment-protection).

Choose a stable HTTPS origin, such as the project's assigned `.vercel.app` domain, or `staging.thef2labs.in` after configuring that subdomain's DNS. Do not point the customer `www` domain at staging.

Fill in [staging.env.example](staging.env.example) in the hosting dashboard's environment variable editor. Replace every placeholder. Set `APP_ORIGIN` to the actual stable origin, without a path. Add these values to each hosting environment you intend to deploy from. A separate staging project's Vercel environment may be labelled **Production**; its application variable must still be `APP_ENV=staging`.

Keep `PURCHASES_ENABLED=false` and `PAYMENT_MODE=test`. Current validation requires the test keys and webhook secret even with purchases disabled. Use the existing Test Mode credentials, never live credentials. Generate a separate random `CRON_SECRET` and store it as a host secret. Leave `COMMERCE_LAUNCH_APPROVAL` unset.

Only the `NEXT_PUBLIC_` values in the template are intended for the browser. Do not bulk-import `.env.local`: database URLs, management tokens and bootstrap settings belong to operator tooling, not this hosted app. SMTP keys belong in Supabase Auth, not Vercel.

Configure values **before the build**: public variables and the storefront data mode are compiled into the application. [Environment changes require a new deployment](https://vercel.com/docs/environment-variables). If the assigned origin differs from the initial choice, update it and rebuild before inviting testers.

## 4. Configure hosted authentication

In the staging Supabase project, open **Authentication → URL Configuration**. Set the Site URL to the stable staging origin and allow the required confirmation/recovery redirects under that origin. Retain explicit localhost redirects for local development; avoid allowing arbitrary external domains.

Deploy and test using the stable staging URL throughout. Invite reviewers through deployment protection. That host access is separate from application access: customers still cannot access admin records, and active staff still require their authenticator check. Keep authenticator and password entry on the website.

## 5. Verify the hosted copy

- In an unapproved/incognito browser, both the staging domain and generated deployment URLs should stop at host protection.
- Once admitted, verify collections, product galleries/colors, search, mobile menu and cart at mobile and desktop widths.
- Verify signup, email delivery, code verification, password sign-in, password recovery, logout, session retention and staff MFA.
- Confirm a customer cannot read admin pages or call protected admin APIs. Confirm staff see only their permitted functions.
- Submit a test custom-print inquiry with STL/OBJ, inspect its preview and admin estimate, and verify private uploads are not publicly readable. Use test customer data only while draft privacy/terms remain unfinished.
- Verify product image uploads and staff management with approved test accounts.
- Confirm purchases remain unavailable. Do not use real payment details.
- `/api/health` checks process liveness after host protection. `/api/ready` currently returns `503 not_ready`: the connected readiness evidence adapter is still unfinished. Do not remove that gate or treat liveness as commerce readiness.

Record the commit, deployment URL, build result and hosted test results. If checks fail, keep protection on, fix and redeploy. The local connected tests have not verified this host.

## 6. Complete the remaining commerce work before customer launch

The current Razorpay adapter, refunds and reconciliation explicitly support **Test Mode only**. Switching to live keys is insufficient. Implement and verify live support, finish the connected readiness probes, and rehearse stock/payment/refund recovery before enabling commerce.

Hosting does not automatically move the local worker into the cloud. Before hosted checkout tests, configure signed Razorpay test webhooks and authenticated scheduling for `/api/jobs/payments`; also arrange `/api/jobs/custom-print-models` cleanup when storing hosted uploads. Jobs authenticate with `Authorization: Bearer <CRON_SECRET>`. Verify the required frequency, retries, logs and alerts. Vercel's [legacy cron jobs on Hobby run at most daily](https://vercel.com/changelog/cron-jobs-now-support-100-per-project-on-every-plan); newer Schedules have separate limits. Select and verify a scheduler that meets the application's timings.

Deployment protection can block external callbacks and jobs. Review a narrowly scoped callback/job access design before using them; keep provider signature checks and job authentication. Do not disable all staging protection to make a webhook work.

Finalize actual prices/stock, shipping fees, delivery areas and tax settings. Replace the draft privacy/terms/shipping content with accurate approved information. Prepare clean production data/migrations, production SMTP/domain authentication, backups with a restore rehearsal, monitoring and rollback. See [release-foundation.md](release-foundation.md) and [launch-inputs.md](launch-inputs.md).

Only then deploy the reviewed release to the production project with purchasing disabled, verify the production configuration, obtain Owner launch approval, and perform an explicitly authorized small live purchase/refund before opening purchases to customers.
