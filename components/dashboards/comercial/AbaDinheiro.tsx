"use client";

import { useState } from "react";
import { toast } from "sonner";

import {
  GradeDeKpis,
  Kpi,
  Painel,
  TabelaDeDados,
  Variacao,
  brl,
  inteiro,
} from "@/components/dashboards/base";
import {
  COR_DO_PARADO,
  COR_DO_PERDIDO,
  COR_EM_JOGO,
  Legenda,
  LinhasDeBarra,
  SemDados,
  taxa,
} from "@/components/dashboards/comercial/graficos";
import type { DadosDoComercial } from "@/components/dashboards/comercial/tipos";
import { CampoDeCentavos } from "@/components/ui/CampoDeMoeda";
import { useT } from "@/hooks/i18n/useT";
import { DIAS_PARA_PARADO } from "@/lib/dashboards/comercial";
import { ROTULO_DO_PONTO } from "@/lib/dashboards/comercial-diagnostico";

const somar = (v: ReadonlyArray<number | null>) =>
  v.every((x) => x === null) ? null : v.reduce<number>((s, x) => s + (x ?? 0), 0);

const DE_ONDE = {
  escolhido: "Valor definido pela empresa.",
  vendas: "Média das vendas dos últimos 6 meses.",
  leads: "Média do valor escrito nos leads (ainda não há venda com valor).",
} as const;

/** Quanto vale uma venda: dá valor aos leads que estão sem valor na oportunidade. */
function ValorDeUmaVenda({
  valor,
  aoSalvar,
}: {
  valor: DadosDoComercial["valorDaVenda"];
  aoSalvar: (centavos: number | null) => Promise<void>;
}) {
  const t = useT();
  const [editando, setEditando] = useState(false);
  const [centavos, setCentavos] = useState<number | null>(null);
  const [salvando, setSalvando] = useState(false);
  const salvar = async (novo: number | null) => {
    setSalvando(true);
    try {
      await aoSalvar(novo);
      setEditando(false);
    } catch {
      toast.error(t("Não consegui salvar o valor. Tente de novo."));
    } finally {
      setSalvando(false);
    }
  };
  const botao =
    "inline-flex h-11 items-center justify-center rounded-full border px-5 text-sm font-semibold transition-colors disabled:opacity-50";
  return (
    <Painel titulo={t("Quanto vale uma venda")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-2xl font-bold tabular-nums">{brl(valor.valor)}</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {valor.origem
              ? t(DE_ONDE[valor.origem])
              : t("Sem valor ainda: nenhuma venda e nenhum lead com valor preenchido.")}{" "}
            {t("Usado só para os leads que estão sem valor na oportunidade.")}
          </p>
        </div>
        {valor.podeEditar && !editando ? (
          <button
            type="button"
            className={`${botao} w-full bg-card hover:bg-secondary sm:w-auto`}
            onClick={() => {
              setCentavos(valor.valor === null ? null : Math.round(valor.valor * 100));
              setEditando(true);
            }}
          >
            {t("Mudar o valor")}
          </button>
        ) : null}
      </div>
      {editando ? (
        <form
          className="mt-4 grid gap-3 sm:flex sm:flex-wrap sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            void salvar(centavos && centavos > 0 ? centavos : null);
          }}
        >
          <label className="grid w-full gap-1.5 text-sm font-medium sm:w-60">
            {t("Valor de uma venda")}
            <CampoDeCentavos
              centavos={centavos}
              aoMudar={setCentavos}
              autoFocus
              className="h-11 w-full rounded-xl border bg-background px-3 text-base outline-hidden focus:border-primary/60"
            />
          </label>
          <button
            type="submit"
            disabled={salvando || !centavos}
            className={`${botao} border-primary bg-primary text-primary-foreground`}
          >
            {salvando ? t("Salvando…") : t("Salvar")}
          </button>
          {valor.origem === "escolhido" ? (
            <button
              type="button"
              disabled={salvando}
              className={`${botao} bg-card hover:bg-secondary`}
              onClick={() => void salvar(null)}
            >
              {t("Usar a média das vendas")}
            </button>
          ) : null}
          <button
            type="button"
            className={`${botao} bg-card hover:bg-secondary`}
            onClick={() => setEditando(false)}
          >
            {t("Cancelar")}
          </button>
        </form>
      ) : null}
    </Painel>
  );
}

