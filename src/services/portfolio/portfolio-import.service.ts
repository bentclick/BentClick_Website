import "server-only";
import { prisma } from "@/lib/db/prisma";
import { planImport } from "@/lib/portfolio/portfolio-import";
import { getR2 } from "@/lib/r2/client";
import { r2Keys } from "@/lib/r2/keys";
import { copyObject, deleteObjects } from "@/lib/r2/objects";
import { newId } from "@/lib/security/ids";
import { enforceRateLimit } from "@/lib/security/rate-limit";
import { sanitizeFilename } from "@/lib/uploads/file-types";
import type { PortfolioImportResult } from "@/lib/validation/portfolio";
import { DomainError, NotFoundError } from "@/services/errors";
import { getStorageUsage } from "@/services/storage/storage.service";
import {
  deleteImageRows,
  findAlbumSourceIds,
  findImportablePhotos,
  findOwnedAlbum,
  markImagesUploaded,
  nextImageOrder,
  reserveImportedImages,
} from "./portfolio.repository";

const COPY_CONCURRENCY = 4;

/**
 * Copies client photos into a portfolio album (docs §7, "Adicionar ao portfólio"). The rows come back UPLOADED: the
 * caller then asks for previews one by one through the usual process route, like a direct portfolio upload.
 */
export async function addPhotosToPortfolio(userId: string, albumId: string, photoIds: string[]): Promise<PortfolioImportResult> {
  if (!getR2()) throw new DomainError("STORAGE_UNAVAILABLE", "O armazenamento de fotos ainda não está configurado.");
  await enforceRateLimit(`portfolio-import:${userId}`, 30, 60);
  const album = await findOwnedAlbum(prisma, userId, albumId);
  if (!album) throw new NotFoundError("Album");

  const [photos, alreadyIn] = await Promise.all([findImportablePhotos(prisma, userId, photoIds), findAlbumSourceIds(prisma, album.id, photoIds)]);
  const plan = planImport(photoIds, photos, alreadyIn);
  if (plan.copy.length === 0) return { added: [], alreadyIn: plan.alreadyIn, failed: 0 };

  // The copy is the portfolio's own file, so it counts against the plan like any other.
  const usage = await getStorageUsage(userId);
  if (usage.usedBytes + plan.copy.reduce((sum, c) => sum + Number(c.size), 0) > usage.quotaBytes) {
    throw new DomainError("QUOTA_EXCEEDED", "Espaço de armazenamento insuficiente para copiar estas fotos.");
  }

  const order = await nextImageOrder(prisma, album.id);
  const withTargets = plan.copy.map((c, i) => {
    const imageId = newId();
    return { ...c, imageId, sortOrder: order + i, target: r2Keys.portfolioOriginal(userId, album.id, imageId, c.extension) };
  });

  const reserved = await reserveImportedImages(
    prisma,
    withTargets.map((p) => ({
      id: p.imageId,
      albumId: album.id,
      sourcePhotoId: p.photoId,
      filename: sanitizeFilename(p.filename),
      mimeType: p.mimeType,
      fileSize: p.size,
      storageKey: p.target,
      sortOrder: p.sortOrder,
    })),
  );
  const mine = new Set(reserved.map((r) => r.id));
  const toCopy = withTargets.filter((p) => mine.has(p.imageId));
  const raced = withTargets.length - toCopy.length; // another request added them a moment ago

  const copied: string[] = [];
  const failed: typeof toCopy = [];
  for (let i = 0; i < toCopy.length; i += COPY_CONCURRENCY) {
    await Promise.all(
      toCopy.slice(i, i + COPY_CONCURRENCY).map(async (p) => {
        try {
          await copyObject(p.key, p.target, p.mimeType);
          copied.push(p.imageId);
        } catch (error) {
          console.error("[portfolio] copy failed", p.photoId, error);
          failed.push(p);
        }
      }),
    );
  }

  if (failed.length) {
    await deleteObjects(failed.map((p) => p.target)).catch(() => undefined);
    await deleteImageRows(prisma, failed.map((p) => p.imageId));
  }
  if (copied.length) await markImagesUploaded(prisma, copied);

  const ordered = toCopy.map((p) => p.imageId).filter((id) => copied.includes(id));
  return { added: ordered, alreadyIn: plan.alreadyIn + raced, failed: failed.length };
}
