import type { Metadata } from "next";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { Treino } from "@/components/vendas/treino/Treino";
import { exigirVendedor } from "@/lib/vendas/pagina";
import { Cards } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Treino · Vendas" };

export default async function TreinoPage() {
  await exigirVendedor();
  return (
    <PaginaDeMarketing
      larga
      tom="blue"
      icone={<Cards weight="duotone" aria-hidden />}
      superior="Vendas"
      titulo="Treino"
      descricao="Poucos minutos por dia. O que você erra volta antes."
    >
      <Treino />
    </PaginaDeMarketing>
  );
}
