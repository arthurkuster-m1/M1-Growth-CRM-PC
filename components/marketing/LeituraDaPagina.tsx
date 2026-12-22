"use client";

import { EditorDeTexto } from "@/components/anotacoes/EditorDeTexto";
import type { Documento } from "@/lib/anotacoes/documento";
import type { LugarDosArquivos } from "@/lib/anotacoes/midia/arquivos";
import { cn } from "@/lib/utils";

/** Uma página da Estratégia como o cliente a lê: o mesmo editor, sem nada de edição. */
export function LeituraDaPagina({
  documento,
  lugar,
  slide,
}: {
  documento: Documento;
  lugar: LugarDosArquivos;
  /** Na apresentação tudo aparece maior. */
  slide?: boolean;
}) {
  return (
    <div className={cn("min-w-0", slide && "sm:[zoom:1.35]")}>
      <EditorDeTexto
        key={JSON.stringify(documento)}
        inicial={documento}
        editavel={false}
        lugar={lugar}
        soTexto
      />
    </div>
  );
}
