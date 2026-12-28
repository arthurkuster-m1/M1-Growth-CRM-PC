import { headers } from "next/headers";

import { createAdminClient } from "@/lib/supabase/admin";

import { planoPermite } from "./planos";
import { planoDaOrganizacao } from "./servidor";

/**
 * O plano da empresa barra ESTE pedido de API? O caminho vem do `x-pathname`, que o `proxy.ts` grava
 * em todo pedido (o navegador não consegue trocá-lo). Área aberta aos dois planos nem consulta o
 * banco.
 *
 * Quem chama é `requireRole` e `orgAtivaDaApi` (lib/auth/require-role.ts): por eles passa toda rota
 * com sessão. As páginas são barradas no próprio proxy.
 */
export async function planoBarraEstePedido(orgId: string): Promise<boolean> {
  let caminho: string | null = null;
  try {
    caminho = (await headers()).get("x-pathname");
  } catch {
    return false; // fora de uma requisição (rotina de fundo, teste)
  }
  if (!caminho || planoPermite("essencial", caminho)) return false;
  return !planoPermite(await planoDaOrganizacao(createAdminClient(), orgId), caminho);
}
