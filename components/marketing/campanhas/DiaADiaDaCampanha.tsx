"use client";

import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type Modifier,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useState } from "react";

import {
  FiltroDePeriodoDaCampanha,
  usePeriodoDaCampanha,
} from "@/components/marketing/campanhas/FiltroDePeriodoDaCampanha";
import { PadroesDeColunas } from "@/components/marketing/campanhas/PadroesDeColunas";
import { rotuloDaMetrica } from "@/components/marketing/campanhas/rotulos";
import { CaixaRedonda } from "@/components/ui/CaixaRedonda";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useT } from "@/hooks/i18n/useT";
import { usePadroesDeColunas } from "@/hooks/marketing/usePadroesDeColunas";
import {
  COLUNAS_DE_RESULTADO,
  agregadoDoDia,
  formatarResultado,
  somarAgregados,
  type Agregado,
  type FormatoDaColuna,
} from "@/lib/marketing/colunas-de-resultado";
import {
  METRICAS_DO_CANAL,
  hojeIso,
  leadsForaDoPeriodo,
  linhasDoPeriodo,
  periodoComDados,
  type DiaDaCampanha,
} from "@/lib/marketing/campanhas-resumo";
import type { CampanhaDeDemanda, CanalDaCampanha } from "@/lib/marketing/campanhas";
import { PADRAO_COMPLETO, colunasNaTela, etapaDaColuna } from "@/lib/marketing/padroes-de-colunas";
import { periodoPadraoDaCampanha } from "@/lib/marketing/periodo-da-campanha";
import { ArrowDown, ArrowUp, DotsSixVertical } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** Uma coluna da tabela: o valor de um dia e o do total do período. */
interface Coluna {
  id: string;
  rotulo: string;
  formato: FormatoDaColuna;
  padrao: boolean;
  doDia: (d: DiaDaCampanha) => number | null;
  doTotal: (dias: readonly DiaDaCampanha[]) => number | null;
}

function colunasDisponiveis(
  t: (s: string) => string,
  canal: CanalDaCampanha,
  automatico: { chaves: string[]; investimento: boolean },
): Coluna[] {
  const doCatalogo = COLUNAS_DE_RESULTADO.map((c): Coluna => ({
    id: c.id,
    rotulo: t(c.rotulo),
    formato: c.formato,
    // Fora do tráfego pago, os números de anúncio não existem: de fábrica fica só o que o canal tem.
    padrao:
      canal === "trafego_pago"
        ? c.padrao
        : ["leads", "vendas", "recebido"].includes(c.id) ||
          (c.id === "investido" && automatico.investimento),
    doDia: (d) => c.valor(agregadoDoDia(d)),
    doTotal: (dias) => (c.semTotal ? null : c.valor(somarAgregados(dias.map(agregadoDoDia)))),
  }));
  const extras =
    canal === "trafego_pago"
      ? []
      : METRICAS_DO_CANAL[canal]
          .filter(
            (m) =>
              automatico.chaves.includes(m.chave) &&
              m.chave !== "vendas" &&
              m.chave !== "valor_total",
          )
          .map((m): Coluna => ({
            id: `x:${m.chave}`,
            rotulo: rotuloDaMetrica(t, m.chave),
            formato: m.tipo === "moeda" ? "moeda" : "inteiro",
            padrao: true,
            doDia: (d) => d.extras[m.chave] ?? 0,
            doTotal: (dias) => dias.reduce((s, d) => s + (d.extras[m.chave] ?? 0), 0),
          }));
  // Quem não é anúncio não tem impressões/cliques/visitas: some da lista de escolha.
  const semAnuncio = new Set([
    "impressoes",
    "alcance",
    "frequencia",
    "cliques",
    "visitas",
    "cpm",
    "ctr",
    "cpc",
    "cpv",
    "conexao_lp",
    "conversao_lp",
  ]);
  return [
    ...doCatalogo.filter((c) => canal === "trafego_pago" || !semAnuncio.has(c.id)),
    ...extras,
  ];
}

