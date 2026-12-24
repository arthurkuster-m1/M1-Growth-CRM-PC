import { assertAgendaEffectSupabase } from "@/lib/agenda/efeito";
import { protecaoAgendaSupabase } from "@/lib/agenda/protecao-followup";
import { registerAction } from "@/lib/automation/actions";
import type { ActionCtx, ActionResultDetail } from "@/lib/automation/types";
import { renderTemplate } from "@/lib/automation/template";
import { serviceForAutomation } from "@/lib/atendimento/origem-automacao";
import {
  emModoDeTeste,
  esperaPeloLimite,
  MARCA_DE_AUTOMATICA,
  protecoesDaEmpresa,
  simulado,
} from "@/lib/automation/protecoes";
import { checkDailyLimit, espacarEnvio } from "@/lib/automation/throttle";
import { adiarAteAJanelaAbrir } from "@/lib/automation/janela-do-canal";
import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import { reportarEnvio, type MensagemEnviada } from "@/lib/automation/desfecho-do-envio";
import { checarGuardasDeContato } from "@/lib/automation/guarda-do-contato";
import { phoneLookupVariants, samePhone } from "@/lib/channels/phone-variants";
import { normalizePhoneBR } from "@/lib/webhooks/inbound";

/**
 * PARA QUEM a mensagem vai. Vazio, ou o telefone do próprio lead: o contato do evento, como sempre. Outro número
 * (o do vendedor, o de uma variável): o contato com esse telefone, criado na hora do envio se ainda não existe. O
 * texto continua falando do lead; as travas (bloqueio, consentimento) passam a valer para quem recebe.
 */
async function ctxDoDestino(
  ctx: ActionCtx,
  config: Record<string, unknown>,
  criar: boolean,
): Promise<{ ctx: ActionCtx } | { motivo: "sem_numero_de_destino" | "numero_invalido" } | null> {
  const para = typeof config.para === "string" ? config.para.trim() : "";
  if (!para) return { ctx };
  const escrito = renderTemplate(para, ctx.context).trim();
  if (!escrito) return { motivo: "sem_numero_de_destino" };
  const doLead = (ctx.context.contact as { phone_number?: string | null } | undefined)?.phone_number;
  const telefone = normalizePhoneBR(escrito);
  if (doLead && samePhone(doLead, telefone ?? escrito)) return { ctx };
  if (!telefone) return { motivo: "numero_invalido" };

  const { data: achados, error } = await ctx.admin
    .from("contacts")
    .select("*")
    .eq("organization_id", ctx.organizationId)
    .is("is_merged_into", null)
    .in("phone_number", phoneLookupVariants(telefone))
    .limit(1);
  if (error) throw new Error(error.message);
  let contact = (achados as Array<Record<string, unknown>> | null)?.[0];
  if (!contact) {
    if (!criar) return null;
    const novo = await ctx.admin
      .from("contacts")
      .insert({
        organization_id: ctx.organizationId,
        phone_number: telefone,
        name: telefone,
        source: "automacao",
      })
      .select("*")
      .single();
    if (novo.error) throw new Error(novo.error.message);
    contact = novo.data as Record<string, unknown>;
  }
  return { ctx: { ...ctx, context: { ...ctx.context, contact } } };
}

async function postponeUntil(
  ctx: ActionCtx,
  config: Record<string, unknown>,
): Promise<string | null> {
  const estado = await protecoesDaEmpresa(ctx.admin, ctx.organizationId);
  // No modo de teste nada sai: não há janela nem limite para esperar.
  if (estado.modoDeTeste) return null;
  const destino = await ctxDoDestino(ctx, config, false);
  const contato = destino && "ctx" in destino ? checarGuardasDeContato(destino.ctx) : null;
  if (contato?.ok) {
    const protection = (await protecaoAgendaSupabase(ctx.admin, ctx.organizationId, [contato.contact.id])).get(contato.contact.id)!;
    if (protection.motivo === "leitura_indisponivel") throw new Error("agenda_read_failed");
    if (protection.adiar) return protection.reavaliar_em;
  }
  const sessionId = typeof config.channel_session_id === "string" ? config.channel_session_id : null;
  if (!sessionId) return null; // config inválida falha no execute, não adia

  // Limite do dia. Aviso para outro número (o vendedor) não conta como mensagem ao lead.
  const paraOLead = destino && "ctx" in destino && destino.ctx === ctx;
  const limite = await esperaPeloLimite(
    ctx.admin,
    ctx.organizationId,
    paraOLead && contato?.ok ? contato.contact.id : null,
    estado,
  );
  if (limite) return limite.ate;

  // A janela vem dos knobs DO NÚMERO (fuso do tenant, domingo configurável) —
  // a mesma régua da tela de Conexões e do agente. Ver janela-do-canal.ts.
  const foraDaJanela = await adiarAteAJanelaAbrir(ctx.admin, ctx.organizationId, sessionId);
  if (foraDaJanela) return foraDaJanela;

  const daily = await checkDailyLimit(ctx.admin, ctx.organizationId, sessionId);
  return daily.allowed ? null : (daily.retry_at ?? null);
}

