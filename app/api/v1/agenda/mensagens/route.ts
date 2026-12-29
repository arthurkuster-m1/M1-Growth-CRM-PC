import { randomUUID } from "node:crypto";

import {
  camposDoLembrete,
  comMensagens,
  lerMensagens,
  MENSAGENS_PADRAO,
  mensagensSchema,
  type MensagensDaAgenda,
} from "@/lib/agenda/mensagens";
import { preGoLiveAtivo } from "@/lib/ai/elegibilidade/pre-go-live";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { ARCHIVED_AT } from "@/lib/channels/archived";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { trocarSettings } from "@/lib/organizacao/trocar-settings";
import { CODIGO_PLANO } from "@/lib/plano/planos";
import { planoDaOrganizacao } from "@/lib/plano/servidor";
import { createAdminClient } from "@/lib/supabase/admin";
import { getWahaClient } from "@/lib/waha/client";

export const dynamic = "force-dynamic";

export interface SituacaoDasMensagens {
  mensagens: MensagensDaAgenda;
  /** Já houve um "salvar": antes disso nada sai. */
  salvas: boolean;
  /** O serviço de WhatsApp existe nesta instalação (sem ele não há QR Code). */
  servico_de_whatsapp: boolean;
  /** Números ainda em modo de teste: todo número novo nasce assim, e nele nada automático sai. */
  em_teste: string[];
}

/** As mensagens automáticas ao cliente: aviso de horário marcado e lembrete. */
export async function GET() {
  const requestId = randomUUID();
  const auth = await requireRole("manager", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const admin = createAdminClient();
  const [{ data, error }, canais] = await Promise.all([
    admin.from("organizations").select("settings").eq("id", auth.org.orgId).maybeSingle(),
    admin
      .from("channel_sessions")
      .select("id, metadata")
      .eq("organization_id", auth.org.orgId)
      .is(ARCHIVED_AT, null),
  ]);
  if (error || canais.error || !data)
    return fail("internal_error", "Não foi possível carregar as mensagens.", 500, { requestId });
  const gravadas = lerMensagens(data.settings);
  const situacao: SituacaoDasMensagens = {
    mensagens: gravadas ?? MENSAGENS_PADRAO,
    salvas: gravadas !== null,
    servico_de_whatsapp: getWahaClient() !== null,
    em_teste: canais.data.filter((c) => preGoLiveAtivo(c.metadata)).map((c) => c.id as string),
  };
  return ok(situacao, { requestId });
}

/** Grava as duas mensagens e copia o lembrete para todos os serviços. Gerente ou acima. */
export async function PATCH(req: Request) {
  const requestId = randomUUID();
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const auth = await requireRole("manager", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const corpo = mensagensSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success)
    return fail("validation_failed", corpo.error.issues[0]?.message ?? "Pedido inválido.", 422, {
      requestId,
    });
  const org = auth.org.orgId;
  const admin = createAdminClient();
  // No Completo o lembrete é de cada tipo de atendimento: gravar aqui passaria por cima deles.
  if ((await planoDaOrganizacao(admin, org)) !== "essencial")
    return fail(CODIGO_PLANO, "Estas mensagens são do plano Essencial.", 403, { requestId });
  if (!(await trocarSettings(admin, org, (s) => comMensagens(s, corpo.data))))
    return fail("internal_error", "Não foi possível salvar.", 500, { requestId });
  const { error } = await admin
    .from("calendar_event_types")
    .update(camposDoLembrete(corpo.data))
    .eq("organization_id", org);
  if (error)
    return fail("internal_error", "O lembrete não foi salvo nos serviços. Salve de novo.", 500, {
      requestId,
    });
  void audit({
    action: "agenda.mensagens_alteradas",
    actorUserId: auth.user.id,
    organizationId: org,
    resourceType: "organization",
    resourceId: auth.org.orgId,
    requestId,
    metadata: {
      confirmacao: corpo.data.confirmacao.ligada,
      lembrete: corpo.data.lembrete.ligado,
      antecedencias: corpo.data.lembrete.antecedencias,
    },
  });
  return ok(corpo.data, { requestId });
}
