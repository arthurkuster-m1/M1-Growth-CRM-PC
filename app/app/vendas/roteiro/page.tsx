import type { Metadata } from "next";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { Roteiro } from "@/components/vendas/treino/Roteiro";
import { exigirVendedor } from "@/lib/vendas/pagina";
import { Microphone } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Roteiro · Vendas" };

export default async function RoteiroPage() {
  const { gerente } = await exigirVendedor();
  return (
    <PaginaDeMarketing
      larga
      tom="purple"
      icone={<Microphone weight="duotone" aria-hidden />}
      superior="Vendas"
      titulo="Roteiro"
      descricao="As falas da empresa, para ler, adaptar e decorar."
    >
      <Roteiro podeEditar={gerente} />
    </PaginaDeMarketing>
  );
}
