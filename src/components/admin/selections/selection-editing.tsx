"use client";

import { BookImage, Loader2, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { AddToPortfolioDialog, portfolioProgressText } from "@/components/admin/portfolio/add-to-portfolio-dialog";
import { Button } from "@/components/ui/button";
import { usePortfolioImport } from "@/hooks/use-portfolio-import";
import { MAX_DEVELOP_BATCH } from "@/lib/develop/develop-batch";

type Props = {
  collectionId: string;
  collectionTitle: string;
  sessionId: string;
  photoIds: string[];
  editedCount: number;
};

/**
 * Work on what the client picked: open it in the editor (all, or only what isn't edited yet) and copy it to the
 * portfolio. The editor runs on a computer only, like everywhere else in the dashboard (see develop-editor).
 */
export function SelectionEditing({ collectionId, collectionTitle, sessionId, photoIds, editedCount }: Props) {
  const [picking, setPicking] = useState(false);
  const portfolio = usePortfolioImport();
  const total = photoIds.length;
  const pending = total - editedCount;
  const base = `/dashboard/revelar/colecao/${collectionId}?selecao=${sessionId}`;
  const over = (n: number) => (n > MAX_DEVELOP_BATCH ? `Abre as primeiras ${MAX_DEVELOP_BATCH}; salve e abra de novo para as seguintes.` : undefined);

  return (
    <div className="flex flex-wrap items-center gap-2">
      {total > 0 ? (
        <Button size="sm" variant="outline" asChild className="max-lg:hidden">
          <Link href={base} title={over(total) ?? "Abre todas as fotos da seleção no editor"}>
            <SlidersHorizontal /> Revelar seleção
          </Link>
        </Button>
      ) : null}
      {editedCount > 0 && pending > 0 ? (
        <Button size="sm" variant="outline" asChild className="max-lg:hidden">
          <Link href={`${base}&pendentes=1`} title={over(pending) ?? "Abre só as fotos da seleção que ainda não têm versão editada"}>
            <SlidersHorizontal /> Só as não editadas ({pending})
          </Link>
        </Button>
      ) : null}
      <Button size="sm" variant="outline" disabled={total === 0 || portfolio.progress !== null} onClick={() => setPicking(true)}>
        {portfolio.progress ? <Loader2 className="animate-spin" /> : <BookImage />}
        {portfolio.progress ? portfolioProgressText(portfolio.progress) : "Adicionar ao portfólio"}
      </Button>

      <AddToPortfolioDialog
        open={picking}
        onOpenChange={setPicking}
        photoCount={total}
        suggestedTitle={collectionTitle}
        onConfirm={(album) => void portfolio.run(album, photoIds)}
      />
    </div>
  );
}
