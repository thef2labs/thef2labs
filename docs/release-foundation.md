# Release foundation

A local Git repository has been initialized. No remote has been selected, no code has been published, and no production environment has been provisioned. Review the working files and establish the initial commit before using a clone as a release baseline. `.env.local`, build output, dependencies, test artifacts and `tmp/` are ignored; `.env.example` is intentional documentation.

## Local verification

Use the runtime in `.node-version` and install with `npm ci` from the committed lockfile. Run lint, type checking, unit/API tests, browser tests and production build. `typecheck` generates current Next.js route types before invoking TypeScript, so moving routes or checking a clean tree does not depend on stale `.next` files. Browser tests use installed Chrome and two workers to keep local resource usage bounded.

`.github/workflows/verify.yml` prepares the same checks on pull requests and pushes to main, plus `npm audit --audit-level=high`. Its token has read-only repository permissions; checkout credentials are not persisted. It contains no service secrets or deployment job. Action usage follows the official [checkout](https://github.com/actions/checkout) and [setup-node](https://github.com/actions/setup-node) instructions. Review and pin action revisions as part of the repository's release security policy before promotion.

This workflow has not run on a remote CI service. A passing local build is not evidence of a clean-checkout install, remote workflow execution or production readiness. Dependency audit results and any unresolved findings must be recorded before the foundation gate closes. Enable reviewed dependency/secret scanning and branch/environment protection in the approved repository; a prepared workflow alone does not configure these controls.

## Promotion procedure

1. The repository Owner selects and approves the remote, visibility, access group and branch protections. Inspect files and run secret/dependency checks before the first push; do not infer a destination from an account name.
2. Record the initial commit and verify `npm ci` plus the full checks in a fresh clone. Resolve failures before trusting the baseline.
3. Create separately scoped staging and production hosting/Supabase projects only under authorized accounts/plans. Record project references, HTTPS origins, redirect allowlists, scoped secret names and reviewer access. Validate the actual hosting target before provisioning or promotion.
4. Implement authenticated protected-marker/schema probes and rehearse forward migrations in staging. Test staff/customer row policies, real Auth delivery, stock races and provider events; do not copy fixture state to staging or production.
5. Record the source revision, lockfile, migration/config revisions, immutable build and review evidence. Promote the same reviewed release to production with purchases disabled only after the specified gates and authorization.
6. Perform a live smoke purchase/refund only after explicit per-transaction approval. Enable purchasing only after recorded Owner launch approval and healthy recovery/reconciliation controls.

Production rollback, migration compatibility, signed webhook access during reviewer protection, alert routing, backups/restoration and purchase-disable drills remain required work in the production task list. No operation in this local preview constitutes deployment authorization.
