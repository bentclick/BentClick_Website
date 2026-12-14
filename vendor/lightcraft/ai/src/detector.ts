/** Finds what a phrase names, as boxes (Grounding DINO). */
import { type Box, type Find, keepBest } from "./finds";
import { toModelInput } from "./image";
import type { Photo } from "./protocol";
import { type Model, type OnProgress, ort, session } from "./sessions";
import { tokenize } from "./tokenizer";

const MODEL: Model = { graph: "detector.onnx" };
const SIDE = 800;
/** Least confidence of a find. */
const MIN_SCORE = 0.3;

let vocabulary: Promise<Map<string, number>> | null = null;
function vocab(): Promise<Map<string, number>> {
  if (!vocabulary) {
    vocabulary = fetch(new URL("./detector-vocab.txt", import.meta.url)).then(async (res) => {
      if (!res.ok) throw new Error("The AI masks could not be downloaded; check the connection");
      return new Map((await res.text()).split(/\r?\n/).map((word, id) => [word, id]));
    });
    vocabulary.catch(() => (vocabulary = null));
  }
  return vocabulary;
}

/** What `phrase` (English; several things separated by " . ") names in the photo, surest first. */
export async function find(photo: Photo, phrase: string, onProgress: OnProgress): Promise<Find[]> {
  const [model, words] = await Promise.all([session(MODEL, onProgress), vocab()]);
  const ids = tokenize(`${phrase}.`, words);
  const int64 = (values: number[]) => new ort.Tensor("int64", BigInt64Array.from(values, BigInt), [1, values.length]);
  const out = await model.run({
    pixel_values: new ort.Tensor("float32", toModelInput(photo, SIDE), [1, 3, SIDE, SIDE]),
    pixel_mask: new ort.Tensor("int64", new BigInt64Array(SIDE * SIDE).fill(1n), [1, SIDE, SIDE]),
    input_ids: int64(ids),
    token_type_ids: int64(ids.map(() => 0)),
    attention_mask: int64(ids.map(() => 1)),
  });
  const [, count, width] = out.logits!.dims as [number, number, number];
  const logits = out.logits!.data as Float32Array;
  const boxes = out.pred_boxes!.data as Float32Array;
  const finds: Find[] = [];
  for (let i = 0; i < count; i++) {
    let top = -Infinity;
    for (let t = 0; t < width; t++) top = Math.max(top, logits[i * width + t]!);
    const score = 1 / (1 + Math.exp(-top));
    if (score < MIN_SCORE) continue;
    const [cx, cy, w, h] = boxes.slice(i * 4, i * 4 + 4) as unknown as Box;
    const inside = (v: number) => Math.min(1, Math.max(0, v));
    finds.push({ score, box: [inside(cx - w / 2), inside(cy - h / 2), inside(cx + w / 2), inside(cy + h / 2)] });
  }
  return keepBest(finds);
}