async function execute(ctx: ActionCtx, config: Record<string, unknown>): Promise<ActionResultDetail> {
  const sessionId = typeof config.channel_session_id === "string" ? config.channel_session_id : null;
  const template = typeof config.template === "string" ? config.template : null;
  if (!sessionId || !template) {
    return { type: "send_whatsapp_message", status: "failed", error: "missing_config" };
  }
  // Guardas compartilhadas com send_ai_message — ver guarda-do-contato.ts
  // (existe/bloqueado/telefone/consentimento, este último um gate FIXO).
  const teste = await emModoDeTeste(ctx);
  const destino = await ctxDoDestino(ctx, config, !teste);
  if (teste) {
    const doDestino = destino && "ctx" in destino ? destino.ctx.context.contact : null;
    return simulado("send_whatsapp_message", {
      texto: renderTemplate(template, ctx.context),
      para:
        (doDestino as { phone_number?: string | null } | null)?.phone_number ??
        (typeof config.para === "string" ? renderTemplate(config.para, ctx.context) : null),
    });
  }
  if (!destino) {
    return { type: "send_whatsapp_message", status: "skipped", detail: { reason: "sem_numero_de_destino" } };
  }
  if ("motivo" in destino) {
    return { type: "send_whatsapp_message", status: "skipped", detail: { reason: destino.motivo } };
  }
  const guarda = checarGuardasDeContato(destino.ctx);
  if (!guarda.ok) return { type: "send_whatsapp_message", status: "skipped", detail: { reason: guarda.reason } };
  const contact = guarda.contact;

  // O espaçamento é COMPARTILHADO com a ação de IA (mesmo número, mesmo
  // contador) — ver lib/automation/throttle.ts.
  try {
    await assertAgendaEffectSupabase(ctx.admin, { organizationId: ctx.organizationId, contactId: contact.id });
    const boundary = await serviceForAutomation(ctx, contact.id, sessionId);
    const conversationId = boundary.conversation_id;
    await espacarEnvio(sessionId);
    const body = renderTemplate(template, ctx.context);
    const message = await sendMessageHandler(
      ctx.admin,
      {
        organization_id: ctx.organizationId,
        serviceBoundary: boundary,
        proactiveContext: { organizationId: ctx.organizationId, contactId: contact.id },
        actor: { type: "webhook_source", id: ctx.ruleId },
        requestId: `rule:${ctx.ruleId}`,
      },
      {
        conversation_id: conversationId,
        type: "text",
        body,
        metadata: MARCA_DE_AUTOMATICA,
      } as Parameters<typeof sendMessageHandler>[2],
    );
    // O desfecho vem do ESTADO DA MENSAGEM, nunca da ausência de exceção:
    // `sendMessageHandler` marca `failed`/`queued` e devolve normalmente (ver
    // lib/automation/desfecho-do-envio.ts para o defeito medido).
    const desfecho = await reportarEnvio(ctx, "send_whatsapp_message", message as unknown as MensagemEnviada, conversationId);
    desfecho.detail = { ...desfecho.detail, texto: body, para: contact.phone_number };
    return desfecho;
  } catch (err) {
    return {
      type: "send_whatsapp_message",
      status: "failed",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

registerAction({ type: "send_whatsapp_message", postponeUntil, execute });
