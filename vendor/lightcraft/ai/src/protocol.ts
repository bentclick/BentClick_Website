/**
 * Messages between the editor (patch 0004, `masks.rs`) and the AI mask worker, both in /lightcraft/<version>.
 * Texts are in English: the editor translates them (patch 0004, `pt-br.json`).
 */

/** A click on the photo, normalized to it: `[x, y, 1]` selects, `[x, y, 0]` leaves out. */
export type Click = [x: number, y: number, label: 0 | 1];

/** The photo (or the part of it a detail pass zooms into) as the model sees it: 8-bit RGB. */
export type Photo = { key: string; width: number; height: number; rgb: Uint8Array };

export type Task = { kind: "prepare" } | { kind: "clicks"; clicks: Click[] } | { kind: "text"; text: string };

export type MaskRequest = { id: number; photo: Photo; task: Task };

/** `side × side` logits over the photo stretched to a square, or null when nothing matched. */
export type Mask = { side: number; logits: Float32Array };

export type MaskResponse =
  | { id: number; type: "progress"; text: string; percent?: number }
  | { id: number; type: "done"; mask: Mask | null }
  | { id: number; type: "failed"; error: string };
