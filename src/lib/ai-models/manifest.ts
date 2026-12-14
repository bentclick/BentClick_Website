/**
 * The files behind the AI masks of the RAW editor: one list for this site (which fetches and keeps them) and for the
 * editor's worker (which checks them again before use). Sources are pinned to a commit on Hugging Face.
 */
import manifest from "../../../vendor/lightcraft/ai/models.json";

export type AiModel = { name: string; source: string; size: number; sha256: string };

/** Only what the list names exists: the name in the address is never used to build a key or a URL. */
export function findAiModel(name: string): AiModel | null {
  if (!Object.hasOwn(manifest.files, name)) return null;
  return { name, ...manifest.files[name as keyof typeof manifest.files] };
}
