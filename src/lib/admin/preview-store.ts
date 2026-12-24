import { randomUUID } from "node:crypto";
import { createAdminFixtures } from "./fixtures";
import { AdminService, MemoryAdminRepository } from "./service";
import { readEnvironment } from "../environment";

const ttl = 60 * 60 * 1000;
const cookieName = "f2labs_admin_preview";
type Session = { service: AdminService; touched: number };
const registry = globalThis as typeof globalThis & { f2AdminPreviews?: Map<string, Session> };
const sessions = registry.f2AdminPreviews ??= new Map<string, Session>();

export function previewSession(request: Request) {
  const now = Date.now();
  for (const [id, session] of sessions) if (now - session.touched > ttl) sessions.delete(id);
  const cookie = request.headers.get("cookie")?.split(";").map(s => s.trim()).find(s => s.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  let id = cookie && /^[a-f0-9-]{36}$/.test(cookie) && sessions.has(cookie) ? cookie : undefined;
  if (!id) {
    // This is bounded, disposable sample state, never customer persistence.
    if (sessions.size >= 100) sessions.delete(sessions.keys().next().value!);
    id = randomUUID();
    sessions.set(id, { service: new AdminService(new MemoryAdminRepository(createAdminFixtures())), touched: now });
  }
  const session = sessions.get(id)!;
  session.touched = now;
  const secure = readEnvironment().origin.startsWith("https:") ? "; Secure" : "";
  return { service: session.service, cookie: `${cookieName}=${id}; Path=/api/admin-preview; HttpOnly; SameSite=Strict; Max-Age=3600${secure}`, reset: () => sessions.delete(id) };
}