/** A lista de colunas só anda para cima e para baixo: trava o arraste na vertical. */
const soVertical: Modifier = ({ transform }) => ({ ...transform, x: 0 });

/** Uma coluna na lista do botão "Colunas": caixa redonda para mostrar e alça para mudar a ordem. */
function LinhaDeColuna({
  coluna,
  marcada,
  aoAlternar,
}: {
  coluna: Coluna;
  marcada: boolean;
  aoAlternar: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: coluna.id,
  });
  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "flex items-center gap-2 rounded-md px-1.5 py-1.5 text-sm hover:bg-secondary",
        isDragging && "relative z-20 bg-card shadow-md",
      )}
    >
      <button
        type="button"
        aria-label={`${coluna.rotulo}: mudar a ordem`}
        className="cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing"
        {...attributes}
        {...listeners}
      >
        <DotsSixVertical size={14} aria-hidden />
      </button>
      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2">
        <CaixaRedonda checked={marcada} onChange={aoAlternar} />
        <span className="truncate">{coluna.rotulo}</span>
      </label>
    </div>
  );
}

function CabecalhoOrdenavel({
  coluna,
  ordenacao,
  aoOrdenar,
  abreEtapa,
}: {
  coluna: Coluna;
  ordenacao: { id: string; dir: "asc" | "desc" } | null;
  aoOrdenar: (id: string) => void;
  /** Primeira coluna de uma etapa do funil: ganha o risco que separa os grupos. */
  abreEtapa: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: coluna.id,
  });
  const ativa = ordenacao?.id === coluna.id;
  return (
    <th
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "px-2 py-2 text-right font-medium whitespace-nowrap",
        abreEtapa && RISCO_DA_ETAPA,
        isDragging && "relative z-20 bg-card shadow-md",
      )}
      aria-sort={ativa ? (ordenacao!.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <span className="inline-flex items-center gap-1">
        <button
          type="button"
          aria-label={coluna.rotulo}
          className="cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <DotsSixVertical size={12} aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => aoOrdenar(coluna.id)}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          {coluna.rotulo}
          {ativa ? (
            ordenacao!.dir === "asc" ? (
              <ArrowUp size={12} aria-hidden />
            ) : (
              <ArrowDown size={12} aria-hidden />
            )
          ) : null}
        </button>
      </span>
    </th>
  );
}

const RISCO_DA_ETAPA = "border-l border-border";

const dataBr = (iso: string) => iso.split("-").reverse().join("/");

/**
 * O DIA A DIA da campanha (a "aba diária" da planilha): uma linha por dia, editável na própria
 * tabela. Os canais com API (Meta) preenchem sozinhos na próxima sessão; os outros — e quem
 * prefere — digitam ou colam a planilha.
 */
