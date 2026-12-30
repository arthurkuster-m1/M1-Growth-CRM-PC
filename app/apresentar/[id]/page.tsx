import type { Metadata } from "next";

import { TelaDoCliente } from "@/components/vendas/apresentacao/TelaDoCliente";

/** A aba compartilhada na chamada. Fica fora de `/app` de propósito: sem menu, avisos nem dados de ninguém. */
export const metadata: Metadata = { title: { absolute: "Apresentação" } };

export default async function PaginaDaApresentacao({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return <TelaDoCliente reuniao={(await params).id} />;
}
