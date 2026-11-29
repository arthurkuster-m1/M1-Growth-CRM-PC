import { notFound } from "next/navigation";

import { loadAuthUser } from "@/lib/auth/server";
import { listarChaves, listarClientes } from "@/lib/ia-da-agencia/servidor";

import { PainelDaIaDaAgencia } from "./_painel";

export const metadata = { title: "IA da agência" };
export const dynamic = "force-dynamic";

/** As chaves de IA da agência e qual cliente usa cada uma. A chave nunca chega à tela: só os 4 últimos dígitos. */
export default async function Page() {
  const usuario = await loadAuthUser();
  if (!usuario?.is_platform_admin) notFound();
  const [chaves, clientes] = await Promise.all([listarChaves(), listarClientes()]);
  return <PainelDaIaDaAgencia chavesIniciais={chaves} clientesIniciais={clientes} />;
}
