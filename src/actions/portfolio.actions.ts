"use server";

import { revalidatePath } from "next/cache";
import { type ActionResult, ok, toActionError } from "@/lib/actions/result";
import { assertUser } from "@/lib/auth/session";
import { idSchema } from "@/lib/validation/common";
import { photoIdsSchema } from "@/lib/validation/gallery";
import { createAlbumSchema, moveAlbumSchema, portfolioImportSchema, updateAlbumSchema } from "@/lib/validation/portfolio";
import { addPhotosToPortfolio } from "@/services/portfolio/portfolio-import.service";
import { createAlbum, deleteAlbum, deletePortfolioImages, listPortfolioAlbums, moveAlbum, setAlbumCover, updateAlbum } from "@/services/portfolio/portfolio.service";

/** Portfolio changes show on the public site immediately (not after the ISR window). */
function revalidatePortfolio() {
  revalidatePath("/dashboard/portfolio", "layout");
  revalidatePath("/", "layout");
}

async function run<T>(fn: (userId: string) => Promise<T>): Promise<ActionResult<T>> {
  try {
    const user = await assertUser();
    const result = await fn(user.id);
    revalidatePortfolio();
    return ok(result);
  } catch (error) {
    return toActionError(error);
  }
}

export async function createAlbumAction(input: unknown) {
  return run((userId) => createAlbum(userId, createAlbumSchema.parse(input)));
}

export async function updateAlbumAction(input: unknown) {
  return run(async (userId) => {
    const { albumId, ...data } = updateAlbumSchema.parse(input);
    await updateAlbum(userId, albumId, data);
  });
}

export async function moveAlbumAction(input: unknown) {
  return run(async (userId) => {
    const { albumId, direction } = moveAlbumSchema.parse(input);
    await moveAlbum(userId, albumId, direction);
  });
}

export async function deleteAlbumAction(albumId: unknown) {
  return run((userId) => deleteAlbum(userId, idSchema.parse(albumId)));
}

export async function setAlbumCoverAction(imageId: unknown) {
  return run((userId) => setAlbumCover(userId, idSchema.parse(imageId)));
}

export async function deletePortfolioImagesAction(imageIds: unknown) {
  return run((userId) => deletePortfolioImages(userId, photoIdsSchema.parse(imageIds)));
}

/** Albums to pick from in "Adicionar ao portfólio" (read only: nothing to revalidate). */
export async function listPortfolioAlbumsAction(): Promise<ActionResult<{ id: string; title: string; imageCount: number; isPublished: boolean }[]>> {
  try {
    const user = await assertUser();
    const albums = await listPortfolioAlbums(user.id);
    return ok(albums.map(({ id, title, imageCount, isPublished }) => ({ id, title, imageCount, isPublished })));
  } catch (error) {
    return toActionError(error);
  }
}

/** Copies client photos into an album; previews are generated afterwards through the process route. */
export async function addPhotosToPortfolioAction(input: unknown) {
  return run((userId) => {
    const { albumId, photoIds } = portfolioImportSchema.parse(input);
    return addPhotosToPortfolio(userId, albumId, photoIds);
  });
}
