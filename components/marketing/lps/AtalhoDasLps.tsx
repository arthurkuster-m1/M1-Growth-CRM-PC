"use client";

import { AtalhoEmDestaque } from "@/components/marketing/PaginaDeMarketing";
import { ENDERECO_DAS_LPS } from "@/components/marketing/lps/comum";
import { useVerComoCliente } from "@/hooks/marketing/useVerComoCliente";
import { Globe } from "@/lib/ui/icons";

/** A porta das landing pages dentro de Posicionamento. Interna da agência: o cliente não vê. */
export function AtalhoDasLps() {
  const verComoCliente = useVerComoCliente();
  if (verComoCliente.ativo) return null;
  return (
    <AtalhoEmDestaque
      href={ENDERECO_DAS_LPS}
      titulo="Landing pages"
      descricao="Todas as páginas num lugar só: resultados, planejamento, anotações e prompts. Só a agência vê."
      icone={<Globe weight="duotone" />}
      tom="orange"
    />
  );
}