/** O DINHEIRO NA MESA: em que etapa cada lead parou, quanto ele valia e quanto dava para recuperar. */
export function AbaDinheiro({
  dados,
  aoSalvarValor,
}: {
  dados: DadosDoComercial;
  aoSalvarValor: (centavos: number | null) => Promise<void>;
}) {
  const t = useT();
  const { atual: a, anterior: p, perdas } = dados;
  const fora = a.perdidos + a.parados;
  const emJogo = somar(perdas.map((x) => x.valorEmJogo));
  const estimativa = somar(perdas.map((x) => x.estimativa));
  const depoisDaReuniao = perdas.find((x) => x.ponto === "sem_comprar");
  const legenda = [
    { rotulo: t("Perdidos"), cor: COR_DO_PERDIDO },
    { rotulo: `${t("Parados há mais de")} ${DIAS_PARA_PARADO} ${t("dias")}`, cor: COR_DO_PARADO },
    { rotulo: t("Ainda em jogo"), cor: COR_EM_JOGO },
  ];
  return (
    <>
      <GradeDeKpis className="grid grid-cols-1 gap-3 min-[560px]:grid-cols-2 lg:grid-cols-4">
        <Kpi
          rotulo={t("Dinheiro na mesa")}
          valor={brl(a.dinheiroNaMesa)}
          destaque
          variacao={<Variacao atual={a.dinheiroNaMesa} anterior={p.dinheiroNaMesa} menorEMelhor />}
          apoio={`${inteiro(a.perdidos)} ${t("perdidos")} + ${inteiro(a.parados)} ${t("parados")}`}
        />
        <Kpi
          rotulo={t("Vieram e não compraram")}
          valor={brl(depoisDaReuniao?.valorPerdido ?? null)}
          apoio={`${inteiro((depoisDaReuniao?.perdidos ?? 0) + (depoisDaReuniao?.parados ?? 0))} ${t("leads depois da reunião")}`}
        />
        <Kpi
          rotulo={t("Dava para vender")}
          valor={brl(estimativa)}
          apoio={
            estimativa === null
              ? t("Aparece depois da primeira venda do período")
              : t("Pela taxa de venda de quem passou de cada etapa")
          }
        />
        <Kpi
          rotulo={t("Ainda em jogo")}
          valor={brl(emJogo)}
          apoio={`${inteiro(a.andamento)} ${t("leads em andamento")}`}
        />
      </GradeDeKpis>

      <ValorDeUmaVenda valor={dados.valorDaVenda} aoSalvar={aoSalvarValor} />

      <Painel titulo={t("Onde o dinheiro ficou")} nota={t("Em que etapa cada lead parou")}>
        {fora + a.andamento === 0 ? (
          <SemDados>{t("Nenhum lead parou no caminho neste período.")}</SemDados>
        ) : (
          <div className="grid gap-4">
            <Legenda itens={legenda} />
            <LinhasDeBarra
              linhas={perdas.map((x) => ({
                id: x.ponto,
                rotulo: t(ROTULO_DO_PONTO[x.ponto]),
                valor: brl(x.valorPerdido),
                detalhe: `${inteiro(x.perdidos)} ${t("perdidos")} · ${inteiro(x.parados)} ${t("parados")} · ${inteiro(x.emJogo)} ${t("ainda em jogo")}`,
                segmentos: [
                  { rotulo: t("Perdidos"), valor: x.perdidos, cor: COR_DO_PERDIDO },
                  { rotulo: t("Parados"), valor: x.parados, cor: COR_DO_PARADO },
                  { rotulo: t("Ainda em jogo"), valor: x.emJogo, cor: COR_EM_JOGO },
                ],
              }))}
            />
            <TabelaDeDados
              colunas={[
                { titulo: t("Etapa") },
                { titulo: t("Perdidos") },
                { titulo: t("Parados") },
                { titulo: t("Dinheiro na mesa") },
                { titulo: t("Chance de venda") },
                { titulo: t("Dava para vender") },
                { titulo: t("Ainda em jogo") },
              ]}
              linhas={perdas.map((x) => [
                t(ROTULO_DO_PONTO[x.ponto]),
                inteiro(x.perdidos),
                inteiro(x.parados),
                brl(x.valorPerdido),
                taxa(x.chance, 1),
                brl(x.estimativa),
                brl(x.valorEmJogo),
              ])}
              rodape={[
                t("Total"),
                inteiro(a.perdidos),
                inteiro(a.parados),
                brl(a.dinheiroNaMesa),
                "—",
                brl(estimativa),
                brl(emJogo),
              ]}
            />
            <p className="text-sm text-muted-foreground">
              {t(
                "Dinheiro na mesa soma o valor de todos os que pararam. “Dava para vender” é a conta realista: aplica a chance de venda de quem passou daquela etapa. Quem foi desqualificado não entra: não era cliente.",
              )}
            </p>
          </div>
        )}
      </Painel>
    </>
  );
}
