"use client";

import { useState } from "react";

import { AnalisesDaAgenda } from "@/components/agenda/AnalisesDaAgenda";
import { Visoes, inteiro } from "@/components/dashboards/base";
import { AbaDeGrupos } from "@/components/dashboards/comercial/AbaDeGrupos";
import { AbaDinheiro } from "@/components/dashboards/comercial/AbaDinheiro";
import { AbaFollowup } from "@/components/dashboards/comercial/AbaFollowup";
import { AbaGeral } from "@/components/dashboards/comercial/AbaGeral";
import { AbaResgate } from "@/components/dashboards/comercial/AbaResgate";
import { AbaVendas } from "@/components/dashboards/comercial/AbaVendas";
import type { DadosDoComercial } from "@/components/dashboards/comercial/tipos";
import { useT } from "@/hooks/i18n/useT";
import type { AbaDoComercial } from "@/lib/dashboards/comercial-diagnostico";

/**
 * O COMERCIAL com o olhar de quem gere vendedores: a jornada de cada lead desde que chegou, a disciplina
 * do follow-up, a agenda, as vendas e o dinheiro que ficou pelo caminho em cada etapa.
 */
export function Comercial({
  dados,
  periodo,
  comNomes,
  comAgenda,
  comLink,
  aoSalvarValor,
}: {
  dados: DadosDoComercial;
  periodo: { de: string; ate: string };
  /** Quem atende vê a lista nominal de resgate; o link público não. */
  comNomes: boolean;
  /** As análises da agenda leem a empresa da sessão: ficam de fora no modo agência. */
  comAgenda: boolean;
  /** O nome abre o contato (só na própria empresa). */
  comLink: boolean;
  aoSalvarValor: (centavos: number | null) => Promise<void>;
}) {
  const t = useT();
  const [escolhida, setAba] = useState<AbaDoComercial>("geral");
  const opcoes: Array<{ id: AbaDoComercial; rotulo: string }> = [
    { id: "geral", rotulo: t("Visão geral") },
    ...(comNomes ? [{ id: "resgate" as const, rotulo: t("Quem resgatar") }] : []),
    { id: "followup", rotulo: t("Abordagem e follow-up") },
    ...(comAgenda ? [{ id: "agenda" as const, rotulo: t("Agenda") }] : []),
    { id: "vendas", rotulo: t("Vendas") },
    { id: "dinheiro", rotulo: t("Dinheiro na mesa") },
    { id: "equipe", rotulo: t("Equipe") },
    { id: "campanhas", rotulo: t("Campanhas") },
  ];
  const aba = opcoes.some((o) => o.id === escolhida) ? escolhida : "geral";
  const avisos = [
    aba === "agenda"
      ? t(
          "Aqui aparece a agenda inteira da empresa no período: os filtros de origem, campanha e responsável não valem nesta aba.",
        )
      : "",
    aba !== "agenda" && dados.foraDaOrigem > 0
      ? `${inteiro(dados.foraDaOrigem)} ${t("leads deste período são de outra origem e não estão na conta. Mude em “Origem dos leads”.")}`
      : "",
    dados.cortado
      ? t("Há leads demais neste período: a conta usa os mais recentes. Escolha um período menor.")
      : "",
  ].filter(Boolean);

  return (
    <div className="grid min-w-0 gap-4">
      <Visoes valor={aba} aoMudar={setAba} opcoes={opcoes} />
      {avisos.map((x) => (
        <p key={x} className="rounded-2xl border bg-card px-4 py-3 text-sm text-muted-foreground">
          {x}
        </p>
      ))}
      {aba === "geral" ? (
        <AbaGeral dados={dados} abas={opcoes.map((o) => o.id)} aoAbrir={setAba} />
      ) : null}
      {aba === "resgate" ? <AbaResgate dados={dados} comLink={comLink} /> : null}
      {aba === "followup" ? <AbaFollowup dados={dados} /> : null}
      {aba === "agenda" ? <AnalisesDaAgenda periodo={periodo} /> : null}
      {aba === "vendas" ? <AbaVendas dados={dados} /> : null}
      {aba === "dinheiro" ? <AbaDinheiro dados={dados} aoSalvarValor={aoSalvarValor} /> : null}
      {aba === "equipe" ? (
        <AbaDeGrupos
          linhas={dados.equipe}
          coluna={t("Responsável")}
          titulo={t("Por responsável")}
        />
      ) : null}
      {aba === "campanhas" ? (
        <AbaDeGrupos linhas={dados.campanhas} coluna={t("Campanha")} titulo={t("Por campanha")} />
      ) : null}
    </div>
  );
}
