import type { Metadata } from "next";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { Metodos } from "@/components/vendas/treino/Metodos";
import { BookOpen } from "@/lib/ui/icons";
import { exigirVendedor } from "@/lib/vendas/pagina";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Métodos · Vendas" };

export default async function MetodosPage({
  searchParams,
}: {
  searchParams: Promise<{ licao?: string }>;
}) {
  await exigirVendedor();
  const { licao } = await searchParams;
  return (
    <PaginaDeMarketing
      larga
      tom="orange"
      icone={<BookOpen weight="duotone" aria-hidden />}
      superior="Vendas"
      titulo="Métodos"
      descricao="SPIN, CLOSER, Sandler e Challenger em lições curtas, com fala e exercício."
    >
      <Metodos key={licao} inicial={licao} />
    </PaginaDeMarketing>
  );
}
