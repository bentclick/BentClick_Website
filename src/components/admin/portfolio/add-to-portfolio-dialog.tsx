"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { createAlbumAction, listPortfolioAlbumsAction } from "@/actions/portfolio.actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Select } from "@/components/ui/field";
import type { PortfolioCategory } from "@/generated/prisma/enums";
import type { ImportProgress } from "@/hooks/use-portfolio-import";
import { PORTFOLIO_CATEGORIES } from "@/lib/constants/portfolio";

const NEW = "__new__";

type Album = { id: string; title: string; imageCount: number; isPublished: boolean };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  photoCount: number;
  /** Starts the copy; the dialog closes right away and progress shows where the dialog was opened. */
  onConfirm: (album: { id: string; title: string }) => void;
  /** Suggested name for a new album (the collection's title). */
  suggestedTitle: string;
};

/** Picks (or creates) the portfolio album that receives copies of the chosen client photos. */
export function AddToPortfolioDialog({ open, onOpenChange, photoCount, onConfirm, suggestedTitle }: Props) {
  const ids = useId();
  const [albums, setAlbums] = useState<Album[] | null>(null);
  const [choice, setChoice] = useState<string>(NEW);
  const [title, setTitle] = useState(suggestedTitle);
  const [category, setCategory] = useState<PortfolioCategory>("EVENT");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void listPortfolioAlbumsAction().then((r) => {
      if (!alive) return;
      if (!r.ok) return void toast.error(r.error);
      setAlbums(r.data);
      setChoice((c) => (c === NEW && r.data[0] ? r.data[0].id : c));
    });
    return () => {
      alive = false;
    };
  }, [open]);

  function confirm() {
    startTransition(async () => {
      let album: { id: string; title: string } | undefined;
      if (choice === NEW) {
        const r = await createAlbumAction({ title, category, description: "", isPublished: false });
        if (!r.ok) return void toast.error(r.error);
        album = { id: r.data.id, title: title.trim() };
      } else {
        const found = albums?.find((a) => a.id === choice);
        if (found) album = { id: found.id, title: found.title };
      }
      if (!album) return;
      onOpenChange(false);
      onConfirm(album);
    });
  }

  const label = photoCount === 1 ? "1 foto" : `${photoCount} fotos`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>Adicionar ao portfólio</DialogTitle>
        <DialogDescription>
          {label} {photoCount === 1 ? "é copiada" : "são copiadas"} para um álbum do seu site, na versão editada quando houver. A cópia fica no portfólio mesmo depois que a
          galeria do cliente expirar ou for excluída.
        </DialogDescription>

        <div className="mt-6 grid gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor={`${ids}-album`}>Álbum</Label>
            {albums === null ? (
              <p className="flex h-10 items-center gap-2 text-[13px] text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" /> Carregando álbuns…
              </p>
            ) : (
              <Select id={`${ids}-album`} value={choice} onChange={(e) => setChoice(e.target.value)}>
                {albums.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.title} · {a.imageCount} {a.imageCount === 1 ? "foto" : "fotos"}
                    {a.isPublished ? "" : " · rascunho"}
                  </option>
                ))}
                <option value={NEW}>+ Novo álbum</option>
              </Select>
            )}
          </div>

          {choice === NEW ? (
            <>
              <div className="grid gap-1.5">
                <Label htmlFor={`${ids}-title`}>Nome do novo álbum</Label>
                <Input id={`${ids}-title`} value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor={`${ids}-category`}>Categoria</Label>
                <Select id={`${ids}-category`} value={category} onChange={(e) => setCategory(e.target.value as PortfolioCategory)}>
                  {PORTFOLIO_CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </Select>
                <p className="text-[12px] text-muted-foreground">O álbum novo começa como rascunho. Publique pelo Portfólio quando quiser.</p>
              </div>
            </>
          ) : null}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={confirm} disabled={pending || albums === null || (choice === NEW && title.trim() === "")}>
            {pending ? <Loader2 className="animate-spin" /> : null} Adicionar {label}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** One line for a toolbar or floating button while the copy runs. */
export function portfolioProgressText(progress: ImportProgress): string {
  return progress.stage === "copying" ? `Copiando ${progress.done}/${progress.total}…` : `Preparando ${progress.done}/${progress.total}…`;
}
