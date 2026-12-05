-- Portfolio images copied from a client photo remember which one, so the same photo isn't added twice to an album.
ALTER TABLE "portfolio_image" ADD COLUMN "sourcePhotoId" TEXT;

CREATE UNIQUE INDEX "portfolio_image_albumId_sourcePhotoId_key" ON "portfolio_image"("albumId", "sourcePhotoId");
