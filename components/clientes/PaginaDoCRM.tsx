"use client";

import Link from "next/link";
import { redirect, usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { ClientesCRM } from "@/components/clientes/ClientesCRM";
import { LixeiraDoCRM } from "@/components/clientes/LixeiraDoCRM";
import { CrmSimples } from "@/components/crm-simples/CrmSimples";
import { ListasDeClientes } from "@/components/listas/ListasDeClientes";
import { VendasCRM } from "@/components/vendas/VendasCRM";
import { useActiveOrg } from "@/hooks/auth/AuthProvider";
import { usePlanoAbre } from "@/hooks/auth/usePlano";
import { usePodeVerFinancas } from "@/hooks/auth/usePodeVerFinancas";
import { useModeloDeCrm } from "@/hooks/crm/useModeloDeCrm";
import { useT } from "@/hooks/i18n/useT";
import { ROLE_RANK } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

const VISOES = ["oportunidades", "vendas", "clientes", "listas", "lixeira"] as const;
type Visao = (typeof VISOES)[number] | (typeof VISOES_DA_UNICA)[number];

/** Com a lista única ligada: a tela de Oportunidades mora em "Avançado", e Clientes abre primeiro. */
const VISOES_DA_UNICA = ["clientes", "vendas", "listas", "avancado", "lixeira"] as const;

/**
 * A página CRM: três visões do mesmo negócio, nesta ordem — e abre SEMPRE em Oportunidades.
 *  - Oportunidades: os negócios de cada funil/campanha, em quadro ou lista.
 *  - Vendas: os pagamentos e as parcelas. Quem entra nas Finanças vai para Financeiro › Clientes.
 *  - Clientes: as pessoas (o lead é o cliente), com o ciclo de vida.
 *  - Lixeira: os clientes excluídos nos últimos 7 dias (restaurar ou apagar de vez).
 * Cada visão tem as próprias visualizações salvas, filtros e colunas (o motor das Tarefas).
 *
 * Empresa com a LISTA ÚNICA ligada (`lista_unica`) vê Clientes primeiro — uma linha por pessoa, já com
 * o negócio atual — e as Oportunidades completas em "Avançado", aba que a agência pode desligar.
 *
 * Empresa com o CRM SIMPLES (escolha da agência, `lib/crm/modelo.ts`) vê outra página: só clientes
 * e as vendas de cada um.
 *
 * Empresa no plano ESSENCIAL vê a mesma tabela da lista única, com as Vendas (ela não tem Finanças) e
 * sem Avançado nem Listas, seja qual for o tipo de CRM escolhido.
 */
export function PaginaDoCRM() {
  const essencial = useActiveOrg()?.plano === "essencial";
  const { tipo } = useModeloDeCrm();
  return tipo === "simples" && !essencial ? <CrmSimples /> : <CrmCompleto />;
}

const CLIENTES_DO_FINANCEIRO = "/app/financas/clientes";

/** Link antigo para as vendas do CRM: vai direto para o lugar novo. */
function LevarAoFinanceiro(): null {
  redirect(CLIENTES_DO_FINANCEIRO);
}

function CrmCompleto() {
  const t = useT();
  const caminho = usePathname();
  const parametros = useSearchParams();
  const org = useActiveOrg();
  const role = org?.role ?? "viewer";
  const daEquipe = ROLE_RANK[role] >= ROLE_RANK.agent;
  const { recursos, lista_unica: listaUnica } = useModeloDeCrm();
  const essencial = org?.plano === "essencial";
  const unica = essencial || listaUnica;
  const temAvancado = recursos.avancado && !essencial;
  const podeVerVendas = daEquipe && recursos.vendas;

  // As vendas se gerem no Financeiro. Quem não entra lá (a equipe de atendimento) consulta por aqui.
  const vendasNoFinanceiro = usePodeVerFinancas();
  const planoTemAutomacoes = usePlanoAbre("/app/automacoes");
  const podeVerListas = ROLE_RANK[role] >= ROLE_RANK.manager && planoTemAutomacoes;

  const pedida = parametros.get("visao");
  const visoes: readonly Visao[] = unica ? VISOES_DA_UNICA : VISOES;
  const inicial = visoes[0]!;
  // Um link antigo para as Oportunidades continua chegando nelas, agora em "Avançado". Com essa aba
  // desligada pela agência, ele abre a lista de clientes, que entende os mesmos filtros (`?funil=`).
  const alvo = unica && pedida === "oportunidades" ? "avancado" : pedida;
  const visao: Visao =
    visoes.find(
      (v) =>
        v === alvo &&
        (v !== "vendas" || podeVerVendas) &&
        (v !== "avancado" || temAvancado) &&
        (v !== "lixeira" || daEquipe) &&
        (v !== "listas" || podeVerListas),
    ) ?? inicial;

  const rotulos: Record<Visao, string> = {
    oportunidades: t("Oportunidades"),
    vendas: t("Vendas"),
    clientes: t("Clientes"),
    avancado: t("Avançado"),
    listas: t("Listas"),
    lixeira: t("Lixeira"),
  };
  const abas = visoes
    .filter(
      (v) =>
        (v !== "vendas" || podeVerVendas) &&
        (v !== "avancado" || temAvancado) &&
        (v !== "lixeira" || daEquipe) &&
        (v !== "listas" || podeVerListas),
    )
    .map((id) => ({ id, rotulo: rotulos[id] }));

  return (
    <div className="grid grid-cols-1 gap-4">
      <nav
        role="tablist"
        aria-label={t("CRM")}
        className="sticky top-0 z-30 -mx-1 flex [scrollbar-width:none] items-center gap-1 overflow-x-auto border-b bg-background px-1 [&::-webkit-scrollbar]:hidden"
      >
        {essencial ? null : (
          <span className="mr-3 text-sm font-bold tracking-wide text-foreground uppercase">
            {t("CRM")}
          </span>
        )}
        {abas.map((a) => (
          <Link
            key={a.id}
            role="tab"
            aria-selected={visao === a.id}
            // Cada visão tem os próprios funis e abas: trocar de visão limpa o resto da URL.
            href={
              a.id === "vendas" && vendasNoFinanceiro
                ? CLIENTES_DO_FINANCEIRO
                : a.id === inicial
                  ? caminho
                  : `${caminho}?visao=${a.id}`
            }
            replace={!(a.id === "vendas" && vendasNoFinanceiro)}
            scroll={false}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
              visao === a.id
                ? "border-primary font-bold text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {a.rotulo}
          </Link>
        ))}
      </nav>

      <Suspense fallback={null}>
        {visao === "oportunidades" || visao === "avancado" ? (
          <ClientesCRM key="oportunidades" modo="oportunidades" />
        ) : null}
        {visao === "vendas" ? (
          vendasNoFinanceiro ? (
            <LevarAoFinanceiro />
          ) : (
            <VendasCRM key="vendas" />
          )
        ) : null}
        {visao === "clientes" ? (
          <ClientesCRM
            key={unica ? "clientes-unica" : "clientes"}
            modo={unica ? "unica" : "clientes"}
          />
        ) : null}
        {visao === "listas" ? (
          <section className="overflow-hidden rounded-2xl border bg-card">
            <ListasDeClientes />
          </section>
        ) : null}
        {visao === "lixeira" ? <LixeiraDoCRM key="lixeira" /> : null}
      </Suspense>
    </div>
  );
}
