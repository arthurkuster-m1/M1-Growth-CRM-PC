import type { Metadata } from "next";

import { CronogramaDaAgencia } from "@/components/agencia/CronogramaDaAgencia";
import { PaginaDaAgencia } from "@/components/agencia/PaginaDaAgencia";
import { clienteDaUrl, dadosDaPagina } from "@/lib/agencia/pagina";
import { CalendarBlank } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modo agência · Cronograma" };

/**
 * MODO AGÊNCIA · Cronograma e tarefas da semana de todos os clientes: escolhe o cliente e edita no lugar (metas, ações,
 * tarefas da semana e a autoavaliação da semana).
 */
export default async function CronogramaDaAgenciaPage({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string | string[] }>;
}) {
  const [{ org, clientes, seletor }, { cliente }] = await Promise.all([
    dadosDaPagina(),
    searchParams,
  ]);
  return (
    <PaginaDaAgencia
      tom="orange"
      icone={<CalendarBlank weight="duotone" aria-hidden />}
      titulo="Cronograma e tarefas da semana"
      descricao="O planejamento semanal de cada cliente: escolha o cliente e edite no lugar."
      seletor={seletor}
    >
      <CronogramaDaAgencia
        clientes={clientes}
        inicial={clienteDaUrl(cliente, clientes) ?? org.orgId}
      />
    </PaginaDaAgencia>
  );
}
