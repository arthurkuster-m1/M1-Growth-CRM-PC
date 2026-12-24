import type { Metadata } from "next";

import { PaginaDaAgencia } from "@/components/agencia/PaginaDaAgencia";
import { TelaDeTarefas } from "@/components/agencia/tarefas/TelaDeTarefas";
import { clienteDaUrl, dadosDaPagina } from "@/lib/agencia/pagina";
import { ListChecks } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modo agência · Tarefas" };

/** MODO AGÊNCIA · Tarefas: as de todos os clientes num banco só, e a tabela completa de cada um a um toque. */
export default async function TarefasDaAgenciaPage({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string | string[] }>;
}) {
  const [{ clientes, seletor, contexto }, { cliente }] = await Promise.all([
    dadosDaPagina(),
    searchParams,
  ]);
  return (
    <PaginaDaAgencia
      tom="green"
      icone={<ListChecks weight="duotone" aria-hidden />}
      titulo="Tarefas"
      descricao="As tarefas de todos os clientes num lugar só. O que muda aqui muda na tela do cliente."
      seletor={seletor}
    >
      <TelaDeTarefas contexto={contexto} clienteInicial={clienteDaUrl(cliente, clientes)} />
    </PaginaDaAgencia>
  );
}
