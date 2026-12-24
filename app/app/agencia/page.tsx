import type { Metadata } from "next";

import { InicioDaAgencia } from "@/components/agencia/InicioDaAgencia";
import { SeletorDeClientes } from "@/components/agencia/SeletorDeClientes";
import { dadosDaPagina } from "@/lib/agencia/pagina";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Modo agência · Início" };

/** MODO AGÊNCIA · Início: o dia da agência inteira numa tela, com as tarefas de todos os clientes. */
export default async function InicioDaAgenciaPage() {
  const { user, clientes, seletor, contexto } = await dadosDaPagina();
  return (
    <InicioDaAgencia
      nome={(user.full_name?.trim() || user.email).split(/[\s@]/)[0]!}
      contexto={contexto}
      clientes={clientes}
      seletor={<SeletorDeClientes naCapa {...seletor} />}
    />
  );
}
