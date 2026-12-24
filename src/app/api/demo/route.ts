import { readEnvironment } from "@/lib/environment";
export async function POST(request: Request) {
  if (readEnvironment().mode !== "fixture") return Response.json({ error: "Connected submissions are unavailable until development services are configured." }, { status: 503 });
  let data;
  try { data = await request.json(); } catch { return Response.json({ error: "Invalid request." }, { status: 400 }); }
  if (!data || typeof data !== "object" || typeof data.email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || data.email.length > 254) return Response.json({ error: "Enter a valid email address." }, { status: 400 });
  if (data.type === "newsletter") {
    if (data.consent !== true) return Response.json({ error: "Please choose whether to receive updates." }, { status: 400 });
    return Response.json({ message: "Demo complete. No subscription was created or email sent." });
  }
  if (!["contact", "bulk"].includes(data.type)) return Response.json({ error: "Unknown demonstration form." }, { status: 400 });
  if (data.type === "contact" && (typeof data.subject !== "string" || !data.subject.trim() || data.subject.length > 200)) return Response.json({ error: "Include a subject of 200 characters or fewer." }, { status: 400 });
  if (data.neededBy) {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
    if (typeof data.neededBy !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(data.neededBy) || Number.isNaN(Date.parse(data.neededBy)) || new Date(data.neededBy).toISOString().slice(0, 10) !== data.neededBy || data.neededBy < today) return Response.json({ error: "Choose a valid requested date that is not in the past." }, { status: 400 });
  }
  if (typeof data.name !== "string" || !data.name.trim() || typeof data.message !== "string" || !data.message.trim() || data.message.length > 5000 || data.name.length > 100 || data.website) return Response.json({ error: "Please check your name and brief, then retry." }, { status: 400 });
  if (data.type === "bulk" && (!Number.isInteger(Number(data.quantity)) || Number(data.quantity) < 1 || !data.company || !data.useCase)) return Response.json({ error: "Include your company, use case, and a positive whole-number quantity." }, { status: 400 });
  return Response.json({ message: "Demo complete. Your inquiry was not sent or stored. This form previews the F2 Labs inquiry experience." });
}
