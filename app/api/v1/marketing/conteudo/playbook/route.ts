/**
 * GET /api/v1/marketing/conteudo/playbook — linhas, ganchos, formatos e metas. O cliente só
 *     recebe algo quando a agência liga "o cliente vê", e nunca os ganchos.
 * PUT /api/v1/marketing/conteudo/playbook — formatos, metas e o que o cliente vê (manager+).
 */
import { type NextRequest } from "next/server";

import { emBranco } from "@/lib/anotacoes/documento";
import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  COLUNAS_DA_LINHA,
  COLUNAS_DO_GANCHO,
  edicaoDoPlaybookSchema,
  importarDasTabelas,
  lerPlaybook,
  tabelasDoDocumento,
  totalDaImportacao,
} from "@/lib/conteudo/playbook";
import {
  autorizarConteudo,
  playbookAntigo,
  dadosInvalidos,
  erroDoConteudo,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const a = await autorizarConteudo("viewer", false);
  if (!a.ok) return a.response;
  const { data: linha, error } = await a.supabase
    .from("conteudo_playbook")
    .select("visivel, formatos, metas")
    .eq("organization_id", a.orgId)
    .maybeSingle();
  if (error) return erroDoConteudo(a, error, "Erro ao carregar o Playbook.");
  const playbook = lerPlaybook(linha);
  const nada = { playbook, linhas: [], ganchos: [], usos: [], antigo: null, tem_antigo: false };
  if (!a.podeEditar && !playbook.visivel) {
    return ok(
      { ...nada, playbook: lerPlaybook(null), pode_editar: false },
      { requestId: a.requestId },
    );
  }
  const linhas = await a.supabase
    .from("conteudo_linhas")
    .select(COLUNAS_DA_LINHA)
    .eq("organization_id", a.orgId)
    .order("position", { ascending: true })
    .limit(500);
  if (linhas.error) return erroDoConteudo(a, linhas.error, "Erro ao carregar o Playbook.");
  const doBanco = (linhas.data ?? []).map((l) => ({ ...l, position: Number(l.position) }));
  if (!a.podeEditar)
    return ok({ ...nada, linhas: doBanco, pode_editar: false }, { requestId: a.requestId });

  const [ganchos, usos, blocos] = await Promise.all([
    a.supabase
      .from("conteudo_ganchos")
      .select(COLUNAS_DO_GANCHO)
      .eq("organization_id", a.orgId)
      .order("position", { ascending: true })
      .limit(1000),
    a.supabase
      .from("conteudo_pecas")
      .select("id, gancho_id")
      .eq("organization_id", a.orgId)
      .not("gancho_id", "is", null)
      .limit(1000),
    playbookAntigo(a),
  ]);
  const erro = ganchos.error ?? usos.error;
  if (erro) return erroDoConteudo(a, erro, "Erro ao carregar o Playbook.");
  const antigo = importarDasTabelas(tabelasDoDocumento(blocos));
  return ok(
    {
      playbook,
      linhas: doBanco,
      ganchos: (ganchos.data ?? []).map((g) => ({ ...g, position: Number(g.position) })),
      usos: (usos.data ?? []).map((u) => ({ peca_id: u.id, gancho_id: u.gancho_id })),
      antigo: totalDaImportacao(antigo) > 0 ? antigo : null,
      tem_antigo: !emBranco(blocos),
      pode_editar: true,
    },
    { requestId: a.requestId },
  );
}

export async function PUT(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const corpo = edicaoDoPlaybookSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const { error } = await a.supabase
    .from("conteudo_playbook")
    .upsert({ organization_id: a.orgId, ...corpo.data }, { onConflict: "organization_id" });
  if (error) return erroDoConteudo(a, error, "Erro ao salvar o Playbook.");
  await audit({
    action: "conteudo_playbook.updated",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_playbook",
    resourceId: a.orgId,
    metadata: {
      campos: Object.keys(corpo.data),
      ...(corpo.data.visivel === undefined ? {} : { visivel: corpo.data.visivel }),
    },
    requestId: a.requestId,
  });
  return ok({ salvo: true }, { requestId: a.requestId });
}
