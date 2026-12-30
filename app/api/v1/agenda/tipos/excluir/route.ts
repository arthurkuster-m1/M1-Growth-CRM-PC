import { randomUUID } from "node:crypto";
import { z } from "zod";

import { comEventoDoTipo } from "@/lib/agenda/evento-do-tipo";
import { comHorariosDoTipo } from "@/lib/agenda/horarios-do-tipo";
import { foiExcluido, slugDeExcluido } from "@/lib/agenda/tipo-excluido";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { trocarSettings } from "@/lib/organizacao/trocar-settings";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const corpo = z.object({ id: z.uuid() });
const NAO_DEU = "Não foi possível excluir. Tente de novo.";

/**
 * EXCLUI um tipo de agendamento, para sempre. Gerente ou acima.
 *
 * O passado não se perde: com compromisso ou venda, a linha fica escondida (`lib/agenda/tipo-excluido`)
 * em vez de ser apagada. Nada que já está marcado é cancelado.
 */
export async function POST(req: Request) {
  const requestId = randomUUID();
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const auth = await requireRole("manager", { requestId, resource: "calendar_event_types" });
  if (!auth.ok) return auth.response;
  const body = corpo.safeParse(await req.json().catch(() => null));
  if (!body.success) return fail("validation_failed", "Pedido inválido.", 422, { requestId });
  const { id } = body.data;
  const org = auth.org.orgId;
  const admin = createAdminClient();

  const { data: tipo, error: erroDaLeitura } = await admin
    .from("calendar_event_types")
    .select("id, name, slug")
    .eq("organization_id", org)
    .eq("id", id)
    .maybeSingle();
  if (erroDaLeitura) return fail("internal_error", NAO_DEU, 500, { requestId });
  if (!tipo || foiExcluido(tipo.slug))
    return fail("not_found", "Tipo de agendamento não encontrado.", 404, { requestId });

  const usos = await Promise.all(
    (["calendar_appointments", "sale_items"] as const).map((tabela) =>
      admin
        .from(tabela)
        .select("id", { count: "exact", head: true })
        .eq("organization_id", org)
        .eq("event_type_id", id),
    ),
  );
  // Sem saber se há histórico, não apaga: apagar soltaria os compromissos do tipo deles.
  if (usos.some((u) => u.error)) return fail("internal_error", NAO_DEU, 500, { requestId });
  const temHistorico = usos.some((u) => (u.count ?? 0) > 0);

  if (temHistorico) {
    const { error } = await admin
      .from("calendar_event_types")
      .update({ is_active: false, slug: slugDeExcluido(id) })
      .eq("organization_id", org)
      .eq("id", id);
    if (error) return fail("internal_error", NAO_DEU, 500, { requestId });
    await admin
      .from("calendar_event_type_attendants")
      .delete()
      .eq("organization_id", org)
      .eq("event_type_id", id);
  } else {
    const { error } = await admin
      .from("calendar_event_types")
      .delete()
      .eq("organization_id", org)
      .eq("id", id);
    if (error) return fail("internal_error", NAO_DEU, 500, { requestId });
  }
  // Sobra de configuração: se falhar, ninguém a lê mais.
  await trocarSettings(admin, org, (s) =>
    comEventoDoTipo(comHorariosDoTipo(s, id, null), id, null),
  );

  await audit({
    action: "agenda.tipo_excluido",
    actorUserId: auth.user.id,
    organizationId: org,
    resourceType: "calendar_event_types",
    resourceId: id,
    requestId,
    metadata: { nome: tipo.name, manteve_historico: temHistorico },
  });
  return ok({ id }, { requestId });
}
