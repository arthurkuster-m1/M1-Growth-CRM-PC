import type { Metadata } from "next";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { Tecnicas } from "@/components/vendas/treino/Tecnicas";
import { Lightning } from "@/lib/ui/icons";
import { exigirVendedor } from "@/lib/vendas/pagina";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Técnicas · Vendas" };

export default async function TecnicasPage({
  searchParams,
}: {
  searchParams: Promise<{ tecnica?: string }>;
}) {
  await exigirVendedor();
  const { tecnica } = await searchParams;
  return (
    <PaginaDeMarketing
      larga
      tom="orange"
      icone={<Lightning weight="duotone" aria-hidden />}
      superior="Vendas"
      titulo="Técnicas"
      descricao="Uma jogada para cada momento da conversa, com a fala pronta."
    >
      <Tecnicas key={tecnica} inicial={tecnica} />
    </PaginaDeMarketing>
  );
}
