import * as ort from "onnxruntime-web/webgpu";
import { type ModelFile, modelBytes, sizeOf } from "./models";

ort.env.wasm.wasmPaths = new URL("./", import.meta.url).href; // never the package's default CDN
ort.env.wasm.numThreads = 1; // threads need cross-origin isolation, which the dashboard doesn't have
ort.env.logLevel = "error";

/** A model: its graph and, for large ones, the weights the graph refers to by `path`. */
export type Model = { graph: ModelFile; weights?: { file: ModelFile; path: string } };

export type OnProgress = (text: string, percent?: number) => void;

let gpu: Promise<boolean> | null = null;

/** The models are half precision: the GPU must support it, else they run (slowly) on the processor. */
function gpuReady(): Promise<boolean> {
  gpu ??= (async () => {
    const adapter = await (navigator as WorkerNavigator & { gpu?: { requestAdapter(o: object): Promise<{ features: Set<string> } | null> } }).gpu?.requestAdapter({ powerPreference: "high-performance" });
    return adapter?.features.has("shader-f16") ?? false;
  })().catch(() => false);
  return gpu;
}

const loaded = new Map<ModelFile, Promise<ort.InferenceSession>>();

let starting: Promise<unknown> = Promise.resolve();

/** The runtime refuses to start two models at once. */
function inTurn<T>(start: () => Promise<T>): Promise<T> {
  const next = starting.then(start, start);
  starting = next.catch(() => undefined);
  return next;
}

async function load({ graph, weights }: Model, onProgress: OnProgress): Promise<ort.InferenceSession> {
  const total = sizeOf(graph) + (weights ? sizeOf(weights.file) : 0);
  const report = (before: number) => (done: number) => onProgress("Downloading the AI masks (only the first time)…", Math.floor(((before + done) / total) * 100));
  const graphBytes = await modelBytes(graph, report(0));
  const externalData = weights ? [{ path: weights.path, data: new Uint8Array(await modelBytes(weights.file, report(sizeOf(graph)))) }] : undefined;
  const executionProviders = (await gpuReady()) ? ["webgpu"] : ["wasm"];
  return inTurn(() => {
    onProgress("Starting the AI masks…");
    return ort.InferenceSession.create(new Uint8Array(graphBytes), { executionProviders, graphOptimizationLevel: "all", ...(externalData ? { externalData } : {}) });
  });
}

/** The model's session, loaded once; a failed load is tried again on the next request. */
export function session(model: Model, onProgress: OnProgress): Promise<ort.InferenceSession> {
  let pending = loaded.get(model.graph);
  if (!pending) {
    pending = load(model, onProgress);
    loaded.set(model.graph, pending);
    pending.catch(() => loaded.delete(model.graph));
  }
  return pending;
}

export { ort };
