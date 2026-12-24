/**
 * GET /api/v1/agencia/equipe  quem pode receber tarefa em cada cliente (id do cliente → pessoas).
 * O service role só entra depois de `autorizarAgencia`, e o recorte é a lista de clientes da pessoa.
 */
import { autorizarAgencia } from "@/lib/agencia/rota-da-agencia";
import { fail, ok } from "@/lib/api/wrappers";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const a = await autorizarAgencia();
  if (!a.ok) return a.response;
  const db = createAdminClient();
  const { data, error } = await db
    .from("user_organizations")
    .select("user_id, organization_id")
    .in("organization_id", a.ids)
    .is("revoked_at", null)
    .neq("role", "viewer")
    .limit(1000);
  if (error) {
    return fail("internal_error", "Erro ao ler a equipe.", 500, { requestId: a.requestId });
  }
  const linhas = (data ?? []) as Array<{ user_id: string; organization_id: string }>;
  const nomes = new Map(
    await Promise.all(
      [...new Set(linhas.map((l) => l.user_id))].map(async (id) => {
        const { data: u } = await db.auth.admin.getUserById(id);
        const nome = (u?.user?.user_metadata?.full_name as string | undefined)?.trim();
        return [id, nome || "Sem nome"] as const;
      }),
    ),
  );
  const equipe: Record<string, Array<{ id: string; nome: string }>> = {};
  for (const l of linhas) {
    (equipe[l.organization_id] ??= []).push({ id: l.user_id, nome: nomes.get(l.user_id)! });
  }
  for (const pessoas of Object.values(equipe)) {
    pessoas.sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
  }
  return ok({ equipe }, { requestId: a.requestId });
}
