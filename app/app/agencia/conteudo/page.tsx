import type { Metadata } from "next";

import { ConteudoDaAgencia } from "@/components/agencia/ConteudoDaAgencia";
import { PaginaDaAgencia } from "@/components/agencia/PaginaDaAgencia";
import { clienteDaUrl, dadosDaPagina } from "@/lib/agencia/pagina";
import { PencilSimple } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modo agência · Conteúdo" };

/** MODO AGÊNCIA · Conteúdo: a Produção de conteúdo de cada cliente, com troca rápida de tela e de cliente. */
export default async function ConteudoDaAgenciaPage({
  searchParams,
}: {
  searchParams: Promise<{ tela?: string | string[]; cliente?: string | string[] }>;
}) {
  const [{ clientes, seletor }, { tela, cliente }] = await Promise.all([
    dadosDaPagina(),
    searchParams,
  ]);
  return (
    <PaginaDaAgencia
      tom="pink"
      icone={<PencilSimple weight="duotone" aria-hidden />}
      titulo="Conteúdo"
      descricao="A produção de conteúdo de cada cliente, da ideia ao resultado."
      seletor={seletor}
    >
      <ConteudoDaAgencia
        clientes={clientes}
        inicial={cliente === "todos" ? cliente : clienteDaUrl(cliente, clientes)}
        telaInicial={typeof tela === "string" ? tela : undefined}
      />
    </PaginaDaAgencia>
  );
}
