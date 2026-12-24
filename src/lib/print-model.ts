export const MAX_MODEL_BYTES = 20 * 1024 * 1024;
export const MAX_MODEL_TRIANGLES = 150000;
export type ModelFormat = "stl" | "obj";
export type ModelUnits = "mm" | "cm" | "in";
export type PrintMesh = { positions: Float32Array; triangles: number; dimensions: [number, number, number] };
export type ModelMetadata = { name: string; format: ModelFormat; bytes: number; sha256: string; units: ModelUnits };

export function modelFormat(name: string): ModelFormat {
  const extension = name.toLowerCase().split(".").pop();
  if (extension !== "stl" && extension !== "obj") throw Error("Choose an STL or OBJ model.");
  return extension;
}
export function modelMetadata(value: unknown): ModelMetadata {
  if (!value || typeof value !== "object") throw Error("Choose a model file again.");
  const data = value as Record<string, unknown>;
  if (typeof data.name !== "string" || !data.name.trim() || data.name.length > 180 || /[\\/\x00-\x1f\x7f]/.test(data.name)) throw Error("Use a model filename without folders or special control characters.");
  const format = modelFormat(data.name);
  if (data.format !== format || !Number.isSafeInteger(data.bytes) || Number(data.bytes) < 1 || Number(data.bytes) > MAX_MODEL_BYTES) throw Error("Choose an STL or OBJ file up to 20 MB.");
  if (typeof data.sha256 !== "string" || !/^[a-f0-9]{64}$/.test(data.sha256) || !["mm", "cm", "in"].includes(String(data.units))) throw Error("Choose the model file and its units again.");
  return { name: data.name, format, bytes: Number(data.bytes), sha256: data.sha256, units: data.units as ModelUnits };
}

const numeric = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i;
function coordinate(text: string) {
  const value = Number(text);
  if (!numeric.test(text) || !Number.isFinite(value) || Math.abs(value) > 1000000) throw Error("The model contains invalid or excessively large coordinates.");
  return value;
}
export function parsePrintModel(bytes: Uint8Array, format: ModelFormat): PrintMesh {
  if (!bytes.length || bytes.length > MAX_MODEL_BYTES) throw Error("Choose a model up to 20 MB.");
  const points: number[] = [];
  function triangle(a: number[], b: number[], c: number[]) {
    if (points.length / 9 >= MAX_MODEL_TRIANGLES) throw Error("This model is too detailed for the preview. Export a mesh with 150,000 triangles or fewer.");
    points.push(...a, ...b, ...c);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const binaryCount = bytes.length >= 84 ? view.getUint32(80, true) : 0;
  if (format === "stl" && bytes.length >= 84 && 84 + binaryCount * 50 === bytes.length) {
    if (binaryCount > MAX_MODEL_TRIANGLES) throw Error("Export a model with 150,000 triangles or fewer.");
    for (let face = 0; face < binaryCount; face++) {
      const vertices: number[][] = [];
      for (let vertex = 0; vertex < 3; vertex++) {
        const xyz: number[] = [];
        for (let axis = 0; axis < 3; axis++) {
          const value = view.getFloat32(84 + face * 50 + 12 + vertex * 12 + axis * 4, true);
          if (!Number.isFinite(value) || Math.abs(value) > 1000000) throw Error("The model contains invalid coordinates.");
          xyz.push(value);
        }
        vertices.push(xyz);
      }
      triangle(...vertices as [number[], number[], number[]]);
    }
  } else {
    let text: string;
    try { text = new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
    catch { throw Error("This model could not be read. Export it again as STL or OBJ."); }
    const lines = text.split(/\r?\n/);
    if (lines.length > 700000) throw Error("This model has too many lines. Export a simpler mesh.");
    const vertices: number[][] = [];
    let state = 0, face: number[][] = [], solid = false, ended = false;
    for (const source of lines) {
      if (source.length > 2048) throw Error("This model contains an unsupported long record.");
      const line = (format === "obj" ? source.split("#", 1)[0] : source).trim();
      if (!line) continue;
      const [keyword, ...args] = line.split(/\s+/);
      if (format === "obj") {
        if (keyword === "v") {
          if (args.length < 3 || args.length > 7 || vertices.length >= MAX_MODEL_TRIANGLES * 3) throw Error("The OBJ vertex data is too large or invalid.");
          vertices.push(args.slice(0, 3).map(coordinate));
        } else if (keyword === "f") {
          if (args.length < 3 || args.length > 64) throw Error("The OBJ contains an unsupported polygon. Export triangulated geometry.");
          const polygon = args.map(part => {
            if (!/^-?\d+(?:\/-?\d*)?(?:\/-?\d+)?$/.test(part)) throw Error("The OBJ contains an invalid face.");
            const raw = Number(part.split("/")[0]), index = raw < 0 ? vertices.length + raw : raw - 1;
            if (!Number.isSafeInteger(index) || !vertices[index] || raw === 0) throw Error("The OBJ refers to a missing vertex.");
            return vertices[index];
          });
          for (let i = 1; i < polygon.length - 1; i++) triangle(polygon[0], polygon[i], polygon[i + 1]);
        } else if (!["vt", "vn", "o", "g", "s", "usemtl", "mtllib"].includes(keyword)) throw Error("The OBJ contains unsupported records. Export a mesh-only OBJ.");
      } else {
        const key = keyword.toLowerCase();
        if (key === "solid" && state === 0) { solid = true; ended = false; }
        else if (key === "facet" && state === 0 && solid && args[0]?.toLowerCase() === "normal" && args.length === 4) { args.slice(1).forEach(coordinate); state = 1; face = []; }
        else if (key === "outer" && state === 1 && args.join(" ").toLowerCase() === "loop") state = 2;
        else if (key === "vertex" && state === 2 && args.length === 3 && face.length < 3) face.push(args.map(coordinate));
        else if (key === "endloop" && state === 2 && face.length === 3 && args.length === 0) state = 3;
        else if (key === "endfacet" && state === 3 && args.length === 0) { triangle(...face as [number[], number[], number[]]); state = 0; }
        else if (key === "endsolid" && state === 0 && solid) { ended = true; solid = false; }
        else throw Error("The STL geometry is incomplete or invalid. Export the model again.");
      }
    }
    if (format === "stl" && (state !== 0 || !ended)) throw Error("The STL file is incomplete.");
  }
  if (!points.length) throw Error("The file does not contain any triangular model geometry.");
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < points.length; i++) { const axis = i % 3; min[axis] = Math.min(min[axis], points[i]); max[axis] = Math.max(max[axis], points[i]); }
  const dimensions = max.map((value, axis) => value - min[axis]) as [number, number, number];
  if (!dimensions.some(value => value > 0)) throw Error("The model has no measurable geometry.");
  return { positions: new Float32Array(points), triangles: points.length / 9, dimensions };
}

export function modelSize(dimensions: number[], units: ModelUnits) {
  const factor = units === "in" ? 25.4 : units === "cm" ? 10 : 1;
  return dimensions.map(value => (value * factor).toLocaleString("en-IN", { maximumFractionDigits: 2 })).join(" × ") + " mm";
}
