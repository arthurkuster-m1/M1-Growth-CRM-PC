import "server-only";

import { redirect } from "next/navigation";

import { clientesDaAgencia, clientesSelecionados } from "@/lib/agencia/acesso";
import type { ClienteDasTarefas } from "@/lib/agencia/tarefas";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";

const FUSO_PADRAO = "America/Sao_Paulo";

/** O que toda página do Modo agência precisa: quem é a pessoa, os clientes dela e os que ela escolheu ver agora. */
export async function dadosDaPagina() {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) redirect("/app");
  const todos = await clientesDaAgencia(user);
  if (todos.length === 0) redirect("/403");
  const escolhidos = await clientesSelecionados(todos);
  const clientes = escolhidos.map((c) => ({
    id: c.id,
    name: c.name,
    cor: c.cor,
    logo_url: c.logo_url,
    membro: c.role !== "plataforma",
  }));
  return {
    user,
    org,
    clientes,
    seletor: {
      clientes: todos.map((c) => ({ id: c.id, name: c.name, cor: c.cor })),
      selecionados: escolhidos.length === todos.length ? [] : escolhidos.map((c) => c.id),
    },
    contexto: {
      clientes: clientes satisfies ClienteDasTarefas[],
      fuso: user.timezone || FUSO_PADRAO,
      agoraIso: new Date().toISOString(),
      usuarioId: user.id,
    },
  };
}

/** O `?cliente=` da URL, quando é mesmo um dos que estão na tela. */
export const clienteDaUrl = (
  pedido: string | string[] | undefined,
  clientes: readonly { id: string }[],
): string | undefined =>
  typeof pedido === "string" && clientes.some((c) => c.id === pedido) ? pedido : undefined;
