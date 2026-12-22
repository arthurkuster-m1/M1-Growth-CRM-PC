"use client";

import Link from "next/link";
import { useState } from "react";

import { corDaLinha } from "@/components/conteudo/LinhaEditorial";
import {
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  CartaoVazio,
  diaCurto,
  IconeDoCanal,
  inteiro,
  porcento,
} from "@/components/conteudo/Pecas";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { usePecas, useResultadosDoConteudo } from "@/hooks/conteudo/usePecas";
import { CANAIS, codigoDaPeca, OPCOES_DE_CANAL } from "@/lib/conteudo/pecas";
import {
  agruparPorPeca,
  rankingDasLinhas,
  ROTULO_DA_JANELA,
  somar,
  type JanelaDoResultado,
} from "@/lib/conteudo/resultados";
import { chaveDoDia, somarDias } from "@/lib/inicio/datas";
import { BASE_DA_COR } from "@/lib/motor/cores";
import { cn } from "@/lib/utils";

const PERIODOS = [
  { id: "30", rotulo: "Últimos 30 dias" },
  { id: "90", rotulo: "Últimos 90 dias" },
  { id: "tudo", rotulo: "Todo o período" },
] as const;

/** RESULTADOS: os totais, o ranking das linhas editoriais e cada peça com os seus números. */
export function ResultadosDoConteudo() {
  const lista = usePecas();
  const numeros = useResultadosDoConteudo();
  const [janela, setJanela] = useState<JanelaDoResultado>("7d");
  const [periodo, setPeriodo] = useState<string>("90");
  const [rede, setRede] = useState("");
  if (lista.carregando || numeros.carregando) return <CartaoCarregando />;
  const erro = lista.erro ?? numeros.erro;
  if (erro) {
    return (
      <CartaoDeErro
        erro={erro}
        aoTentar={() => {
          lista.tentarDeNovo();
          numeros.tentarDeNovo();
        }}
      />
    );
  }

  const hoje = chaveDoDia(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
  const desde = periodo === "tudo" ? null : somarDias(hoje, -Number(periodo));
  const canal = CANAIS.find((c) => c === rede);
  const porPeca = agruparPorPeca(numeros.resultados, janela, canal);
  const pecas = lista.pecas.filter(
    (p) =>
      porPeca.has(p.id) &&
      // Com um período escolhido, peça sem data não tem como entrar na conta.
      (!desde || (p.data_prevista !== null && p.data_prevista >= desde && p.data_prevista <= hoje)),
  );
  const total = somar(pecas.flatMap((p) => porPeca.get(p.id) ?? []));
  const ranking = rankingDasLinhas(pecas, porPeca);
  const maior = Math.max(...ranking.map((r) => r.engajamento ?? 0), 0);
  const linhas = pecas
    .map((p) => ({ p, ...somar(porPeca.get(p.id) ?? []) }))
    .sort((a, b) => (b.engajamento ?? -1) - (a.engajamento ?? -1));

  return (
    <div className="grid grid-cols-1 gap-4">
      <section className={cn(CARTAO, "grid grid-cols-1 gap-2 sm:grid-cols-3")}>
        <SelectDoApp
          aria-label="Período"
          value={periodo}
          onChange={(e) => setPeriodo(e.target.value)}
          className="min-h-11 w-full"
        >
          {PERIODOS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.rotulo}
            </option>
          ))}
        </SelectDoApp>
        <SelectDoApp
          aria-label="Janela dos números"
          value={janela}
          onChange={(e) => setJanela(e.target.value === "24h" ? "24h" : "7d")}
          className="min-h-11 w-full"
        >
          <option value="7d">Números em {ROTULO_DA_JANELA["7d"]}</option>
          <option value="24h">Números nas {ROTULO_DA_JANELA["24h"].toLowerCase()}</option>
        </SelectDoApp>
        <SelectDoApp
          aria-label="Rede"
          value={rede}
          onChange={(e) => setRede(e.target.value)}
          className="min-h-11 w-full"
        >
          <option value="">Todas as redes</option>
          {OPCOES_DE_CANAL.filter((c) => numeros.resultados.some((r) => r.canal === c.id)).map(
            (c) => (
              <option key={c.id} value={c.id}>
                {c.rotulo}
              </option>
            ),
          )}
        </SelectDoApp>
      </section>

      {pecas.length === 0 ? (
        <CartaoVazio titulo="Sem números neste recorte">
          {lista.podeEditar
            ? "Ligue a peça ao post dela, ou abra uma que já está no ar e preencha os números. Peça sem data só aparece em Todo o período."
            : "Os números aparecem aqui depois que as peças vão ao ar."}
        </CartaoVazio>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Numero rotulo="Peças medidas" valor={inteiro(pecas.length)} />
            <Numero rotulo="Visualizações" valor={inteiro(total.visualizacoes)} />
            <Numero rotulo="Alcance" valor={inteiro(total.alcance)} />
            <Numero rotulo="Salvamentos" valor={inteiro(total.salvamentos)} />
            <Numero rotulo="Engajamento" valor={porcento(total.engajamento)} />
          </dl>

          <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
            <div>
              <h2 className="text-base font-semibold">Ranking das linhas editoriais</h2>
              <p className="text-sm text-muted-foreground">
                Pelo engajamento: curtidas, comentários, compartilhamentos e salvamentos divididos
                pelo alcance (no YouTube, pelas visualizações).
              </p>
            </div>
            <ol className="grid gap-4">
              {ranking.map((r, i) => (
                <li key={r.linha} className="grid gap-1.5">
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 font-medium [overflow-wrap:anywhere]">
                      {i + 1}. {r.linha}
                    </span>
                    <span className="shrink-0 text-base font-semibold tabular-nums">
                      {porcento(r.engajamento)}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${maior > 0 ? ((r.engajamento ?? 0) / maior) * 100 : 0}%`,
                        backgroundColor: BASE_DA_COR[corDaLinha(r.linha)],
                      }}
                    />
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {r.pecas === 1 ? "1 peça" : `${r.pecas} peças`} · {inteiro(r.alcance)} de
                    alcance · {inteiro(r.salvamentos)} salvamentos
                  </p>
                </li>
              ))}
            </ol>
          </section>

          <section className={cn(CARTAO, "grid grid-cols-1 gap-3")}>
            <h2 className="text-base font-semibold">Peça por peça</h2>
            <ul className="grid gap-2">
              {linhas.map(({ p, alcance, salvamentos, engajamento }) => (
                <li key={p.id}>
                  <Link
                    href={`/app/conteudo/conteudos/${p.id}?de=resultados`}
                    className="grid gap-2 rounded-xl border p-3 hover:bg-secondary/50 md:grid-cols-[1fr_auto] md:items-center"
                  >
                    <span className="grid min-w-0 gap-1">
                      <span className="text-sm font-medium [overflow-wrap:anywhere]">
                        {p.titulo}
                      </span>
                      <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                        <span className="font-mono">{codigoDaPeca(p)}</span>
                        {p.data_prevista ? diaCurto(p.data_prevista) : "Sem data"}
                        {p.canais.map((c) => (
                          <IconeDoCanal key={c} canal={c} />
                        ))}
                        {p.linha_editorial}
                      </span>
                    </span>
                    <span className="grid grid-cols-3 gap-4 text-sm tabular-nums">
                      <Medida rotulo="Alcance" valor={inteiro(alcance)} />
                      <Medida rotulo="Salvos" valor={inteiro(salvamentos)} />
                      <Medida rotulo="Engajamento" valor={porcento(engajamento)} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className={CARTAO}>
      <dt className="text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="mt-1 text-2xl font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}

function Medida({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <span className="grid">
      <span className="text-muted-foreground">{rotulo}</span>
      <span className="font-semibold">{valor}</span>
    </span>
  );
}
