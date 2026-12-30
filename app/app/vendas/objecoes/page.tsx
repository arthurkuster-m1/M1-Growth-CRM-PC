import type { Metadata } from "next";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { BancoDeObjecoes } from "@/components/vendas/treino/BancoDeObjecoes";
import { exigirVendedor } from "@/lib/vendas/pagina";
import { ChatsCircle } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Objeções · Vendas" };

export default async function ObjecoesPage() {
  await exigirVendedor();
  return (
    <PaginaDeMarketing
      larga
      tom="green"
      icone={<ChatsCircle weight="duotone" aria-hidden />}
      superior="Vendas"
      titulo="Objeções"
      descricao="O que o cliente fala para não comprar e o que responder em cada caso."
    >
      <BancoDeObjecoes />
    </PaginaDeMarketing>
  );
}
