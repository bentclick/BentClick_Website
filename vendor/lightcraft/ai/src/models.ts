/**
 * Model files: where they come from, checked and kept.
 *
 * The site hands out short-lived links to its private bucket (`/api/ai-models`). Each file is checked against the
 * SHA-256 built into this worker before it is used, so a swapped file never runs, and kept in this browser's cache.
 */
import manifest from "../models.json";

export type ModelFile = keyof typeof manifest.files;

const CACHE = "bentclick-mask-ai";
const LINKS = "/api/ai-models";

const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");

async function openCache(): Promise<Cache | null> {
  return caches.open(CACHE).catch(() => null); // private windows may refuse: then every session downloads
}

const cacheKey = (sha256: string) => `${location.origin}/__mask-ai/${sha256}`;

async function link(file: ModelFile): Promise<string> {
  const res = await fetch(`${LINKS}/${file}`, { method: "POST" });
  if (res.status === 401) throw new Error("Your session has ended: sign in again");
  if (!res.ok) throw new Error("The AI masks could not be prepared; try again in a minute");
  return ((await res.json()) as { url: string }).url;
}

async function download(url: string, size: number, onBytes: (done: number) => void): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error("The AI masks could not be downloaded; check the connection");
  const bytes = new Uint8Array(size);
  let done = 0;
  for (const reader = res.body.getReader(); ; ) {
    const chunk = await reader.read();
    if (chunk.done) break;
    if (done + chunk.value.length > size) throw new Error("The downloaded AI masks are damaged; try again");
    bytes.set(chunk.value, done);
    onBytes((done += chunk.value.length));
  }
  return bytes.buffer;
}

/** The file's bytes, from this browser's cache or the site. `onBytes` reports what was downloaded so far. */
export async function modelBytes(file: ModelFile, onBytes: (done: number) => void): Promise<ArrayBuffer> {
  const { sha256, size } = manifest.files[file];
  const cache = await openCache();
  const kept = await cache?.match(cacheKey(sha256));
  if (kept) return kept.arrayBuffer(); // checked before it was kept

  onBytes(0); // the first link of all can take a minute: the site is fetching the file itself
  const bytes = await download(await link(file), size, onBytes);
  if (hex(await crypto.subtle.digest("SHA-256", bytes)) !== sha256) throw new Error("The downloaded AI masks are damaged; try again");
  await cache?.put(cacheKey(sha256), new Response(bytes)).catch(() => undefined); // a full disk only costs the next download
  return bytes;
}

/** Files of older versions leave the cache. */
export async function dropOldModels(): Promise<void> {
  const cache = await openCache();
  const current = new Set(Object.values(manifest.files).map((f) => cacheKey(f.sha256)));
  for (const request of (await cache?.keys()) ?? []) if (!current.has(request.url)) await cache?.delete(request);
}

export const sizeOf = (file: ModelFile) => manifest.files[file].size;
