/**
 * O AVISO DE HORÁRIO MARCADO: no plano Essencial, quem marcou (pela página pública ou pela equipe)
 * recebe uma mensagem no WhatsApp com o serviço, o dia e a hora. Remarcou, recebe o horário novo.
 *
 * Só sai se a empresa ligou (`lib/agenda/mensagens.ts`). É mensagem sobre o pedido da própria pessoa,
 * como o lembrete: recusa de campanha não barra; bloqueio, sim.
 *
 * NUNCA devolve "error" depois de tentar enviar: o evento voltaria e a pessoa receberia de novo.
 * Envio em dobro é pior que não-envio; o desfecho da entrega fica na própria mensagem.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { sendMessageHandler } from "@/app/api/v1/messages/_handler";
import { lerMensagens, preencherMensagem, quandoPorExtenso } from "@/lib/agenda/mensagens";
import { audit } from "@/lib/audit";
import { adiarAteAJanelaAbrir } from "@/lib/automation/janela-do-canal";
import { ensureConversation } from "@/lib/automation/start-conversation";
import { espacarEnvio } from "@/lib/automation/throttle";
import { ARCHIVED_AT } from "@/lib/channels/archived";
import { PROVIDERS_DE_MENSAGEM } from "@/lib/channels/capabilities";
import { nomeDoContato } from "@/lib/contacts/rotulo-do-contato";
import type { EventHandler, EventRow, HandlerResult } from "@/lib/event-log/dispatcher";
import { tagDeIdioma } from "@/lib/i18n/datas";
import { normalizarIdioma } from "@/lib/i18n/idiomas";
import { logger } from "@/lib/logger";
import { planoDaOrganizacao } from "@/lib/plano/servidor";
import { createAdminClient } from "@/lib/supabase/admin";
import { fusoUtilizavel } from "@/lib/tempo/fusos";

export const AVISO_DA_MARCACAO_KEY = "agenda-aviso-da-marcacao.v1";

/** Evento mais velho que isto não vira mensagem (fila parada, por exemplo). Sábado à noite até segunda cabe. */
const IDADE_MAXIMA_MS = 36 * 3_600_000;

type Desfecho = Pick<HandlerResult, "status" | "detail" | "retry_at">;
const pular = (detail: string): Desfecho => ({ status: "skipped", detail });

export async function avisarQuemMarcou(
  admin: SupabaseClient,
  row: Pick<EventRow, "organization_id" | "payload" | "created_at">,
  agora = new Date(),
): Promise<Desfecho> {
  const org = row.organization_id;
  const id = row.payload.appointment_id;
  if (typeof id !== "string") return pular("sem_compromisso");
  if (row.created_at && agora.getTime() - Date.parse(row.created_at) > IDADE_MAXIMA_MS)
    return pular("evento_antigo");
  if ((await planoDaOrganizacao(admin, org)) !== "essencial") return pular("fora_do_plano");

  const { data: empresa } = await admin
    .from("organizations")
    .select("display_name, timezone, locale, settings")
    .eq("id", org)
    .maybeSingle();
  const confirmacao = lerMensagens(empresa?.settings)?.confirmacao;
  if (!empresa || !confirmacao?.ligada) return pular("desligada");

  const { data: compromisso } = await admin
    .from("calendar_appointments")
    .select("id, title, starts_at, status, contact_id, calendar_event_types(name)")
    .eq("organization_id", org)
    .eq("id", id)
    .maybeSingle();
  if (!compromisso?.contact_id || !["pending", "confirmed"].includes(compromisso.status))
    return pular("sem_horario_de_pe");
  const inicio = new Date(compromisso.starts_at);
  if (inicio <= agora) return pular("ja_comecou");
  // Mudou de horário enquanto esperava: quem avisa é o evento da remarcação.
  const doEvento = row.payload.inicio;
  if (typeof doEvento === "string" && Date.parse(doEvento) !== inicio.getTime())
    return pular("horario_mudou");

  const { data: contato } = await admin
    .from("contacts")
    .select("id, name, display_name, phone_number, is_blocked")
    .eq("organization_id", org)
    .eq("id", compromisso.contact_id)
    .maybeSingle();
  if (!contato || contato.is_blocked || !contato.phone_number) return pular("contato_sem_envio");

  const { data: canal } = await admin
    .from("channel_sessions")
    .select("id")
    .eq("organization_id", org)
    .in("provider", [...PROVIDERS_DE_MENSAGEM])
    .eq("status", "WORKING")
    .is(ARCHIVED_AT, null)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!canal) return pular("sem_canal");

  // Quem marca às 23h recebe de manhã, na abertura da janela do número.
  const abre = await adiarAteAJanelaAbrir(admin, org, canal.id, agora);
  if (abre)
    return Date.parse(abre) < inicio.getTime()
      ? { status: "retry", retry_at: abre, detail: "fora_da_janela" }
      : pular("fora_da_janela");

  const tipo = compromisso.calendar_event_types as unknown as { name: string } | null;
  const nome = nomeDoContato(contato)?.trim() ?? "";
  const corpo = preencherMensagem(confirmacao.texto, {
    nome,
    primeiro_nome: nome.split(/\s+/)[0] ?? "",
    tipo: tipo?.name ?? compromisso.title,
    quando: quandoPorExtenso(
      inicio,
      fusoUtilizavel(empresa.timezone),
      tagDeIdioma(normalizarIdioma(empresa.locale)),
    ),
    empresa: empresa.display_name.trim(),
  });

  try {
    await espacarEnvio(canal.id);
    const conversa = await ensureConversation(admin, org, contato.id, canal.id);
    const enviada = await sendMessageHandler(
      admin,
      {
        organization_id: org,
        actor: { type: "webhook_source", id: compromisso.id },
        requestId: `agenda-aviso:${compromisso.id}`,
      },
      { conversation_id: conversa, type: "text", body: corpo } as Parameters<
        typeof sendMessageHandler
      >[2],
    );
    // Número em modo de teste, por exemplo: a mensagem fica registrada como não enviada.
    if (enviada.status === "failed") return pular("nao_enviada");
  } catch (erro) {
    logger.error("[agenda] aviso de horário marcado não saiu", {
      organization_id: org,
      appointment_id: compromisso.id,
      detalhe: erro instanceof Error ? erro.message : String(erro),
    });
    return pular("erro_no_envio");
  }
  void audit({
    action: "agenda.aviso_da_marcacao_enviado",
    organizationId: org,
    resourceType: "calendar_appointment",
    resourceId: compromisso.id,
    requestId: `agenda-aviso:${compromisso.id}`,
  });
  return { status: "ok" };
}

export const agendaAvisoDaMarcacaoHandler: EventHandler = {
  key: AVISO_DA_MARCACAO_KEY,
  // Mensagem que sai para o cliente: organização parada não manda, e não manda depois.
  naOrgParada: "pula",
  events: ["appointment.created", "appointment.rescheduled"],
  async handle(row): Promise<HandlerResult> {
    return {
      consumer_key: AVISO_DA_MARCACAO_KEY,
      ...(await avisarQuemMarcou(createAdminClient(), row)),
    };
  },
};
