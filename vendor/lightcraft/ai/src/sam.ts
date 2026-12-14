/** Object selection (SAM 2.1): the photo is encoded once, then each click or box takes a few milliseconds. */
import type { Box } from "./finds";
import { toModelInput } from "./image";
import type { Click, Mask, Photo } from "./protocol";
import { type Model, type OnProgress, ort, session } from "./sessions";

const ENCODER: Model = { graph: "sam-encoder.onnx", weights: { file: "sam-encoder.bin", path: "vision_encoder_fp16.onnx_data" } };
const DECODER: Model = { graph: "sam-decoder.onnx", weights: { file: "sam-decoder.bin", path: "prompt_encoder_mask_decoder_fp16.onnx_data" } };
const INPUT = 1024;
export const SAM_SIDE = 256;

type Embeddings = Record<string, ort.Tensor>;

/** Photos encoded, the last used last: the photo, and the close-up of it a detail pass works on. */
const encoded = new Map<string, Embeddings>();
const KEPT = 2;

export async function encode(photo: Photo, onProgress: OnProgress): Promise<Embeddings> {
  const known = encoded.get(photo.key);
  if (known) {
    encoded.delete(photo.key);
    encoded.set(photo.key, known);
    return known;
  }
  const [encoder] = await Promise.all([session(ENCODER, onProgress), session(DECODER, () => undefined)]);
  const embeddings = (await encoder.run({ pixel_values: new ort.Tensor("float32", toModelInput(photo, INPUT), [1, 3, INPUT, INPUT]) })) as Embeddings;
  if (encoded.size >= KEPT) encoded.delete(encoded.keys().next().value!);
  encoded.set(photo.key, embeddings);
  return embeddings;
}

/** The decoder proposes three masks (part, object, whole): the one it trusts most. */
function best(scores: Float32Array, masks: Float32Array): Mask {
  const pick = scores.indexOf(Math.max(...scores));
  const size = SAM_SIDE * SAM_SIDE;
  return { side: SAM_SIDE, logits: masks.slice(pick * size, (pick + 1) * size) };
}

async function decode(embeddings: Embeddings, clicks: Click[], boxes: Box[], onProgress: OnProgress): Promise<Mask> {
  const decoder = await session(DECODER, onProgress);
  const out = await decoder.run({
    ...embeddings,
    input_points: new ort.Tensor("float32", clicks.flatMap(([x, y]) => [x * INPUT, y * INPUT]), [1, 1, clicks.length, 2]),
    input_labels: new ort.Tensor("int64", BigInt64Array.from(clicks, (c) => BigInt(c[2])), [1, 1, clicks.length]),
    input_boxes: new ort.Tensor("float32", boxes.flat().map((v) => v * INPUT), [1, boxes.length, 4]),
  });
  return best(out.iou_scores!.data as Float32Array, out.pred_masks!.data as Float32Array);
}

export async function selectClicks(photo: Photo, clicks: Click[], onProgress: OnProgress): Promise<Mask> {
  return decode(await encode(photo, onProgress), clicks, [], onProgress);
}

export async function selectBox(photo: Photo, box: Box, onProgress: OnProgress): Promise<Mask> {
  return decode(await encode(photo, onProgress), [], [box], onProgress);
}
