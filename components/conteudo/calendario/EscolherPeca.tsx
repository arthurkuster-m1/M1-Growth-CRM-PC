"use client";

import { useMemo, useState } from "react";

import {
  BOTAO,
  BOTAO_PRINCIPAL,
  CAMPO,
  diaCurto,
  diaPorExtenso,
  EtiquetaDoStatus,
  IconeDoCanal,
} from "@/components/conteudo/Pecas";
import { nomeDoPedido } from "@/components/conteudo/calendario/DiaDoCalendario";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import {
  codigoDaPeca,
  opcaoDe,
  OPCOES_DE_FORMATO,
  type PecaResumida,
  type StatusDaPeca,
} from "@/lib/conteudo/pecas";
import type { ItemDoPlano } from "@/lib/conteudo/planejamento";
import { limpo } from "@/lib/conteudo/playbook";
import { Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** O que se está preenchendo. Sem `item`, é só pôr uma peça a mais no dia. */
export interface Preenchendo {
  dia: string;
  item: ItemDoPlano | null;
  /** A peça que já atende, quando é uma troca. */
  atual: PecaResumida | null;
}

const JA_SAIU: readonly StatusDaPeca[] = ["no_ar", "pausado", "validado"];
/** Uma lista longa demais não se lê: a busca acha o resto. */
const POR_GRUPO = 40;

/** ESCOLHER A PEÇA de uma solicitação: só as do formato pedido, as sem data primeiro. */
export function EscolherPeca({
  preenchendo,
  linha,
  pecas,
  ocupado,
  aoFechar,
  aoEscolher,
  aoCriar,
  aoTirar,
}: {
  preenchendo: Preenchendo;
  linha: string | undefined;
  pecas: readonly PecaResumida[];
  ocupado: boolean;
  aoFechar: () => void;
  aoEscolher: (p: PecaResumida) => void;
  aoCriar: () => void;
  aoTirar: (p: PecaResumida) => void;
}) {
  const { dia, item, atual } = preenchendo;
  const [busca, setBusca] = useState("");
  const formato = item?.formato ?? null;
  const grupos = useMemo(() => {
    const procura = limpo(busca);
    const servem = pecas
      .filter(
        (p) =>
          p.id !== atual?.id &&
          p.data_prevista !== dia &&
          (!formato || p.formato === formato) &&
          (!procura || limpo(`${codigoDaPeca(p)} ${p.titulo}`).includes(procura)),
      )
      // a linha editorial pedida vem primeiro
      .sort(
        (a, b) =>
          Number(b.linha_editorial === linha && !!linha) -
            Number(a.linha_editorial === linha && !!linha) || a.position - b.position,
      );
    return [
      {
        titulo: "Prontas para agendar",
        lista: servem.filter((p) => p.status !== "ideia" && !p.data_prevista),
      },
      { titulo: "Do Banco de ideias", lista: servem.filter((p) => p.status === "ideia") },
      {
        titulo: "Já em outro dia (muda para este)",
        lista: servem.filter(
          (p) => p.status !== "ideia" && p.data_prevista && !JA_SAIU.includes(p.status),
        ),
      },
    ].filter((g) => g.lista.length > 0);
  }, [pecas, busca, formato, linha, atual, dia]);
  const nome = item ? nomeDoPedido(item) : "Adicionar peça";

  return (
    <Dialog open onOpenChange={(a) => (a ? null : aoFechar())}>
      <DialogContent className="p-4 sm:max-w-xl sm:p-6">
        <DialogTitle className="pr-8">{nome}</DialogTitle>
        <DialogDescription>
          {diaPorExtenso(dia).replace(/^./, (l) => l.toUpperCase())}
          {linha ? ` · ${linha}` : ""}
        </DialogDescription>
        {atual ? (
          <div className="grid gap-2 rounded-xl bg-success-bg p-3 text-sm text-success-fg">
            <p className="[overflow-wrap:anywhere]">
              Agora: <span className="font-mono">{codigoDaPeca(atual)}</span> {atual.titulo}
            </p>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => aoTirar(atual)}
              className={cn(BOTAO, "justify-self-start text-foreground")}
            >
              Tirar deste dia
            </button>
          </div>
        ) : null}
        <input
          type="search"
          value={busca}
          aria-label="Buscar peça"
          placeholder="Buscar pelo título ou pelo ID"
          onChange={(e) => setBusca(e.target.value)}
          className={CAMPO}
        />
        {grupos.length === 0 ? (
          <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
            {busca.trim()
              ? "Nenhuma peça combina com a busca."
              : formato
                ? `Nenhuma peça de ${nome} disponível. Crie uma agora ou importe ideias.`
                : "Nenhuma peça disponível. Crie uma agora."}
          </p>
        ) : (
          <div className="grid max-h-[45dvh] gap-4 overflow-y-auto">
            {grupos.map((g) => (
              <section key={g.titulo} className="grid gap-2">
                <h3 className="text-sm font-semibold">
                  {g.titulo}{" "}
                  <span className="font-normal text-muted-foreground">{g.lista.length}</span>
                </h3>
                <ul className="grid gap-2">
                  {g.lista.slice(0, POR_GRUPO).map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        disabled={ocupado}
                        onClick={() => aoEscolher(p)}
                        className="grid min-h-11 w-full gap-1.5 rounded-xl border p-3 text-left hover:bg-secondary/50 disabled:opacity-60"
                      >
                        <span className="text-sm font-medium [overflow-wrap:anywhere]">
                          <span className="mr-1.5 font-mono text-muted-foreground">
                            {codigoDaPeca(p)}
                          </span>
                          {p.titulo}
                        </span>
                        <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                          <EtiquetaDoStatus status={p.status} />
                          {formato ? null : opcaoDe(OPCOES_DE_FORMATO, p.formato)?.rotulo}
                          {p.linha_editorial}
                          {p.canais.map((c) => (
                            <IconeDoCanal key={c} canal={c} />
                          ))}
                          {p.data_prevista ? diaCurto(p.data_prevista) : null}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {g.lista.length > POR_GRUPO ? (
                  <p className="text-sm text-muted-foreground">
                    Mais {g.lista.length - POR_GRUPO}. Use a busca para achar.
                  </p>
                ) : null}
              </section>
            ))}
          </div>
        )}
        <button type="button" disabled={ocupado} onClick={aoCriar} className={BOTAO_PRINCIPAL}>
          <Plus size={16} weight="bold" aria-hidden />
          {formato ? `Criar ${nome.toLowerCase()} neste dia` : "Criar peça nova neste dia"}
        </button>
      </DialogContent>
    </Dialog>
  );
}
