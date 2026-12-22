/** POST /api/v1/marketing/conteudo/contas/atualizar — lê agora as contas da empresa (manager+). */
import { ok } from "@/lib/api/wrappers";
import { COLUNAS_DA_CONTA, lerConta, type ContaParaLer } from "@/lib/conteudo/posts-servidor";
import { autorizarConteudo, erroDoConteudo } from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
const POSTS_POR_CONTA = 60;
/** Clicar de novo logo em seguida não gasta a cota da rede à toa. */
const DESCANSO_MS = 60_000;

export async function POST(): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("conteudo_contas")
    .select(COLUNAS_DA_CONTA)
    .eq("organization_id", a.orgId)
    .limit(10);
  if (error) return erroDoConteudo(a, error, "Erro ao atualizar os posts.");
  let falhas = 0;
  for (const conta of (data ?? []) as unknown as ContaParaLer[]) {
    const ultima = conta.ultima_leitura ? new Date(conta.ultima_leitura).getTime() : 0;
    if (Date.now() - ultima < DESCANSO_MS) continue;
    if ((await lerConta(admin, conta, POSTS_POR_CONTA)).erro) falhas += 1;
  }
  return ok({ contas: (data ?? []).length, falhas }, { requestId: a.requestId });
}
