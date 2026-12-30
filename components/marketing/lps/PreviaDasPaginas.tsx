"use client";

import { useState } from "react";

import { BOTAO, CAMPO, copiarTexto } from "@/components/conteudo/Pecas";
import { VerALp } from "@/components/marketing/lps/VerALp";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { Copy } from "@/lib/ui/icons";

/** O que o cliente vê em "Meu site": a página dele no ar, sem nada para editar. */
export function PreviaDasPaginas({
  paginas,
}: {
  paginas: ReadonlyArray<{ id: string; nome: string; url: string }>;
}) {
  const [escolhida, setEscolhida] = useState(paginas[0]!.id);
  const pagina = paginas.find((p) => p.id === escolhida) ?? paginas[0]!;
  return (
    <section className="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-2">
        {paginas.length > 1 ? (
          <SelectDoApp
            aria-label="Página"
            className={CAMPO}
            value={pagina.id}
            onChange={(e) => setEscolhida(e.target.value)}
          >
            {paginas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nome}
              </option>
            ))}
          </SelectDoApp>
        ) : (
          <h2 className="min-w-0 flex-1 basis-48 text-base font-semibold [overflow-wrap:anywhere]">
            {pagina.nome}
          </h2>
        )}
        <button
          type="button"
          onClick={() =>
            void copiarTexto(new URL(pagina.url, window.location.origin).href, "Link copiado.")
          }
          className={`${BOTAO} max-sm:w-full`}
        >
          <Copy size={16} aria-hidden />
          Copiar o link
        </button>
      </div>
      <VerALp nome={pagina.nome} url={pagina.url} />
    </section>
  );
}
