import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { Equipe } from "@/components/vendas/treino/Equipe";
import { UsersThree } from "@/lib/ui/icons";
import { exigirVendedor } from "@/lib/vendas/pagina";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Equipe · Vendas" };

export default async function EquipePage() {
  const { gerente } = await exigirVendedor();
  if (!gerente) redirect("/403");
  return (
    <PaginaDeMarketing
      larga
      tom="green"
      icone={<UsersThree weight="duotone" aria-hidden />}
      superior="Vendas"
      titulo="Equipe"
      descricao="Quem está treinando, quanto acerta e onde precisa de ajuda."
    >
      <Equipe />
    </PaginaDeMarketing>
  );
}
