"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { ClientesCRM } from "@/components/clientes/ClientesCRM";
import { LixeiraDoCRM } from "@/components/clientes/LixeiraDoCRM";
import { CrmSimples } from "@/components/crm-simples/CrmSimples";
import { ListasDeClientes } from "@/components/listas/ListasDeClientes";
import { VendasCRM } from "@/components/vendas/VendasCRM";
import { useActiveOrg } from "@/hooks/auth/AuthProvider";
import { usePlanoAbre } from "@/hooks/auth/usePlano";
import { useModeloDeCrm } from "@/hooks/crm/useModeloDeCrm";
import { useT } from "@/hooks/i18n/useT";
import { ROLE_RANK } from "@/lib/auth/types";
import { cn } from "@/lib/utils";

const VISOES = ["oportunidades", "vendas", "clientes", "listas", "lixeira"] as const;
type Visao = (typeof VISOES)[number];

/**
 * A página CRM: três visões do mesmo negócio, nesta ordem — e abre SEMPRE em Oportunidades.
 *  - Oportunidades: os negócios de cada funil/campanha, em quadro ou lista.
 *  - Vendas: os pagamentos e as parcelas.
 *  - Clientes: as pessoas (o lead é o cliente), com o ciclo de vida.
 *  - Lixeira: os clientes excluídos nos últimos 7 dias (restaurar ou apagar de vez).
 * Cada visão tem as próprias visualizações salvas, filtros e colunas (o motor das Tarefas).
 *
 * Empresa com o CRM SIMPLES (escolha da agência, `lib/crm/modelo.ts`) vê outra página: só clientes
 * e as vendas de cada um.
 */
export function PaginaDoCRM() {
  return useModeloDeCrm().tipo === "simples" ? <CrmSimples /> : <CrmCompleto />;
}

function CrmCompleto() {
  const t = useT();
  const caminho = usePathname();
  const parametros = useSearchParams();
  const org = useActiveOrg();
  const role = org?.role ?? "viewer";
  const daEquipe = ROLE_RANK[role] >= ROLE_RANK.agent;
  const { recursos } = useModeloDeCrm();
  const podeVerVendas = daEquipe && recursos.vendas;

  const planoTemAutomacoes = usePlanoAbre("/app/automacoes");
  const podeVerListas = ROLE_RANK[role] >= ROLE_RANK.manager && planoTemAutomacoes;

  const pedida = parametros.get("visao");
  const visao: Visao =
    VISOES.find(
      (v) => v === pedida && (v !== "vendas" || podeVerVendas) && (v !== "lixeira" || daEquipe) &&
        (v !== "listas" || podeVerListas),
    ) ?? "oportunidades";

  const abas: Array<{ id: Visao; rotulo: string }> = [
    { id: "oportunidades", rotulo: t("Oportunidades") },
    ...(podeVerVendas ? [{ id: "vendas" as const, rotulo: t("Vendas") }] : []),
    { id: "clientes", rotulo: t("Clientes") },
    ...(podeVerListas ? [{ id: "listas" as const, rotulo: t("Listas") }] : []),
    ...(daEquipe ? [{ id: "lixeira" as const, rotulo: t("Lixeira") }] : []),
  ];

  return (
    <div className="grid grid-cols-1 gap-4">
      <nav
        role="tablist"
        aria-label={t("CRM")}
        className="sticky top-0 z-30 -mx-1 flex [scrollbar-width:none] items-center gap-1 overflow-x-auto border-b bg-background px-1 [&::-webkit-scrollbar]:hidden"
      >
        <span className="mr-3 text-sm font-bold tracking-wide text-foreground uppercase">
          {t("CRM")}
        </span>
        {abas.map((a) => (
          <Link
            key={a.id}
            role="tab"
            aria-selected={visao === a.id}
            // Cada visão tem os próprios funis e abas: trocar de visão limpa o resto da URL.
            href={a.id === "oportunidades" ? caminho : `${caminho}?visao=${a.id}`}
            replace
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
        {visao === "oportunidades" ? (
          <ClientesCRM key="oportunidades" modo="oportunidades" />
        ) : null}
        {visao === "vendas" ? <VendasCRM key="vendas" /> : null}
        {visao === "clientes" ? <ClientesCRM key="clientes" modo="clientes" /> : null}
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
