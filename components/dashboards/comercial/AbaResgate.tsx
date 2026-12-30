"use client";

import Link from "next/link";
import { useState } from "react";

import { Painel, Visoes, brl, inteiro } from "@/components/dashboards/base";
import { SemDados } from "@/components/dashboards/comercial/graficos";
import type { DadosDoComercial, LeadParaResgatar } from "@/components/dashboards/comercial/tipos";
import { useT } from "@/hooks/i18n/useT";
import type { MotivoDeResgate } from "@/lib/dashboards/comercial";

const TEXTOS: Record<MotivoDeResgate, { rotulo: string; acao: string }> = {
  sem_abordagem: {
    rotulo: "Nunca abordados",
    acao: "Chegaram e ninguém chamou. Ligue agora e mande mensagem em seguida.",
  },
  esperando_retorno: {
    rotulo: "Esperando resposta",
    acao: "Falaram por último e ninguém voltou. Responda e já proponha dia e hora.",
  },
  faltou: {
    rotulo: "Faltaram ou cancelaram",
    acao: "Tinham interesse a ponto de agendar. Ofereça dois novos horários.",
  },
  sem_fechar: {
    rotulo: "Vieram e não fecharam",
    acao: "São os mais perto da venda. Retome a proposta e a objeção que ficou.",
  },
  sem_resposta: {
    rotulo: "Vale outra tentativa",
    acao: "Ainda não receberam as 5 tentativas. Troque o canal e o horário.",
  },
};

const parado = (h: number) =>
  h < 1 ? "menos de 1 h" : h < 48 ? `${inteiro(h)} h` : `${inteiro(h / 24)} dias`;

/** QUEM RESGATAR AGORA: a lista de trabalho da equipe, os de maior valor primeiro. */
export function AbaResgate({ dados, comLink }: { dados: DadosDoComercial; comLink: boolean }) {
  const t = useT();
  const { totais, lista } = dados.resgate;
  const comGente = totais.filter((x) => x.leads > 0);
  const [escolhido, setEscolhido] = useState<MotivoDeResgate | null>(null);
  const motivo =
    comGente.find((x) => x.motivo === escolhido)?.motivo ?? comGente[0]?.motivo ?? null;
  if (motivo === null) {
    return (
      <Painel titulo={t("Quem resgatar agora")}>
        <SemDados>{t("Ninguém precisa de resgate neste período. Tudo em dia.")}</SemDados>
      </Painel>
    );
  }
  const total = totais.find((x) => x.motivo === motivo)?.leads ?? 0;
  const linhas = lista.filter((x) => x.motivo === motivo);
  const conteudo = (l: LeadParaResgatar) => (
    <>
      <span className="min-w-0 flex-1 basis-48">
        <span className="block truncate text-base font-semibold">{l.nome}</span>
        <span className="block text-sm text-muted-foreground">
          {l.responsavel} · {inteiro(l.tentativas)}{" "}
          {l.tentativas === 1 ? t("tentativa") : t("tentativas")}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-base font-bold tabular-nums">{brl(l.valor)}</span>
        <span className="block text-sm text-muted-foreground">
          {t("parado há")} {parado(l.horasParado)}
        </span>
      </span>
    </>
  );
  const caixa = "flex min-h-14 items-center justify-between gap-3 rounded-2xl border px-4 py-3";
  return (
    <Painel
      titulo={t("Quem resgatar agora")}
      nota={
        total > linhas.length
          ? `${t("Mostrando")} ${inteiro(linhas.length)} ${t("de")} ${inteiro(total)}, ${t("os de maior valor primeiro")}`
          : t("Os de maior valor primeiro")
      }
    >
      <div className="grid gap-4">
        <Visoes
          valor={motivo}
          aoMudar={setEscolhido}
          opcoes={comGente.map((x) => ({
            id: x.motivo,
            rotulo: `${t(TEXTOS[x.motivo].rotulo)} (${inteiro(x.leads)})`,
          }))}
        />
        <p className="rounded-xl bg-primary/10 px-4 py-3 text-sm font-medium">
          {t(TEXTOS[motivo].acao)}
        </p>
        <ul className="grid gap-2 xl:grid-cols-2">
          {linhas.map((l) => (
            <li key={l.leadId} className="min-w-0">
              {comLink && l.contatoId ? (
                <Link
                  href={`/app/contacts/${l.contatoId}`}
                  className={`${caixa} transition-colors hover:border-primary/50 hover:bg-secondary/50`}
                >
                  {conteudo(l)}
                </Link>
              ) : (
                <div className={caixa}>{conteudo(l)}</div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </Painel>
  );
}
