import { describe, expect, it } from "vitest";
import { type ImportablePhoto, importSource, planImport } from "./portfolio-import";

const raw = (id: string, edited = false): ImportablePhoto => ({
  id,
  originalFilename: `DSC${id}.ARW`,
  storageKey: `u/originals/${id}.arw`,
  mimeType: "application/octet-stream",
  fileSize: 41_000_000n,
  editedKey: edited ? `u/edited/${id}.jpg` : null,
  editedFilename: edited ? `DSC${id}.jpg` : null,
  editedMimeType: edited ? "image/jpeg" : null,
  editedFileSize: edited ? 6_000_000n : null,
});

describe("importSource", () => {
  it("copies the edited version when there is one", () => {
    expect(importSource(raw("1", true))).toEqual({ photoId: "1", key: "u/edited/1.jpg", filename: "DSC1.jpg", mimeType: "image/jpeg", size: 6_000_000n, extension: "jpg" });
  });

  it("falls back to the original (a RAW is rendered by the portfolio pipeline)", () => {
    expect(importSource(raw("2"))).toMatchObject({ key: "u/originals/2.arw", extension: "arw", size: 41_000_000n });
  });

  it("finds an extension from the type when the edited name has none", () => {
    expect(importSource({ ...raw("3", true), editedFilename: "export" }).extension).toBe("jpg");
  });
});

describe("planImport", () => {
  it("skips what the album already holds, ignores unknown and repeated ids, keeps the order", () => {
    const plan = planImport(["3", "1", "x", "2", "1"], [raw("1"), raw("2"), raw("3")], ["2"]);
    expect(plan.copy.map((c) => c.photoId)).toEqual(["3", "1"]);
    expect(plan.alreadyIn).toBe(1);
  });
});
