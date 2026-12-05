import { z } from "zod";
import { PortfolioCategory } from "@/generated/prisma/enums";
import { MAX_FILES_PER_BATCH } from "@/lib/uploads/file-types";
import { idSchema } from "./common";

export const albumInputSchema = z.object({
  title: z.string().trim().min(1, "Informe o nome do álbum").max(100),
  category: z.enum(PortfolioCategory),
  description: z.string().trim().max(1000),
  isPublished: z.boolean(),
});

export const createAlbumSchema = albumInputSchema;
export const updateAlbumSchema = albumInputSchema.extend({ albumId: idSchema });

export const moveAlbumSchema = z.object({ albumId: idSchema, direction: z.enum(["up", "down"]) });

export const portfolioPresignSchema = z.object({
  albumId: idSchema,
  files: z
    .array(z.object({ clientId: z.string().min(1).max(64), name: z.string().min(1).max(255), type: z.string().max(100), size: z.number().int().positive() }))
    .min(1)
    .max(MAX_FILES_PER_BATCH),
});

export const portfolioResignSchema = z.object({ imageId: idSchema });
export const portfolioCompleteSchema = z.object({ imageIds: z.array(idSchema).min(1).max(MAX_FILES_PER_BATCH) });

/** Client photos copied into a portfolio album, sent in small lots (each copy is a server-side R2 copy). */
export const MAX_PORTFOLIO_IMPORT = 20;
export const portfolioImportSchema = z.object({ albumId: idSchema, photoIds: z.array(idSchema).min(1).max(MAX_PORTFOLIO_IMPORT) });
export type PortfolioImportResult = { added: string[]; alreadyIn: number; failed: number };

export type AlbumInput = z.infer<typeof albumInputSchema>;
