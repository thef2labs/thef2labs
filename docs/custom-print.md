# Custom-print enquiries

Customers use `/contact?topic=custom-print`. A model is optional; the existing name, email, subject and brief can be submitted on their own. The model field accepts one STL or OBJ up to 20 MB and 150,000 triangles. Parsing runs in a bounded browser worker. The preview supports rotation, zoom and reset, with keyboard buttons and a static geometry fallback if WebGL is unavailable. STL/OBJ have no reliable embedded physical units here: customers choose mm, cm or inches, and staff confirm scale and printability before pricing. Materials, textures and external OBJ references are not loaded.

An uploaded model is not an automatic quote, payment request or production commitment. Estimates are reviewed manually, as requested.

## Staff workflow

Open `/admin/inquiries` and expand the custom-print enquiry. Active, MFA-verified staff can preview the model or download its original bytes. Owners and Managers can save an INR estimate, estimated lead time and notes. Support can read the saved estimate and review the file. The customer's email remains visible with the brief so the team can follow up themselves. Saving an estimate does not send email or automatically mark the enquiry as responded.

Estimate saves use optimistic versions and produce audit events. A stale save returns 409 and cannot overwrite another editor's work. Status updates remain separate.

## Storage and request boundaries

Files live in the private Supabase `custom-print-models` bucket; `custom_print_models` stores their metadata, dimensions, units and enquiry association. `custom_print_estimates` stores the staff estimate. Both tables have RLS and no customer-facing read policy. The new schema is migration `20261223200000_custom_print_models_and_estimates.sql`; previous applied migrations are unchanged.

The browser requests an upload slot only when submitting a complete custom-print brief. Preparation is same-origin, honeypot checked, rate limited and bound to a submission UUID and normalized-email digest. Immutable signed uploads go directly to Supabase, keeping model bytes out of the application form request. The server verifies the actual size, checksum and bounded triangle geometry before marking a file ready. A service-only transaction attaches that file to the matching enquiry. Wrong submission/email association, invalid geometry and expired staging uploads are rejected. Retries reuse the same staging record and immutable object; a lost final response does not duplicate the enquiry. Selecting a file again creates a fresh selection reference when an earlier upload was rejected.

Anonymous visitors and customers cannot list or download stored models or internal estimates. Staff model endpoints verify the current membership and MFA before issuing a 60-second signed read/download URL. The original file is preserved; the preview is not a slicer or a guarantee of watertight geometry. Uploaded source content is served as a download, never inserted as HTML or loaded as remote material code.

## Expired staging files

Unattached upload slots expire after 24 hours; attachment checks enforce that deadline. New accepted upload preparations opportunistically clean a batch of expired files. A protected `GET` or `POST /api/jobs/custom-print-models` also removes up to 20 expired, unattached objects and their metadata per call, using the existing `Authorization: Bearer <CRON_SECRET>` convention. Claiming expired rows precedes storage removal so they cannot become attached during cleanup. Attached enquiry files are preserved.

Configure this maintenance endpoint on the hosted scheduler before launch. Development inspection is `npm run models:cleanup`; deletion is explicit with `npm run models:cleanup -- --apply` (up to ten batches). The CLI is guarded to the approved development project. An idle development server performs physical cleanup when the endpoint/CLI is run or a subsequent upload triggers it; expiry alone is not a claim that an object has already been removed.

## Verification

`npm run test:custom-print` uses disposable staff/customer accounts and synthetic enquiries. It verifies no-file submission, STL/OBJ preview, units, private source download, retry idempotency, protected file/estimate reads, invalid-file and wrong-association rejection, estimate persistence/conflicts, direct database permission checks and expired-upload cleanup. It sends no email or payment. Files, staging records, enquiry receipts, estimates and temporary identities are removed afterward. Immutable audit events for synthetic estimate saves remain in the audit history. Screenshots/results are ignored under `tmp/custom-print-review`.
