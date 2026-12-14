import { createHash } from "node:crypto";
import { Transform } from "node:stream";

/** Passes bytes through and fails at the end unless they are exactly the expected file: an upload fed by it never completes with other content. */
export function checkedStream(expected: { size: number; sha256: string }): Transform {
  const hash = createHash("sha256");
  let size = 0;
  return new Transform({
    transform(chunk: Buffer, _encoding, done) {
      size += chunk.length;
      if (size > expected.size) return done(new Error("File larger than expected"));
      hash.update(chunk);
      done(null, chunk);
    },
    flush(done) {
      const matches = size === expected.size && hash.digest("hex") === expected.sha256;
      done(matches ? null : new Error("File does not match its recorded hash"));
    },
  });
}
