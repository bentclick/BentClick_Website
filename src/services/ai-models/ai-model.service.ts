import "server-only";
import { Readable } from "node:stream";
import type { ReadableStream } from "node:stream/web";
import { pipeline } from "node:stream/promises";
import { checkedStream } from "@/lib/ai-models/checked-stream";
import { type AiModel, findAiModel } from "@/lib/ai-models/manifest";
import { r2Keys } from "@/lib/r2/keys";
import { objectSize, uploadStream } from "@/lib/r2/objects";
import { signDownloadUrl } from "@/lib/r2/signed-urls";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { DomainError, NotFoundError } from "@/services/errors";

/** Shorter than the route's maxDuration, so a stalled source ends as an answer and not as a killed function. */
const FETCH_TIMEOUT_MS = 240_000;

/**
 * First use: from the pinned source straight into the private bucket, checked on the way. Two people starting at once
 * both write the same checked bytes, and an upload only becomes visible when it is complete.
 */
async function store(model: AiModel, key: string): Promise<void> {
  const res = await fetch(model.source, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), cache: "no-store" });
  if (!res.ok || !res.body) throw new Error(`Source answered ${res.status}`);
  const checked = checkedStream(model);
  await Promise.all([pipeline(Readable.fromWeb(res.body as ReadableStream), checked), uploadStream(key, checked, "application/octet-stream")]);
}

/** A short-lived link to one model file of the editor's AI masks. */
export async function getAiModelUrl(userId: string, name: string): Promise<string> {
  const model = findAiModel(name);
  if (!model) throw new NotFoundError("AiModel");
  await enforceRateLimit(`ai-model:${userId}`, 60, 600);
  const key = r2Keys.aiModel(model.sha256);
  if ((await objectSize(key)) !== model.size) {
    try {
      await store(model, key);
    } catch (error) {
      console.error(`[ai-models] storing ${model.name} failed`, error);
      throw new DomainError("STORAGE_UNAVAILABLE", "Não foi possível preparar a IA das máscaras. Tente de novo em um minuto.");
    }
  }
  return signDownloadUrl(key, model.name);
}
