/**
 * GET    /api/v1/marketing/conteudo/pecas/[id] — a peça com o texto, os criativos e o histórico.
 * PATCH  /api/v1/marketing/conteudo/pecas/[id] — edita (manager+). O conteúdo só muda enquanto a
 *        peça é ideia, rascunho ou ajuste pedido; o planejamento (data, linha…) muda sempre.
 * DELETE /api/v1/marketing/conteudo/pecas/[id] — apaga a peça e o histórico (manager+).
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  CAMPOS_TRAVADOS,
  COM_TEXTO_ABERTO,
  edicaoDaPecaSchema,
  type RegistroDaPeca,
} from "@/lib/conteudo/pecas";
import { lerEtapas } from "@/lib/conteudo/etapas";
import {
  autorizarConteudo,
  carregarPeca,
  dadosInvalidos,
  erroDoConteudo,
  guardarLinhaDaPeca,
  pecaNaoEncontrada,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };
const SALVAM_SOZINHOS = ["blocos", "legenda", "instrucoes", "position"];
const idValido = (id: string) => z.string().uuid().safeParse(id).success;

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const a = await autorizarConteudo("viewer", false);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!idValido(id)) return pecaNaoEncontrada(a);
  const { peca, erro } = await carregarPeca(a, id);
  if (erro) return erroDoConteudo(a, erro, "Erro ao carregar a peça.");
  if (!peca) return pecaNaoEncontrada(a);
  const { data: historico, error } = await a.supabase
    .from("conteudo_pecas_historico")
    .select("id, tipo, versao, comentario, pela_agencia, autor_nome, created_at")
    .eq("organization_id", a.orgId)
    .eq("peca_id", id)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) return erroDoConteudo(a, error, "Erro ao carregar a peça.");
  // O gancho é da organização interna da agência: o cliente não o recebe.
  const { data: usado } = a.podeEditar
    ? await a.supabase
        .from("conteudo_pecas")
        .select("gancho_id")
        .eq("organization_id", a.orgId)
        .eq("id", id)
        .maybeSingle()
    : { data: null };
  // À parte do gancho: num banco sem a 0730 só as marcas faltam, e o resto da peça abre igual.
  const { data: andamento } = a.podeEditar
    ? await a.supabase
        .from("conteudo_pecas")
        .select("etapas, legenda_limite")
        .eq("organization_id", a.orgId)
        .eq("id", id)
        .maybeSingle()
    : { data: null };
  // Também à parte: sem a 0733 só a hora falta.
  const { data: agenda } = a.podeEditar
    ? await a.supabase
        .from("conteudo_pecas")
        .select("hora_prevista")
        .eq("organization_id", a.orgId)
        .eq("id", id)
        .maybeSingle()
    : { data: null };
  return ok(
    {
      peca,
      hora_prevista: agenda?.hora_prevista?.slice(0, 5) ?? null,
      etapas: lerEtapas(andamento?.etapas),
      legenda_limite: andamento?.legenda_limite ?? null,
      gancho_id: usado?.gancho_id ?? null,
      historico: (historico ?? []) as RegistroDaPeca[],
      pode_editar: a.podeEditar,
      org_id: a.orgId,
    },
    { requestId: a.requestId },
  );
}

export async function PATCH(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!idValido(id)) return pecaNaoEncontrada(a);
  const corpo = edicaoDaPecaSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const mexeNoConteudo = CAMPOS_TRAVADOS.some((c) => c in corpo.data);
  let consulta = a.supabase
    .from("conteudo_pecas")
    .update(corpo.data)
    .eq("organization_id", a.orgId)
    .eq("id", id);
  // A trava vai na própria gravação: um envio que chegue no meio não é atropelado.
  if (mexeNoConteudo) consulta = consulta.in("status", [...COM_TEXTO_ABERTO]);
  const { data, error } = await consulta.select("id").maybeSingle();
  if (error) return erroDoConteudo(a, error, "Erro ao salvar a peça.");
  if (!data) {
    const { peca } = await carregarPeca(a, id);
    if (!peca) return pecaNaoEncontrada(a);
    return fail(
      "state_conflict",
      a.t("O texto desta peça está travado. Volte a peça para rascunho para mudar."),
      409,
      { requestId: a.requestId },
    );
  }
  await guardarLinhaDaPeca(a, corpo.data.linha_editorial);
  // O texto salva sozinho a cada pausa, e a ordem muda a cada arraste: não enchem a auditoria.
  const auditaveis = Object.keys(corpo.data).filter((c) => !SALVAM_SOZINHOS.includes(c));
  if (auditaveis.length > 0) {
    await audit({
      action: "conteudo_peca.updated",
      actorUserId: a.userId,
      organizationId: a.orgId,
      resourceType: "conteudo_pecas",
      resourceId: id,
      metadata: { campos: auditaveis },
      requestId: a.requestId,
    });
  }
  return ok({ id }, { requestId: a.requestId });
}

export async function DELETE(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const { id } = await ctx.params;
  if (!idValido(id)) return pecaNaoEncontrada(a);
  const { data, error } = await a.supabase
    .from("conteudo_pecas")
    .delete()
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .select("id, titulo, status")
    .maybeSingle();
  if (error) return erroDoConteudo(a, error, "Erro ao apagar a peça.");
  if (!data) return pecaNaoEncontrada(a);
  await audit({
    action: "conteudo_peca.deleted",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_pecas",
    resourceId: id,
    metadata: { titulo: data.titulo, status: data.status },
    requestId: a.requestId,
  });
  return ok({ id }, { requestId: a.requestId });
}
