"use client";

import { useState } from "react";
import { toast } from "sonner";

import {
  BOTAO_PRINCIPAL,
  CAMPO,
  CARTAO,
  IconeDoCanal,
  inteiro,
  porcento,
} from "@/components/conteudo/Pecas";
import { useAcoesDasPecas, useResultadosDoConteudo } from "@/hooks/conteudo/usePecas";
import {
  OPCOES_DE_CANAL,
  opcaoDe,
  type CanalDaPeca,
  type PecaResumida,
} from "@/lib/conteudo/pecas";
import {
  JANELAS,
  METRICAS,
  ROTULO_DA_JANELA,
  somar,
  type JanelaDoResultado,
  type MetricaDoResultado,
  type NumerosDaPeca,
} from "@/lib/conteudo/resultados";
import { cn } from "@/lib/utils";

/** Os números da peça, por rede e por janela. Só depois que ela foi ao ar. */
export function ResultadosDaPeca({
  peca,
  podeEditar,
}: {
  peca: PecaResumida;
  podeEditar: boolean;
}) {
  const { resultados, carregando, erro } = useResultadosDoConteudo();
  if (!["no_ar", "pausado", "validado"].includes(peca.status)) return null;
  const daPeca = resultados.filter((r) => r.peca_id === peca.id);
  if (!podeEditar && daPeca.length === 0) return null;
  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
      <div>
        <h2 className="text-base font-semibold">Resultados</h2>
        {podeEditar ? (
          <p className="text-sm text-muted-foreground">
            Os números do Instagram e do YouTube chegam sozinhos do post ligado, até completar 7
            dias no ar. Das outras redes, copie: um registro em 24 horas e outro em 7 dias.
          </p>
        ) : null}
      </div>
      {erro ? (
        <p role="alert" className="text-sm text-error-fg">
          Não deu para carregar os números. Recarregue a página para tentar de novo.
        </p>
      ) : carregando ? (
        <div className="h-24 animate-pulse rounded-xl bg-secondary" aria-busy="true" />
      ) : peca.canais.length === 0 ? (
        <p className="text-sm text-muted-foreground">Esta peça não tem nenhuma rede marcada.</p>
      ) : (
        peca.canais.map((canal) => (
          <div key={canal} className="grid grid-cols-1 gap-3 rounded-xl border p-3 sm:p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <IconeDoCanal canal={canal} tamanho={18} />
              {opcaoDe(OPCOES_DE_CANAL, canal)?.rotulo}
            </h3>
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {JANELAS.map((janela) => {
                const atual = daPeca.find((r) => r.canal === canal && r.janela === janela);
                return podeEditar && !atual?.automatico ? (
                  <Formulario
                    key={`${janela}-${JSON.stringify(atual ?? null)}`}
                    pecaId={peca.id}
                    canal={canal}
                    janela={janela}
                    atual={atual}
                  />
                ) : atual ? (
                  <Leitura
                    key={janela}
                    janela={janela}
                    numeros={atual}
                    automatico={atual.automatico}
                  />
                ) : null;
              })}
            </div>
          </div>
        ))
      )}
    </section>
  );
}

/** O YouTube só publica estes: mostrar "0 de alcance" diria que ninguém viu. */
const DO_YOUTUBE: readonly MetricaDoResultado[] = ["visualizacoes", "curtidas", "comentarios"];

function Leitura({
  janela,
  numeros,
  automatico,
}: {
  janela: JanelaDoResultado;
  numeros: NumerosDaPeca;
  automatico: boolean;
}) {
  const metricas = METRICAS.filter(
    (m) => !automatico || numeros.canal !== "youtube" || DO_YOUTUBE.includes(m.id),
  );
  return (
    <div className="grid content-start gap-2">
      <p className="text-sm font-medium">{ROTULO_DA_JANELA[janela]}</p>
      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
        {metricas.map((m) => (
          <div key={m.id}>
            <dt className="text-muted-foreground">{m.rotulo}</dt>
            <dd className="text-base font-semibold tabular-nums">{inteiro(numeros[m.id])}</dd>
          </div>
        ))}
        <div>
          <dt className="text-muted-foreground">Engajamento</dt>
          <dd className="text-base font-semibold tabular-nums">
            {porcento(somar([numeros]).engajamento)}
          </dd>
        </div>
      </dl>
    </div>
  );
}

function Formulario({
  pecaId,
  canal,
  janela,
  atual,
}: {
  pecaId: string;
  canal: CanalDaPeca;
  janela: JanelaDoResultado;
  atual: NumerosDaPeca | undefined;
}) {
  const { salvarResultado } = useAcoesDasPecas();
  const [textos, setTextos] = useState<Record<MetricaDoResultado, string>>(
    () =>
      Object.fromEntries(METRICAS.map((m) => [m.id, atual ? String(atual[m.id]) : ""])) as Record<
        MetricaDoResultado,
        string
      >,
  );
  const [salvando, setSalvando] = useState(false);
  const numeros = {
    canal,
    janela,
    ...(Object.fromEntries(
      METRICAS.map((m) => [m.id, Math.min(Number(textos[m.id] || 0), 2_000_000_000)]),
    ) as Record<MetricaDoResultado, number>),
  };
  const mudou = METRICAS.some((m) => textos[m.id] !== (atual ? String(atual[m.id]) : ""));
  return (
    <form
      className="grid content-start gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setSalvando(true);
        if (await salvarResultado(pecaId, numeros)) toast.success("Números salvos.");
        setSalvando(false);
      }}
    >
      <p className="flex justify-between gap-2 text-sm font-medium">
        {ROTULO_DA_JANELA[janela]}
        <span className="font-normal text-muted-foreground">
          Engajamento {porcento(somar([numeros]).engajamento)}
        </span>
      </p>
      <div className="grid grid-cols-2 gap-2">
        {METRICAS.map((m) => (
          <label key={m.id} className="grid gap-1 text-sm">
            {m.rotulo}
            <input
              value={textos[m.id]}
              inputMode="numeric"
              placeholder="0"
              // Aceita colar "12.345": ficam só os algarismos.
              onChange={(e) =>
                setTextos((x) => ({
                  ...x,
                  [m.id]: e.target.value.replace(/\D/g, "").slice(0, 10),
                }))
              }
              className={CAMPO}
            />
          </label>
        ))}
      </div>
      <button type="submit" disabled={!mudou || salvando} className={BOTAO_PRINCIPAL}>
        {salvando ? "Salvando…" : "Salvar números"}
      </button>
    </form>
  );
}
