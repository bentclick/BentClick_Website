import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import type { Db } from "@/lib/db/types";

export function listAlbums(db: Db, userId: string) {
  return db.portfolioAlbum.findMany({
    where: { userId },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      title: true,
      slug: true,
      category: true,
      isPublished: true,
      updatedAt: true,
      _count: { select: { images: { where: { status: "READY" } } } },
      images: { where: { isCover: true, status: "READY" }, take: 1, select: { thumbnailKey: true, previewKey: true, dominantColor: true } },
    },
  });
}

export function findOwnedAlbum(db: Db, userId: string, albumId: string) {
  return db.portfolioAlbum.findFirst({ where: { id: albumId, userId } });
}

export function albumSlugTaken(db: Db, userId: string, slug: string, exceptId?: string) {
  return db.portfolioAlbum.count({ where: { userId, slug, ...(exceptId ? { id: { not: exceptId } } : {}) } }).then((n) => n > 0);
}

export async function insertAlbum(db: Db, data: Prisma.PortfolioAlbumUncheckedCreateInput) {
  const last = await db.portfolioAlbum.aggregate({ where: { userId: data.userId }, _max: { sortOrder: true } });
  return db.portfolioAlbum.create({ data: { ...data, sortOrder: (last._max.sortOrder ?? -1) + 1 }, select: { id: true } });
}

export function listAlbumImages(db: Db, albumId: string) {
  return db.portfolioImage.findMany({
    where: { albumId, status: { not: "PENDING_UPLOAD" } },
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    select: { id: true, filename: true, status: true, width: true, height: true, fileSize: true, thumbnailKey: true, dominantColor: true, isCover: true },
  });
}

const imageSelect = {
  id: true,
  albumId: true,
  storageKey: true,
  previewKey: true,
  thumbnailKey: true,
  mimeType: true,
  fileSize: true,
  status: true,
  album: { select: { userId: true } },
} as const;

/** Images owned by `userId` through their album. */
export function findOwnedImages(db: Db, userId: string, imageIds: string[]) {
  return db.portfolioImage.findMany({ where: { id: { in: imageIds }, album: { userId } }, select: imageSelect });
}

export function nextImageOrder(db: Db, albumId: string) {
  return db.portfolioImage.aggregate({ where: { albumId }, _max: { sortOrder: true } }).then((r) => (r._max.sortOrder ?? -1) + 1);
}

/** The owner's ready client photos, with what is needed to copy their best version. */
export function findImportablePhotos(db: Db, userId: string, photoIds: string[]) {
  return db.photo.findMany({
    where: { id: { in: photoIds }, userId, status: "READY" },
    select: {
      id: true,
      originalFilename: true,
      storageKey: true,
      mimeType: true,
      fileSize: true,
      editedKey: true,
      editedFilename: true,
      editedMimeType: true,
      editedFileSize: true,
    },
  });
}

/** Which of these client photos the album already holds. */
export function findAlbumSourceIds(db: Db, albumId: string, photoIds: string[]) {
  return db.portfolioImage
    .findMany({ where: { albumId, sourcePhotoId: { in: photoIds } }, select: { sourcePhotoId: true } })
    .then((rows) => rows.map((r) => r.sourcePhotoId).filter((id): id is string => id !== null));
}

/** Reserves the rows first: the unique (album, source photo) index lets only one of two parallel requests copy. */
export function reserveImportedImages(db: Db, rows: Prisma.PortfolioImageCreateManyInput[]) {
  return db.portfolioImage.createManyAndReturn({ data: rows, skipDuplicates: true, select: { id: true, sourcePhotoId: true } });
}

export function markImagesUploaded(db: Db, imageIds: string[]) {
  return db.portfolioImage.updateMany({ where: { id: { in: imageIds }, status: "PENDING_UPLOAD" }, data: { status: "UPLOADED" } });
}

export function deleteImageRows(db: Db, imageIds: string[]) {
  return db.portfolioImage.deleteMany({ where: { id: { in: imageIds } } });
}
