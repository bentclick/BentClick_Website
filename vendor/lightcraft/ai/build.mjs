// Bundles the AI mask worker and puts it, with the files it loads, beside the editor.
// Usage: npm ci && node build.mjs <editor folder>
import { copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const here = dirname(fileURLToPath(import.meta.url));
const out = process.argv[2];
if (!out) throw new Error("usage: build.mjs <editor folder>");
const ort = join(here, "node_modules/onnxruntime-web/dist");

await build({
  entryPoints: [join(here, "src/worker.ts")],
  outfile: join(out, "mask-worker.js"),
  bundle: true,
  format: "esm",
  minify: true,
  target: "chrome120",
  // the plain build: the package's default entry inlines a second copy of the runtime
  alias: { "onnxruntime-web/webgpu": join(ort, "ort.webgpu.min.mjs") },
});
for (const file of ["ort-wasm-simd-threaded.asyncify.mjs", "ort-wasm-simd-threaded.asyncify.wasm"]) copyFileSync(join(ort, file), join(out, file));
copyFileSync(join(here, "detector-vocab.txt"), join(out, "detector-vocab.txt"));
copyFileSync(join(here, "NOTICE-AI"), join(out, "NOTICE-AI"));
