import { expect, it } from "vitest";
import { readJsonObject, readRequestBytes } from "./request-json";

it("preserves exact webhook bytes including whitespace and multibyte text", async () => {
  const body = '{ "note": "₹", "a": 1 }\r\n';
  const bytes = await readRequestBytes(new Request("https://store.example", { method: "POST", body }), 100);
  expect(Buffer.from(bytes).equals(Buffer.from(body))).toBe(true);
});

it("bounds chunked requests before buffering the complete body", async () => {
  let cancelled = false;
  const body = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array(32)); }, cancel() { cancelled = true; } });
  const request = new Request("https://store.example/api/forms", { method: "POST", headers: { "Content-Type": "application/json" }, body, duplex: "half" } as RequestInit & { duplex: string });
  await expect(readJsonObject(request, 16)).rejects.toMatchObject({ status: 413 });
  expect(cancelled).toBe(true);
});
it.each(["null", "[]", "invalid"])("rejects invalid object payload %s", async body => {
  await expect(readJsonObject(new Request("https://store.example", { method: "POST", body, headers: { "Content-Type": "application/json" } }), 100)).rejects.toMatchObject({ status: 400 });
});
