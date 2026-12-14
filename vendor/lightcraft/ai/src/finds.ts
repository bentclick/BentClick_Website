/** Boxes found in a photo: geometry and choosing among them. */

/** Corners, normalized to the photo: left, top, right, bottom. */
export type Box = [number, number, number, number];
export type Find = { box: Box; score: number };

/** Two boxes sharing more than this are one thing found twice. */
const MAX_OVERLAP = 0.7;
/** Most things outlined per phrase (a crowd stays a few seconds). */
const MAX_FINDS = 24;

export const area = ([x0, y0, x1, y1]: Box) => Math.max(0, x1 - x0) * Math.max(0, y1 - y0);

export function overlap(a: Box, b: Box): number {
  const shared = area([Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]);
  return shared / (area(a) + area(b) - shared || 1);
}

/** The surest finds, without repeats. */
export function keepBest(finds: Find[]): Find[] {
  const kept: Find[] = [];
  for (const find of [...finds].sort((a, b) => b.score - a.score)) {
    if (kept.length === MAX_FINDS) break;
    if (kept.every((k) => overlap(k.box, find.box) <= MAX_OVERLAP)) kept.push(find);
  }
  return kept;
}
