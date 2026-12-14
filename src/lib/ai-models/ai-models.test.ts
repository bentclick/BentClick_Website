import { createHash } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { describe, expect, it } from "vitest";
import manifest from "../../../vendor/lightcraft/ai/models.json";
import { checkedStream } from "./checked-stream";
import { findAiModel } from "./manifest";

describe("findAiModel", () => {
  it("knows only the listed files", () => {
    expect(findAiModel("detector.onnx")?.size).toBeGreaterThan(0);
    for (const name of ["../detector.onnx", "other.onnx", "constructor", "__proto__", ""]) expect(findAiModel(name)).toBeNull();
  });

  it("sources are pinned to a commit on Hugging Face", () => {
    for (const { source, sha256 } of Object.values(manifest.files)) {
      expect(source).toMatch(/^https:\/\/huggingface\.co\/onnx-community\/[\w.-]+\/resolve\/[0-9a-f]{40}\//);
      expect(sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });
});

describe("checkedStream", () => {
  const body = Buffer.from("model");
  const good = { size: body.length, sha256: createHash("sha256").update(body).digest("hex") };
  const copy = async (chunks: Buffer[], expected: typeof good) => {
    const out: Buffer[] = [];
    await pipeline(Readable.from(chunks), checkedStream(expected), async (source) => {
      for await (const chunk of source) out.push(chunk as Buffer);
    });
    return Buffer.concat(out);
  };

  it("passes the right file through", async () => {
    expect(await copy([body.subarray(0, 2), body.subarray(2)], good)).toEqual(body);
  });

  it("fails on a changed, longer or cut file", async () => {
    await expect(copy([Buffer.from("modeL")], good)).rejects.toThrow(/hash/);
    await expect(copy([body, body], good)).rejects.toThrow(/larger/);
    await expect(copy([body.subarray(1)], good)).rejects.toThrow(/hash/);
  });
});
