import type { Metadata } from "next";

import { DashboardsDaAgencia } from "@/components/agencia/DashboardsDaAgencia";
import { PaginaDaAgencia } from "@/components/agencia/PaginaDaAgencia";
import { clienteDaUrl, dadosDaPagina } from "@/lib/agencia/pagina";
import { ChartLineUp } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modo agência · Dashboards" };

/** MODO AGÊNCIA · Dashboards de qualquer cliente, com troca rápida entre eles. */
export default async function DashboardsDaAgenciaPage({
  searchParams,
}: {
  searchParams: Promise<{ painel?: string; cliente?: string | string[] }>;
}) {
  const [{ org, clientes, seletor }, { painel, cliente }] = await Promise.all([
    dadosDaPagina(),
    searchParams,
  ]);
  return (
    <PaginaDaAgencia
      tom="purple"
      icone={<ChartLineUp weight="duotone" aria-hidden />}
      titulo="Dashboards"
      descricao="Os resultados de cada cliente, sem entrar no perfil dele."
      seletor={seletor}
    >
      <DashboardsDaAgencia
        clientes={clientes}
        inicial={clienteDaUrl(cliente, clientes) ?? org.orgId}
        painelInicial={painel}
      />
    </PaginaDaAgencia>
  );
}
