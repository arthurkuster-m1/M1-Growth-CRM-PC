"use client";

import { CAMPO, CARTAO, IconeDoCanal, inteiro, porcento } from "@/components/conteudo/Pecas";
import { CelulaDeTexto } from "@/components/motor/CelulaDeTexto";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SeletorMultiplo } from "@/components/motor/SeletorMultiplo";
import { usePecas, useResultadosDoConteudo } from "@/hooks/conteudo/usePecas";
import { useAcoesDoPlaybook, type DadosDoPlaybook } from "@/hooks/conteudo/usePlaybook";
import {
  OPCOES_DE_CANAL,
  OPCOES_DE_FORMATO,
  opcaoDe,
  type CanalDaPeca,
  type FormatoDaPeca,
} from "@/lib/conteudo/pecas";
import {
  INDICADORES,
  numeroDoTexto,
  ROTULO_DO_INDICADOR,
  type Indicador,
  type MetaDoIndicador,
} from "@/lib/conteudo/playbook";
import { agruparPorPeca, somar, type JanelaDoResultado } from "@/lib/conteudo/resultados";
import { cn } from "@/lib/utils";

/** Os dois quadros de linhas fixas do Playbook: formatos e metas. */

function Redes({
  valor,
  podeEditar,
  aoMudar,
}: {
  valor: readonly CanalDaPeca[];
  podeEditar: boolean;
  aoMudar: (canais: CanalDaPeca[]) => void;
}) {
  const { canais } = usePecas();
  if (!podeEditar) {
    return (
      <span
        className="flex min-h-9 items-center gap-1.5 px-2"
        title={valor.map((c) => opcaoDe(OPCOES_DE_CANAL, c)?.rotulo).join(", ")}
      >
        {valor.length === 0 ? "—" : valor.map((c) => <IconeDoCanal key={c} canal={c} />)}
      </span>
    );
  }
  return (
    <SeletorMultiplo
      opcoes={OPCOES_DE_CANAL.filter((c) => canais.includes(c.id) || valor.includes(c.id))}
      valorIds={valor}
      podeEditar
      rotulo="Redes"
      aoMudar={(ids) => aoMudar(ids as CanalDaPeca[])}
    />
  );
}

/** Um campo com o nome em cima (no celular) e alvo de toque de 44px. */
function Celula({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="grid min-w-0 content-start gap-1">
      <span className="text-sm text-muted-foreground lg:sr-only">{rotulo}</span>
      <div className="flex min-h-11 min-w-0 items-center rounded-xl border px-1 [&>*]:min-w-0 [&>*]:flex-1">
        {children}
      </div>
    </div>
  );
}
function Cabecalho({ colunas, grade }: { colunas: string[]; grade: string }) {
  return (
    <div
      aria-hidden
      className={cn("hidden gap-3 px-3 text-sm font-medium text-muted-foreground lg:grid", grade)}
    >
      {colunas.map((c, i) => (
        <span key={i}>{c}</span>
      ))}
    </div>
  );
}

const GRADE_DOS_FORMATOS = "lg:grid-cols-[9rem_1fr_16rem]";

export function Formatos({ dados }: { dados: DadosDoPlaybook }) {
  const { salvarPlaybook } = useAcoesDoPlaybook();
  const { formatos } = dados.playbook;
  const mudar = (f: FormatoDaPeca, patch: Partial<{ quando: string; canais: CanalDaPeca[] }>) =>
    void salvarPlaybook({
      formatos: { ...formatos, [f]: { quando: "", canais: [], ...formatos[f], ...patch } },
    });
  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-3")}>
      <Cabecalho colunas={["Formato", "Quando usar", "Redes"]} grade={GRADE_DOS_FORMATOS} />
      {OPCOES_DE_FORMATO.map((f) => (
        <div
          key={f.id}
          className={cn(
            "grid grid-cols-1 gap-3 rounded-xl border p-3 lg:items-center",
            GRADE_DOS_FORMATOS,
          )}
        >
          <span>
            <Etiqueta cor={f.cor}>{f.rotulo}</Etiqueta>
          </span>
          <Celula rotulo="Quando usar">
            <CelulaDeTexto
              valor={formatos[f.id]?.quando ?? ""}
              rotulo={`Quando usar: ${f.rotulo}`}
              podeEditar={dados.pode_editar}
              caixaGrande
              permitirVazio
              vazioRotulo={dados.pode_editar ? "Toque para preencher" : "—"}
              aoSalvar={(quando) => mudar(f.id, { quando: quando.slice(0, 500) })}
            />
          </Celula>
          <Celula rotulo="Redes">
            <Redes
              valor={formatos[f.id]?.canais ?? []}
              podeEditar={dados.pode_editar}
              aoMudar={(canais) => mudar(f.id, { canais })}
            />
          </Celula>
        </div>
      ))}
    </section>
  );
}

