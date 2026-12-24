# Public owner contact

Owner-supplied details, added 24 December 2026:

- Business/owner name: Shrinivas Enterprises
- Phone: +91 79759 83253 (`tel:+917975983253`)
- Instagram: [@thef2labs.in](https://www.instagram.com/thef2labs.in/)

These appear above the inquiry form on `/contact` (including custom-print inquiries), and in the shared footer on every storefront page. The phone link opens the device's dialer where supported. Instagram opens a new tab with `noopener noreferrer`. No WhatsApp account, opening hours, email address or postal address was inferred.

`src/lib/config.ts` is the single source for these values. `BusinessContact` renders the shared, responsive contact block. The existing inquiry form and backend are unchanged. Owner contact information is public by the Owner's instruction; server keys and account credentials are not part of this update.

Upload the folders in `f2labs-owner-contact-update.zip` at the repository root, preserving paths and replacing matching files, then deploy through the existing GitHub/Vercel workflow. No environment or database change is needed. The archive is incremental and can be applied after the announcements update.

Validation: ESLint and TypeScript passed. Isolated Chrome at 375 and 1440 pixels verified owner text, exact phone/Instagram destinations, new-tab protection, contact/footer placement and no horizontal overflow. No browser runtime errors. No external Instagram page, phone call, message or payment was initiated.
