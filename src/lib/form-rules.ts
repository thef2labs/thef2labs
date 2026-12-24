export type Submission = { kind: "newsletter"; email: string; consent: true } | { kind: "inquiry"; email: string; name: string; subject: string; inquiry_type: "contact" | "custom_print" | "bulk_order"; message: string; organization: string | null; phone: string | null; quantity: number | null; use_case: string | null; requested_date: string | null };
const scalar = (value: unknown, max: number) => typeof value === "string" && !value.includes("\0") && value.trim().length <= max ? value.trim() : null;
export function parseSubmission(value: unknown, today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date())): Submission {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid submission.");
  const body = value as Record<string, unknown>;
  if (body.website) throw new Error("The submission could not be accepted.");
  const email = scalar(body.email, 254)?.toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  if (body.type === "newsletter") {
    if (body.consent !== true) throw new Error("Select the consent checkbox to receive updates.");
    return { kind: "newsletter", email, consent: true };
  }
  if (body.type !== "contact" && body.type !== "bulk") throw new Error("Unknown form.");
  const name = scalar(body.name, 100), message = scalar(body.message, 5000);
  if (!name || !message) throw new Error("Include your name and a message of 5,000 characters or fewer.");
  const bulk = body.type === "bulk";
  const subject = bulk ? "Bulk order inquiry" : scalar(body.subject, 160);
  if (!subject) throw new Error("Include a subject of 160 characters or fewer.");
  const organization = scalar(body.company ?? "", 150), phone = scalar(body.phone ?? "", 30);
  if (organization === null || phone === null) throw new Error("Check your organization and phone details.");
  const useCase = bulk ? scalar(body.useCase, 120) : null;
  if (bulk && !(typeof body.quantity === "number" || typeof body.quantity === "string" && /^\d+$/.test(body.quantity.trim()))) throw new Error("Enter a positive whole-number quantity.");
  const quantity = bulk ? Number(body.quantity) : null;
  if (bulk && (!organization || !useCase || !Number.isSafeInteger(quantity) || quantity! < 1 || quantity! > 100000)) throw new Error("Include your organization, use case and a whole-number quantity from 1 to 100,000.");
  const requested = scalar(body.neededBy ?? "", 10);
  if (requested === null || (requested && (!/^\d{4}-\d{2}-\d{2}$/.test(requested) || Number.isNaN(Date.parse(requested)) || new Date(requested).toISOString().slice(0, 10) !== requested || requested < today))) throw new Error("Choose a valid requested date that is not in the past.");
  return { kind: "inquiry", email, name, message, subject, inquiry_type: bulk ? "bulk_order" : body.topic === "custom-print" ? "custom_print" : "contact", organization: organization || null, phone: phone || null, use_case: useCase, quantity, requested_date: requested || null };
}
