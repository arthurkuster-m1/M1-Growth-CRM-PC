"use client";

import type { ReactNode } from "react";

import { brl } from "@/components/financas/kit";
import { Etiqueta } from "@/components/motor/Etiqueta";
import {
  dataDaParcela,
  type LinhaDeParcela,
  type Recorte,
  type Situacao,
  type StatusDoCliente,
  type TipoDeCliente,
  type Totais,
} from "@/lib/financas/clientes";
import { dataBR } from "@/lib/financas/formato";
import type { Filtro } from "@/lib/motor/consulta";
import type { CorDaOpcao } from "@/lib/tarefas/opcoes-de-status";
import { cn } from "@/lib/utils";

type Opcao<Id extends string> = { id: Id; rotulo: string; cor: CorDaOpcao };

export const SITUACOES: readonly Opcao<Situacao>[] = [
  { id: "vencida", rotulo: "Vencida", cor: "red" },
  { id: "a_receber", rotulo: "A receber", cor: "yellow" },
  { id: "recebida", rotulo: "Paga", cor: "green" },
  { id: "cancelada", rotulo: "Cancelada", cor: "gray" },
];

export const STATUS: readonly (Opcao<StatusDoCliente> & { ajuda: string })[] = [
  { id: "atrasado", rotulo: "Atrasado", cor: "red", ajuda: "Tem parcela vencida" },
  {
    id: "hora_de_voltar",
    rotulo: "Hora de voltar",
    cor: "orange",
    ajuda: "Já passou do tempo em que costuma comprar de novo, e não tem horário marcado",
  },
  { id: "em_dia", rotulo: "Em dia", cor: "green", ajuda: "Nada vencido" },
  {
    id: "sem_pagamento",
    rotulo: "Sem pagamento",
    cor: "yellow",
    ajuda: "Nunca pagou e não tem nada combinado",
  },
  { id: "inativo", rotulo: "Inativo", cor: "gray", ajuda: "Faz tempo que não paga nada" },
];

export const TIPOS: readonly Opcao<TipoDeCliente>[] = [
  { id: "contrato", rotulo: "Contrato com prazo", cor: "blue" },
  { id: "mensalidade", rotulo: "Mensalidade", cor: "purple" },
  { id: "avulso", rotulo: "Por compra", cor: "brown" },
  { id: "encerrado", rotulo: "Mensalidade encerrada", cor: "gray" },
];

export function Pilula<Id extends string>({
  opcoes,
  id,
}: {
  opcoes: readonly (Opcao<Id> & { ajuda?: string })[];
  id: Id;
}) {
  const o = opcoes.find((x) => x.id === id)!;
  return (
    <span className="block px-2" title={o.ajuda}>
      <Etiqueta ponto cor={o.cor}>
        {o.rotulo}
      </Etiqueta>
    </span>
  );
}

/** Uma célula de texto; vazia mostra um traço. */
export const Texto = ({ children, cor }: { children: ReactNode; cor?: string }) => (
  <span className={cn("block truncate px-2 text-sm tabular-nums", cor)}>{children || "—"}</span>
);

/** Dinheiro numa célula: o zero fica apagado, para o olho achar o que importa. */
export const Dinheiro = ({ valor, cor }: { valor: number | null; cor?: string }) => (
  <span
    className={cn("block truncate px-2 text-sm tabular-nums", valor ? cor : "text-text-subtle")}
  >
    {valor === null ? "—" : brl(valor)}
  </span>
);

export const Dia = ({ dia, cor }: { dia: string | null; cor?: string }) => (
  <Texto cor={cor}>{dia ? dataBR(dia) : null}</Texto>
);

/** "Vence em 10/01/2027", "Paga em 05/12/2026"… */
export function quandoDaParcela(l: LinhaDeParcela): string {
  if (l.situacao === "recebida") return `Paga em ${dataBR(dataDaParcela(l))}`;
  if (l.situacao === "vencida") return `Venceu em ${dataBR(l.due_on)}`;
  return `${l.situacao === "cancelada" ? "Venceria" : "Vence"} em ${dataBR(l.due_on)}`;
}

/**
 * O pedaço das parcelas que os filtros da tabela pedem: "Mês contém dez/26" e "Parcelas contém
 * vencida" recortam os valores do cliente, não só a lista. Com "ou" no meio não há um recorte único:
 * os filtros escolhem os clientes e os valores continuam inteiros.
 */
export function recortesDosFiltros(filtros: readonly Filtro[] | undefined): Recorte[] {
  if (filtros?.some((f, i) => i > 0 && f.juncao === "ou")) return [];
  return (filtros ?? []).flatMap((f): Recorte[] => {
    if (f.operador !== "contem" || !Array.isArray(f.valor) || f.valor.length === 0) return [];
    if (f.campo === "meses") return [{ meses: f.valor }];
    if (f.campo === "parcelas") return [{ situacoes: f.valor as Situacao[] }];
    return [];
  });
}

/** Os totais do topo: tocar num deles mostra só as parcelas que o formam. */
export function TotaisDaCarteira({
  totais,
  situacao,
  aoEscolher,
  extra,
}: {
  totais: Totais;
  situacao: Situacao | null;
  aoEscolher: (s: Situacao | null) => void;
  /** Um número a mais, que não filtra. */
  extra?: { rotulo: string; valor: string };
}) {
  const lista: Array<{ id: Situacao; rotulo: string; valor: number; cor?: string }> = [
    { id: "recebida", rotulo: "Recebido", valor: totais.recebido, cor: "text-success-fg!" },
    { id: "a_receber", rotulo: "A receber, no prazo", valor: totais.aReceber },
    {
      id: "vencida",
      rotulo: "Vencido",
      valor: totais.vencido,
      cor: totais.vencido > 0 ? "text-error-fg!" : undefined,
    },
  ];
  const caixa =
    "flex min-h-14 items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 text-left sm:grid sm:justify-stretch sm:gap-1";
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3",
        extra ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-3",
      )}
    >
      {lista.map((x) => {
        const ativo = situacao === x.id;
        return (
          <button
            key={x.id}
            type="button"
            aria-pressed={ativo}
            onClick={() => aoEscolher(ativo ? null : x.id)}
            title={ativo ? "Mostrar todas" : `Mostrar só: ${x.rotulo}`}
            className={cn(
              caixa,
              ativo ? "border-primary ring-2 ring-primary/30" : "hover:border-border-strong",
            )}
          >
            <span className="text-sm text-muted-foreground">{x.rotulo}</span>
            <span className={cn("text-xl font-semibold tabular-nums", x.cor)}>{brl(x.valor)}</span>
          </button>
        );
      })}
      {extra ? (
        <div className={caixa}>
          <span className="text-sm text-muted-foreground">{extra.rotulo}</span>
          <span className="text-xl font-semibold tabular-nums">{extra.valor}</span>
        </div>
      ) : null}
    </div>
  );
}
