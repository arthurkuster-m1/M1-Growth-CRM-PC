/** As peças que as rotas das listas repetem: porta, validação e gravação dos contatos. */
import { randomUUID } from "node:crypto";

import { z } from "zod";

import { fail } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const MAX_CONTATOS_POR_VEZ = 2000;
export const contatosSchema = z.array(z.string().uuid()).min(1).max(MAX_CONTATOS_POR_VEZ);
export const nomeDaListaSchema = z.string().trim().min(1).max(120);

/** Gerente em diante; escrita também recusa o suporte em modo leitura. */
export async function portaDasListas(escreve: boolean) {
  const requestId = randomUUID();
  if (escreve) {
    const negado = await requireSupportWrite();
    if (negado) return { ok: false as const, response: negado };
  }
  const authz = await requireRole("manager", { requestId, resource: "automation_rules" });
  if (!authz.ok) return { ok: false as const, response: authz.response };
  return {
    ok: true as const,
    requestId,
    org: authz.org.orgId,
    userId: authz.user.id,
    db: createAdminClient(),
  };
}

export function falhaDasListas(e: unknown, requestId: string) {
  logger.error("[listas] falhou", { requestId, error: e instanceof Error ? e.message : String(e) });
  return fail(
    "internal_error",
    "Não foi possível agora. Se as listas nunca abriram, falta aplicar a atualização do banco (0743).",
    500,
    { requestId },
  );
}

/** Põe na lista só quem é da empresa; devolve quantos entraram (quem já estava não conta). */
export async function adicionarNaLista(
  db: ReturnType<typeof createAdminClient>,
  org: string,
  listaId: string,
  ids: readonly string[],
): Promise<number> {
  let entraram = 0;
  const unicos = [...new Set(ids)];
  for (let i = 0; i < unicos.length; i += 100) {
    const daEmpresa = await db
      .from("contacts")
      .select("id")
      .eq("organization_id", org)
      .in("id", unicos.slice(i, i + 100));
    if (daEmpresa.error) throw new Error(daEmpresa.error.message);
    if (!daEmpresa.data?.length) continue;
    const r = await db
      .from("crm_listas_contatos")
      .upsert(
        daEmpresa.data.map((c) => ({
          organization_id: org,
          lista_id: listaId,
          contact_id: c.id as string,
        })),
        { onConflict: "lista_id,contact_id", ignoreDuplicates: true },
      )
      .select("contact_id");
    if (r.error) throw new Error(r.error.message);
    entraram += r.data?.length ?? 0;
  }
  return entraram;
}
