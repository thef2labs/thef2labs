import { expect, it } from "vitest";
import { MAX_MODEL_BYTES, modelMetadata, parsePrintModel } from "./print-model";
const bytes = (text: string) => new TextEncoder().encode(text);
const obj = "v 0 0 0\nv 20 0 0\nv 0 20 0\nf 1 2 3";
it("reads positive and negative OBJ indices without fetching material references", () => {
  const mesh = parsePrintModel(bytes(obj + "\nmtllib https://untrusted.invalid/material\nf -3 -2 -1"), "obj");
  expect(mesh.triangles).toBe(2); expect(mesh.dimensions).toEqual([20, 20, 0]);
});
it("reads ASCII and binary STL geometry", () => {
  const ascii = "solid test\nfacet normal 0 0 1\nouter loop\nvertex 0 0 0\nvertex 20 0 0\nvertex 0 20 0\nendloop\nendfacet\nendsolid test";
  expect(parsePrintModel(bytes(ascii), "stl").triangles).toBe(1);
  const buffer = new Uint8Array(134), view = new DataView(buffer.buffer); view.setUint32(80, 1, true); view.setFloat32(108, 20, true); view.setFloat32(124, 20, true);
  expect(parsePrintModel(buffer, "stl").dimensions).toEqual([20, 20, 0]);
});
it.each(["<html>not a mesh</html>", "v NaN 1 2\nf 1 2 3", "v 0 0 0\nf 1 2 999999999999999999", "v 1e999 1 2", "v 0 0 0\nf 0 1 2"])("rejects invalid geometry: %s", value => {
  expect(() => parsePrintModel(bytes(value), "obj")).toThrow();
});
it("rejects unsafe metadata and oversized or wrong-format uploads", () => {
  const valid = { name: "part.stl", format: "stl", bytes: 134, sha256: "a".repeat(64), units: "mm" };
  expect(modelMetadata(valid)).toEqual(valid);
  for (const change of [{ name: "../part.stl" }, { name: "part.html" }, { bytes: MAX_MODEL_BYTES + 1 }, { sha256: "bad" }, { units: "m" }, { format: "obj" }]) expect(() => modelMetadata({ ...valid, ...change })).toThrow();
});
