import type { Metadata } from "next";

import { PaginaDaAgencia } from "@/components/agencia/PaginaDaAgencia";
import { PlacarDaAgencia } from "@/components/agencia/PlacarDaAgencia";
import { dadosDaPagina } from "@/lib/agencia/pagina";
import { Target } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modo agência · Placar" };

/** MODO AGÊNCIA · O placar da semana: meta e resultado de cada cliente. O cliente não tem esta tela. */
export default async function PlacarDaAgenciaPage() {
  const { clientes, seletor } = await dadosDaPagina();
  return (
    <PaginaDaAgencia
      tom="blue"
      icone={<Target weight="duotone" aria-hidden />}
      titulo="Placar da semana"
      descricao="A meta e o resultado de cada cliente. Só a agência vê."
      seletor={seletor}
    >
      <PlacarDaAgencia clientes={clientes} />
    </PaginaDaAgencia>
  );
}
