import type { Metadata } from "next";

import { Clientes } from "@/components/financas/telas/Clientes";

export const metadata: Metadata = { title: "Finanças · Clientes" };

export default function Pagina() {
  return <Clientes />;
}
