import { parsePrintModel, type ModelFormat } from "../lib/print-model";

const scope = self as unknown as { onmessage: (event: MessageEvent<{ bytes: ArrayBuffer; format: ModelFormat }>) => void; postMessage: (message: unknown, transfer?: Transferable[]) => void };
scope.onmessage = event => {
  try {
    const mesh = parsePrintModel(new Uint8Array(event.data.bytes), event.data.format);
    scope.postMessage({ mesh }, [mesh.positions.buffer as ArrayBuffer]);
  } catch (error) { scope.postMessage({ error: error instanceof Error ? error.message : "This model could not be previewed." }); }
};
