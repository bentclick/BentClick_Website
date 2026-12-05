import { extensionOf } from "@/lib/uploads/file-types";

/**
 * "Adicionar ao portfólio": a client photo is copied into a portfolio album. The copy is the portfolio's own file,
 * so it outlives the delivery (expired or deleted collection).
 *
 * Why (2026-12-05): the photographer wants a few photos of each job on the public site after the client's link ends.
 */

export type ImportablePhoto = {
  id: string;
  originalFilename: string;
  storageKey: string;
  mimeType: string;
  fileSize: bigint;
  editedKey: string | null;
  editedFilename: string | null;
  editedMimeType: string | null;
  editedFileSize: bigint | null;
};

export type ImportSource = { photoId: string; key: string; filename: string; mimeType: string; size: bigint; extension: string };

const EXTENSION_BY_MIME: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** The edited version is what the photographer delivers, so it is what goes on the site; the original otherwise. */
export function importSource(photo: ImportablePhoto): ImportSource {
  const edited = photo.editedKey !== null && photo.editedFileSize !== null;
  const filename = edited ? (photo.editedFilename ?? photo.originalFilename) : photo.originalFilename;
  const mimeType = edited ? (photo.editedMimeType ?? "image/jpeg") : photo.mimeType;
  const extension = extensionOf(filename) || EXTENSION_BY_MIME[mimeType] || "bin";
  return {
    photoId: photo.id,
    key: edited ? photo.editedKey! : photo.storageKey,
    filename,
    mimeType,
    size: edited ? photo.editedFileSize! : photo.fileSize,
    extension,
  };
}

/** Splits a request into what to copy and what the album already holds; requested order is kept. */
export function planImport(requested: string[], photos: ImportablePhoto[], alreadyIn: Iterable<string>) {
  const byId = new Map(photos.map((p) => [p.id, p]));
  const present = new Set(alreadyIn);
  const seen = new Set<string>();
  const copy: ImportSource[] = [];
  let skipped = 0;
  for (const id of requested) {
    if (seen.has(id)) continue;
    seen.add(id);
    const photo = byId.get(id);
    if (!photo) continue;
    if (present.has(id)) skipped++;
    else copy.push(importSource(photo));
  }
  return { copy, alreadyIn: skipped };
}
