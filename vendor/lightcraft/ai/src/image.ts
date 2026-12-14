import type { Photo } from "./protocol";

const MEAN = [0.485, 0.456, 0.406];
const STD = [0.229, 0.224, 0.225];

/** The photo stretched to `side × side`, normalized as every model here was trained (ImageNet, channels first). */
export function toModelInput(photo: Photo, side: number): Float32Array {
  const { width, height, rgb } = photo;
  const rgba = new ImageData(width, height);
  for (let i = 0, j = 0; i < rgb.length; i += 3, j += 4) {
    rgba.data[j] = rgb[i]!;
    rgba.data[j + 1] = rgb[i + 1]!;
    rgba.data[j + 2] = rgb[i + 2]!;
    rgba.data[j + 3] = 255;
  }
  const source = new OffscreenCanvas(width, height);
  source.getContext("2d")!.putImageData(rgba, 0, 0);
  const square = new OffscreenCanvas(side, side).getContext("2d", { willReadFrequently: true })!;
  square.imageSmoothingQuality = "high";
  square.drawImage(source, 0, 0, side, side);
  const pixels = square.getImageData(0, 0, side, side).data;

  const plane = side * side;
  const out = new Float32Array(3 * plane);
  for (let p = 0; p < plane; p++) for (let c = 0; c < 3; c++) out[c * plane + p] = (pixels[p * 4 + c]! / 255 - MEAN[c]!) / STD[c]!;
  return out;
}

/** The union of two selections: at each point, the surer one wins. */
export function union(a: Float32Array, b: Float32Array): Float32Array {
  return a.map((v, i) => Math.max(v, b[i]!));
}
