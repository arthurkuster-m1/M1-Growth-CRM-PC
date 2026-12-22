/**
 * POST /api/v1/marketing/conteudo/pecas/[id]/status — muda a peça de etapa.
 *
 * Aprovar e pedir ajuste são de qualquer pessoa da empresa (é o cliente quem decide); o resto é da
 * agência (manager+). Quando quem aprova é a agência, fica registrado que foi em nome do cliente.
 */
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  copiaParaOCliente,
  mudancaDeStatusSchema,
  passagem,
  podePassar,
} from "@/lib/conteudo/pecas";
import {
  autorizarConteudo,
  carregarPeca,
  dadosInvalidos,
  erroDoConteudo,
  pecaNaoEncontrada,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const corpo = mudancaDeStatusSchema.safeParse(await req.json().catch(() => null));
  const passo = corpo.success ? passagem(corpo.data.acao) : null;
  const a = await autorizarConteudo(passo && !passo.doCliente ? "manager" : "viewer", true);
  if (!a.ok) return a.response;
  if (!corpo.success || !passo) return dadosInvalidos(a);
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return pecaNaoEncontrada(a);
  const { acao, versao, comentario } = corpo.data;

  const { peca, erro } = await carregarPeca(a, id);
  if (erro) return erroDoConteudo(a, erro, "Erro ao carregar a peça.");
  if (!peca) return pecaNaoEncontrada(a);
  const mudou = () =>
    fail(
      "state_conflict",
      a.t("Esta peça mudou enquanto você olhava. Confira a versão atual e tente de novo."),
      409,
      { requestId: a.requestId },
    );
  if (!podePassar(acao, peca.status)) return mudou();
  if (passo.doCliente && versao !== peca.versao) return mudou();
  if (acao === "enviar" && peca.blocos.length === 0 && peca.criativos.length === 0) {
    return dadosInvalidos(a, "Escreva o texto ou adicione um criativo antes de enviar.");
  }

  const agora = new Date().toISOString();
  const novaVersao = acao === "enviar" ? peca.versao + 1 : peca.versao;
  const mudanca: Record<string, unknown> = { status: passo.para };
  if (acao === "enviar") Object.assign(mudanca, { versao: novaVersao, enviado_em: agora });
  if (acao === "aprovar") {
    Object.assign(mudanca, {
      aprovado_em: agora,
      aprovado_por: a.userId,
      aprovado_pela_agencia: a.podeEditar,
    });
  }
  if (acao === "enviar" || acao === "voltar_para_rascunho") {
    Object.assign(mudanca, {
      aprovado_em: null,
      aprovado_por: null,
      aprovado_pela_agencia: false,
    });
  }

  // O cliente não escreve pela RLS: quem grava é o servidor, preso à empresa já conferida, à peça,
  // ao status e à versão que a pessoa viu.
  const admin = createAdminClient();
  const registra = acao === "enviar" || acao === "aprovar" || acao === "pedir_ajuste";

  // No envio, a cópia sai do que está GRAVADO agora; a peça só passa se ninguém mexeu nela no meio.
  const { data: base, error: erroDaBase } = await admin
    .from("conteudo_pecas")
    .select("updated_at, titulo, formato, canais, linha_editorial, blocos, criativos")
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .maybeSingle();
  if (erroDaBase) return erroDoConteudo(a, erroDaBase, "Erro ao salvar a peça.");
  if (!base) return pecaNaoEncontrada(a);

  let consulta = admin
    .from("conteudo_pecas")
    .update(mudanca)
    .eq("organization_id", a.orgId)
    .eq("id", id)
    .eq("status", peca.status)
    .eq("versao", peca.versao);
  if (acao === "enviar") consulta = consulta.eq("updated_at", base.updated_at);
  const { data: gravada, error } = await consulta.select("id").maybeSingle();
  if (error) return erroDoConteudo(a, error, "Erro ao salvar a peça.");
  if (!gravada) return mudou();

  if (registra) {
    const { error: erroDoHistorico } = await admin.from("conteudo_pecas_historico").insert({
      organization_id: a.orgId,
      peca_id: id,
      tipo: acao === "enviar" ? "envio" : acao === "aprovar" ? "aprovacao" : "ajuste",
      versao: novaVersao,
      comentario: comentario || null,
      copia:
        acao === "enviar"
          ? copiaParaOCliente({
              ...peca,
              titulo: base.titulo,
              formato: base.formato,
              canais: base.canais,
              linha_editorial: base.linha_editorial,
              blocos: base.blocos,
              criativos: base.criativos,
            })
          : null,
      pela_agencia: a.podeEditar,
      autor_id: a.userId,
      autor_nome: a.autor,
    });
    if (erroDoHistorico) {
      // Sem o registro a etapa não vale: a peça volta para onde estava.
      await admin
        .from("conteudo_pecas")
        .update({ status: peca.status, versao: peca.versao, enviado_em: peca.enviado_em })
        .eq("organization_id", a.orgId)
        .eq("id", id)
        .eq("status", passo.para)
        .eq("versao", novaVersao);
      return erroDoConteudo(a, erroDoHistorico, "Erro ao salvar a peça.");
    }
  }

  await audit({
    action: "conteudo_peca.status_changed",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_pecas",
    resourceId: id,
    metadata: {
      acao,
      de: peca.status,
      para: passo.para,
      versao: novaVersao,
      pela_agencia: a.podeEditar,
    },
    requestId: a.requestId,
    bypassedRls: true,
  });
  return ok({ id, status: passo.para, versao: novaVersao }, { requestId: a.requestId });
}
