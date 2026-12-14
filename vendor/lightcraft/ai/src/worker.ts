/** AI masks in the browser: one request at a time, in order. The photo never leaves this computer. */
import { dropOldModels } from "./models";
import type { Mask, MaskRequest, MaskResponse } from "./protocol";
import { encode, selectClicks } from "./sam";
import { selectText } from "./select";
import type { OnProgress } from "./sessions";

const post = (message: MaskResponse, transfer: Transferable[] = []) => (self as unknown as Worker).postMessage(message, transfer);

async function run({ photo, task }: MaskRequest, onProgress: OnProgress): Promise<Mask | null> {
  switch (task.kind) {
    case "prepare":
      await encode(photo, onProgress);
      return null;
    case "clicks":
      return selectClicks(photo, task.clicks, onProgress);
    case "text":
      return selectText(photo, task.text, onProgress);
  }
}

let queue: Promise<void> = dropOldModels().catch(() => undefined);

self.onmessage = (event: MessageEvent<MaskRequest>) => {
  const request = event.data;
  queue = queue.then(async () => {
    try {
      const mask = await run(request, (text, percent) => post({ id: request.id, type: "progress", text, percent }));
      post({ id: request.id, type: "done", mask }, mask ? [mask.logits.buffer] : []);
    } catch (error) {
      console.error("AI masks:", error);
      post({ id: request.id, type: "failed", error: error instanceof Error ? error.message : String(error) });
    }
  });
};
