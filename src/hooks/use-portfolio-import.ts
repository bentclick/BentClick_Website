"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { addPhotosToPortfolioAction } from "@/actions/portfolio.actions";
import { post } from "@/lib/uploads/upload-api";
import { MAX_PORTFOLIO_IMPORT } from "@/lib/validation/portfolio";

const PROCESS_CONCURRENCY = 2;

export type ImportProgress = { stage: "copying" | "processing"; done: number; total: number };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * "Adicionar ao portfólio": copies client photos into an album in small lots, then renders each preview through the
 * portfolio process route (one request per photo, so a RAW never has to fit in one long request).
 */
export function usePortfolioImport() {
  const router = useRouter();
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const running = useRef(false);

  const run = useCallback(async (album: { id: string; title: string }, photoIds: string[]) => {
    if (running.current || photoIds.length === 0) return;
    running.current = true;
    const added: string[] = [];
    let alreadyIn = 0;
    let copyFailed = 0;
    let previewFailed = 0;

    try {
      setProgress({ stage: "copying", done: 0, total: photoIds.length });
      for (let i = 0; i < photoIds.length; i += MAX_PORTFOLIO_IMPORT) {
        const lot = photoIds.slice(i, i + MAX_PORTFOLIO_IMPORT);
        const r = await addPhotosToPortfolioAction({ albumId: album.id, photoIds: lot });
        if (!r.ok) {
          toast.error(r.error);
          copyFailed += photoIds.length - i; // this lot and the ones after it
          break;
        }
        added.push(...r.data.added);
        alreadyIn += r.data.alreadyIn;
        copyFailed += r.data.failed;
        setProgress({ stage: "copying", done: Math.min(i + lot.length, photoIds.length), total: photoIds.length });
      }

      let processed = 0;
      setProgress({ stage: "processing", done: 0, total: added.length });
      const queue = [...added];
      await Promise.all(
        Array.from({ length: Math.min(PROCESS_CONCURRENCY, queue.length) }, async () => {
          for (let id = queue.shift(); id; id = queue.shift()) {
            const result = await post<{ status: string }>(`/api/portfolio/images/${id}/process`, {}).catch(() => ({ status: "FAILED" }));
            if (result.status !== "READY") previewFailed++;
            setProgress({ stage: "processing", done: ++processed, total: added.length });
          }
        }),
      );
    } finally {
      running.current = false;
      setProgress(null);
    }

    const ok = added.length - previewFailed;
    const failed = copyFailed + previewFailed;
    const parts = [ok > 0 ? plural(ok, "foto adicionada", "fotos adicionadas") : null, alreadyIn > 0 ? `${plural(alreadyIn, "já estava", "já estavam")} no álbum` : null];
    if (ok > 0 || alreadyIn > 0) {
      toast.success(`Portfólio · ${album.title}`, {
        description: parts.filter(Boolean).join(" · "),
        action: { label: "Ver álbum", onClick: () => router.push(`/dashboard/portfolio/${album.id}`) },
      });
    }
    if (failed > 0) toast.error(`${plural(failed, "foto não entrou", "fotos não entraram")} no portfólio`, { description: "Tente de novo: as que já entraram são puladas." });
  }, [router]);

  return { run, progress };
}