const JANELAS: { id: JanelaDoResultado; campo: keyof MetaDoIndicador; rotulo: string }[] = [
  { id: "24h", campo: "h24", rotulo: "24 horas" },
  { id: "7d", campo: "d7", rotulo: "7 dias" },
];

/** AS METAS por peça, ao lado da média do que já foi medido. */
export function Metas({ dados }: { dados: DadosDoPlaybook }) {
  const { salvarPlaybook } = useAcoesDoPlaybook();
  const { resultados } = useResultadosDoConteudo();
  const { metas } = dados.playbook;

  const media = (k: Indicador, janela: JanelaDoResultado): number | null => {
    const pecas = [...agruparPorPeca(resultados, janela).values()];
    if (pecas.length === 0) return null;
    const total = somar(pecas.flat());
    return k === "engajamento"
      ? total.engajamento === null
        ? null
        : total.engajamento * 100
      : total[k] / pecas.length;
  };
  const mostrar = (k: Indicador, n: number | null) =>
    n === null ? "—" : k === "engajamento" ? porcento(n / 100) : inteiro(Math.round(n));

  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-3")}>
      <p className="text-sm text-muted-foreground">
        A meta é por peça. A média vem dos números que você preenche em cada uma.
      </p>
      {INDICADORES.map((k) => (
        <div key={k} className="grid grid-cols-1 gap-3 rounded-xl border p-3">
          <h3 className="text-base font-semibold">{ROTULO_DO_INDICADOR[k]}</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {JANELAS.map((j) => {
              const meta = metas[k]?.[j.campo] ?? null;
              const atual = media(k, j.id);
              const bateu = meta !== null && atual !== null ? atual >= meta : null;
              return (
                <div key={j.id} className="grid grid-cols-2 gap-3 rounded-xl bg-secondary/40 p-3">
                  <label className="grid content-start gap-1 text-sm">
                    Meta em {j.rotulo}
                    <input
                      key={meta ?? "vazia"}
                      defaultValue={meta === null ? "" : meta.toLocaleString("pt-BR")}
                      inputMode="decimal"
                      placeholder={dados.pode_editar ? "Preencher" : "—"}
                      disabled={!dados.pode_editar}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") e.currentTarget.blur();
                      }}
                      onBlur={(e) => {
                        const escrito = e.target.value.trim();
                        const novo = escrito === "" ? null : numeroDoTexto(escrito);
                        if (escrito !== "" && novo === null) {
                          e.target.value = meta === null ? "" : meta.toLocaleString("pt-BR");
                          return;
                        }
                        if (novo === meta) return;
                        void salvarPlaybook({
                          metas: {
                            ...metas,
                            [k]: { h24: null, d7: null, ...metas[k], [j.campo]: novo },
                          },
                        });
                      }}
                      className={CAMPO}
                    />
                  </label>
                  <div className="grid content-start gap-1 text-sm">
                    Média atual
                    <span className="flex min-h-11 flex-wrap items-center gap-2 text-base font-semibold tabular-nums">
                      {mostrar(k, atual)}
                      {bateu === null ? null : (
                        <Etiqueta cor={bateu ? "green" : "orange"}>
                          {bateu ? "Na meta" : "Abaixo"}
                        </Etiqueta>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </section>
  );
}
