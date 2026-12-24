"use client";

import { useState } from "react";

import { linkCurto } from "@/components/marketing/lps/comum";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useLandingPages, type PaginaDaLista } from "@/hooks/marketing/useLandingPages";
import { MagnifyingGlass } from "@/lib/ui/icons";

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** Pôr na campanha uma página que já existe na central de Landing pages. */
export function EscolherLandingPage({
  jaNaCampanha,
  aoEscolher,
}: {
  /** As fichas que já estão nesta campanha: não aparecem de novo. */
  jaNaCampanha: readonly string[];
  aoEscolher: (pagina: PaginaDaLista) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const [busca, setBusca] = useState("");
  const { paginas, carregando, erro } = useLandingPages(null, aberto);
  const termo = semAcento(busca.trim());
  const opcoes = paginas.filter(
    (p) =>
      !jaNaCampanha.includes(p.id) && semAcento(`${p.name} ${p.code} ${p.url}`).includes(termo),
  );
  return (
    <Popover open={aberto} onOpenChange={setAberto}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium whitespace-nowrap hover:bg-secondary sm:h-9"
        >
          <MagnifyingGlass size={14} aria-hidden />
          Escolher uma que já existe
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,380px)] p-2">
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Procurar por nome, código ou link"
          aria-label="Procurar landing page"
          className="mb-1 h-11 w-full rounded-lg border bg-background px-3 text-base outline-hidden focus:border-primary md:text-sm"
        />
        {opcoes.length > 0 ? (
          <ul className="max-h-72 overflow-y-auto">
            {opcoes.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => {
                    aoEscolher(p);
                    setAberto(false);
                    setBusca("");
                  }}
                  className="grid min-h-11 w-full rounded-lg px-3 py-2 text-left hover:bg-secondary"
                >
                  <span className="truncate text-sm font-medium">
                    {p.code ? `${p.code} · ` : ""}
                    {p.name}
                  </span>
                  <span className="truncate text-sm text-muted-foreground">
                    {p.url ? linkCurto(p.url) : "Ainda sem link"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="p-3 text-sm text-muted-foreground">
            {carregando
              ? "Carregando…"
              : erro
                ? "Não deu para carregar as landing pages."
                : "Nenhuma outra landing page por aqui."}
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