export function DiaADiaDaCampanha({
  canal,
  campanha,
  dias,
  funilDefinido,
  automatico,
  podeEditar,
}: {
  canal: CanalDaCampanha;
  campanha: Pick<CampanhaDeDemanda, "start_date" | "end_date" | "continuous">;
  funilDefinido: boolean;
  dias: DiaDaCampanha[];
  /** Fora do tráfego pago: o que o sistema calcula sozinho (nada se digita). */
  automatico: { chaves: string[]; investimento: boolean };
  /** Cria e muda padrões de colunas; quem só vê troca de padrão e mexe na própria tela. */
  podeEditar: boolean;
}) {
  const t = useT();
  const disponiveis = colunasDisponiveis(t, canal, automatico);
  const [soComDados, setSoComDados] = useState(false);
  const hoje = hojeIso();
  // O período padrão se estica até os dias de fora que têm dados (lead que chegou depois do fim).
  const periodo = usePeriodoDaCampanha(
    periodoComDados(periodoPadraoDaCampanha(campanha, hoje), campanha, dias),
  );
  const fora = leadsForaDoPeriodo(campanha, dias);
  const [ordenacao, setOrdenacao] = useState<{ id: string; dir: "asc" | "desc" } | null>(null);
  const padroes = usePadroesDeColunas(canal, disponiveis, podeEditar);
  const { ordem: ordemIds, visiveis: visiveisIds } = padroes.escolha;
  const colunas = colunasNaTela(padroes.escolha)
    .map((id) => disponiveis.find((c) => c.id === id)!)
    .filter(Boolean);
  // No Completo são muitas colunas: um risco separa as etapas do funil.
  const abremEtapa = new Set(
    padroes.ativo === PADRAO_COMPLETO
      ? colunas
          .filter((c, i) => i > 0 && etapaDaColuna(c.id) !== etapaDaColuna(colunas[i - 1]!.id))
          .map((c) => c.id)
      : [],
  );

  const sensores = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  function aoSoltar(e: DragEndEvent) {
    const de = e.active.id as string;
    const para = e.over?.id as string | undefined;
    if (!para || de === para) return;
    const visiveis = colunas.map((c) => c.id);
    const nova = arrayMove(visiveis, visiveis.indexOf(de), visiveis.indexOf(para));
    // As escondidas ficam no fim, na ordem que tinham.
    padroes.mudar({
      visiveis: visiveisIds,
      ordem: [...nova, ...ordemIds.filter((id) => !nova.includes(id))],
    });
  }
  function ordenarPor(id: string) {
    setOrdenacao((o) =>
      o?.id !== id ? { id, dir: "desc" } : o.dir === "desc" ? { id, dir: "asc" } : null,
    );
  }

  const doPeriodo = linhasDoPeriodo(dias, periodo.janela.de, periodo.janela.ate, soComDados);
  const ordenados = (() => {
    if (!ordenacao) return doPeriodo;
    const c = disponiveis.find((x) => x.id === ordenacao.id);
    if (!c) return doPeriodo;
    const f = ordenacao.dir === "asc" ? 1 : -1;
    return [...doPeriodo].sort((x, y) => {
      const vx = c.doDia(x);
      const vy = c.doDia(y);
      if (vx === null && vy === null) return 0;
      if (vx === null) return 1;
      if (vy === null) return -1;
      return (vx - vy) * f;
    });
  })();

  return (
    <section className="grid grid-cols-1 gap-3">
      {fora ? (
        <p role="status" className="rounded-xl bg-warning-bg px-3 py-2 text-sm text-warning-fg">
          {fora.total} {t("leads entraram fora do período da campanha")}
          {fora.antes > 0 ? ` (${fora.antes} ${t("antes do início")})` : ""}
          {fora.depois > 0 ? ` (${fora.depois} ${t("depois do fim")})` : ""}.{" "}
          {t("Eles somam nos totais e esses dias aparecem na tabela.")}
        </p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        <FiltroDePeriodoDaCampanha periodo={periodo} />
        <label className="flex items-center gap-2 text-sm whitespace-nowrap">
          <CaixaRedonda checked={soComDados} onChange={(e) => setSoComDados(e.target.checked)} />
          {t("Só os dias com dados")}
        </label>
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className="h-9 rounded-xl border px-3 text-sm font-medium whitespace-nowrap hover:bg-secondary"
            >
              {t("Colunas")} · {colunas.length}
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-2">
            <div className="max-h-72 overflow-x-hidden overflow-y-auto">
              <DndContext
                sensors={sensores}
                collisionDetection={closestCenter}
                modifiers={[soVertical]}
                onDragEnd={(e: DragEndEvent) => {
                  const de = e.active.id as string;
                  const para = e.over?.id as string | undefined;
                  if (!para || de === para) return;
                  const nova = arrayMove(ordemIds, ordemIds.indexOf(de), ordemIds.indexOf(para));
                  padroes.mudar({ visiveis: visiveisIds, ordem: nova });
                }}
              >
                <SortableContext items={ordemIds} strategy={verticalListSortingStrategy}>
                  {ordemIds.map((id) => {
                    const c = disponiveis.find((x) => x.id === id);
                    if (!c) return null;
                    const marcada = visiveisIds.includes(id);
                    return (
                      <LinhaDeColuna
                        key={id}
                        coluna={c}
                        marcada={marcada}
                        aoAlternar={() =>
                          padroes.mudar({
                            visiveis: marcada
                              ? visiveisIds.filter((v) => v !== id)
                              : [...visiveisIds, id],
                            ordem: ordemIds,
                          })
                        }
                      />
                    );
                  })}
                </SortableContext>
              </DndContext>
            </div>
            <button
              type="button"
              disabled={!padroes.modificado}
              onClick={padroes.desfazer}
              className="mt-1 w-full rounded-md px-2 py-1.5 text-left text-xs text-muted-foreground hover:bg-secondary disabled:opacity-50"
            >
              {t("Voltar ao padrão")}
            </button>
          </PopoverContent>
        </Popover>
      </div>
      <PadroesDeColunas padroes={padroes} podeEditar={podeEditar} />
      <p className="text-xs text-muted-foreground">
        {funilDefinido
          ? t(
              "Os leads vêm do CRM: cada contato que entra no funil da campanha conta no dia em que entrou.",
            )
          : t("Escolha o funil da campanha (em Cadastro) para contar os leads do CRM.")}
      </p>
      <p className="text-xs text-muted-foreground">
        {canal === "trafego_pago"
          ? t(
              "Tudo é calculado automaticamente: os números de anúncio vêm do Meta e os leads, do CRM.",
            )
          : t(
              "Tudo é calculado automaticamente a partir do que o sistema já sabe: vendas pagas, ações registradas na ficha dos leads, leads do CRM e o orçamento da campanha.",
            )}
      </p>

      {ordenados.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          {t("Nenhum dia com dados neste período.")}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border">
          <DndContext sensors={sensores} collisionDetection={closestCenter} onDragEnd={aoSoltar}>
            <table className="w-full min-w-max text-sm">
              <thead className="bg-secondary/60 text-xs text-muted-foreground">
                <tr>
                  <th className="bg-secondary px-3 py-2 text-left font-medium md:sticky md:left-0 md:z-10">
                    {t("Dia")}
                  </th>
                  <SortableContext
                    items={colunas.map((c) => c.id)}
                    strategy={horizontalListSortingStrategy}
                  >
                    {colunas.map((c) => (
                      <CabecalhoOrdenavel
                        key={c.id}
                        coluna={c}
                        ordenacao={ordenacao}
                        aoOrdenar={ordenarPor}
                        abreEtapa={abremEtapa.has(c.id)}
                      />
                    ))}
                  </SortableContext>
                </tr>
              </thead>
              <tbody>
                {ordenados.map((d) => (
                  <tr
                    key={d.day}
                    className={cn("border-t", d.day === hoje && "bg-primary/5")}
                    aria-current={d.day === hoje ? "date" : undefined}
                  >
                    <td className="bg-card px-3 py-1 text-left whitespace-nowrap tabular-nums md:sticky md:left-0 md:z-10">
                      {dataBr(d.day)}
                    </td>
                    {colunas.map((c) => (
                      <td
                        key={c.id}
                        className={cn(
                          "px-2 py-1.5 text-right tabular-nums",
                          abremEtapa.has(c.id) && RISCO_DA_ETAPA,
                        )}
                      >
                        {formatarResultado(c.formato, c.doDia(d))}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t-2 bg-secondary/40 font-semibold">
                <tr>
                  <td className="bg-secondary px-3 py-2 text-left whitespace-nowrap md:sticky md:left-0 md:z-10">
                    {t("Total do período")}
                  </td>
                  {colunas.map((c) => (
                    <td
                      key={c.id}
                      className={cn(
                        "px-2 py-2 text-right tabular-nums",
                        abremEtapa.has(c.id) && RISCO_DA_ETAPA,
                      )}
                    >
                      {formatarResultado(c.formato, c.doTotal(doPeriodo))}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </DndContext>
        </div>
      )}
    </section>
  );
}
