import type { Metadata } from "next";

import { CampanhasDeTodos } from "@/components/agencia/CampanhasDeTodos";
import { JanelaDaCampanha } from "@/components/agencia/JanelaDaCampanha";
import { OrigemDosLeads } from "@/components/agencia/OrigemDosLeads";
import { PaginaDaAgencia } from "@/components/agencia/PaginaDaAgencia";
import { QuadroPorCliente } from "@/components/agencia/QuadroPorCliente";
import { origemDosLeads } from "@/lib/agencia/campanhas";
import { clienteDaUrl, dadosDaPagina } from "@/lib/agencia/pagina";
import { createAdminClient } from "@/lib/supabase/admin";
import { Megaphone } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modo agência · Campanhas" };

/**
 * MODO AGÊNCIA · Campanhas: primeiro o resumo de todos os clientes; depois, a MESMA página de Campanhas de cada um,
 * com as visualizações, propriedades e edição que ela tem.
 */
export default async function CampanhasDaAgenciaPage({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string | string[] }>;
}) {
  const [{ clientes, seletor }, { cliente }] = await Promise.all([dadosDaPagina(), searchParams]);
  const { data: orgs } = await createAdminClient()
    .from("organizations")
    .select("id, settings")
    .in(
      "id",
      clientes.map((c) => c.id),
    );
  const origemDe = new Map((orgs ?? []).map((o) => [o.id, origemDosLeads(o.settings)]));

  return (
    <PaginaDaAgencia
      tom="blue"
      icone={<Megaphone weight="duotone" aria-hidden />}
      titulo="Campanhas"
      descricao="As campanhas ativas de todos os clientes. Escolha um para ver a tabela completa dele."
      seletor={seletor}
    >
      <QuadroPorCliente
        clientes={clientes}
        inicial={cliente === "todos" ? cliente : clienteDaUrl(cliente, clientes)}
        caminho="/app/marketing/geracao-de-demanda"
        titulo="Campanhas"
        resumo={{ rotulo: "Resumo", conteudo: <CampanhasDeTodos clientes={clientes} /> }}
        acoes={Object.fromEntries(
          clientes.map((c) => [
            c.id,
            <OrigemDosLeads
              key={c.id}
              clienteId={c.id}
              nome={c.name}
              origem={origemDe.get(c.id) ?? "crm"}
            />,
          ]),
        )}
      />
      <JanelaDaCampanha nomes={Object.fromEntries(clientes.map((c) => [c.id, c.name]))} />
    </PaginaDaAgencia>
  );
}
