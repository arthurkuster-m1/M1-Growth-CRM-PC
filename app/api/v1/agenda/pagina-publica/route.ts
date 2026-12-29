import { randomUUID } from "node:crypto";
import { z } from "zod";

import {
  caminhoDaPaginaPublica,
  comPaginaPublica,
  paginaPublicaLigada,
} from "@/lib/agenda/pagina-publica";
import { servicosDaPagina } from "@/lib/agenda/pagina-publica-servidor";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { CODIGO_PLANO } from "@/lib/plano/planos";
import { planoDaOrganizacao } from "@/lib/plano/servidor";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export interface SituacaoDaPaginaPublica {
  ativa: boolean;
  caminho: string;
  /** Quantos serviços aparecem nela (ligados e com alguém que tem horário). */
  servicos: number;
}

/** A página pública de agendamento da empresa aberta: está ligada? qual é o link? */
export async function GET() {
  const requestId = randomUUID();
  const auth = await requireRole("manager", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const admin = createAdminClient();
  const [{ data, error }, servicos] = await Promise.all([
    admin.from("organizations").select("slug, settings").eq("id", auth.org.orgId).maybeSingle(),
    servicosDaPagina(admin, auth.org.orgId).catch(() => null),
  ]);
  if (error || !data || !servicos)
    return fail("internal_error", "Não foi possível carregar a página.", 500, { requestId });
  const situacao: SituacaoDaPaginaPublica = {
    ativa: paginaPublicaLigada(data.settings),
    caminho: caminhoDaPaginaPublica(String(data.slug)),
    servicos: servicos.length,
  };
  return ok(situacao, { requestId });
}

/** Liga ou desliga. Gerente ou acima, só no Essencial. */
export async function PATCH(req: Request) {
  const requestId = randomUUID();
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const auth = await requireRole("manager", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const corpo = z.object({ ativa: z.boolean() }).safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", "Pedido inválido.", 422, { requestId });
  const org = auth.org.orgId;
  const admin = createAdminClient();
  if ((await planoDaOrganizacao(admin, org)) !== "essencial")
    return fail(CODIGO_PLANO, "A página de agendamento é do plano Essencial.", 403, { requestId });
  // Leitura que falhou PARA aqui: gravar por cima apagaria as outras configurações da empresa.
  const { data, error } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", org)
    .maybeSingle();
  if (error || !data) return fail("internal_error", "Não foi possível salvar.", 500, { requestId });
  const { error: erroAoGravar } = await admin
    .from("organizations")
    .update({ settings: comPaginaPublica(data.settings, corpo.data.ativa) as never })
    .eq("id", org);
  if (erroAoGravar) return fail("internal_error", "Não foi possível salvar.", 500, { requestId });
  void audit({
    action: "agenda.pagina_publica_alterada",
    actorUserId: auth.user.id,
    organizationId: org,
    resourceType: "organization",
    resourceId: org,
    requestId,
    metadata: { ativa: corpo.data.ativa },
  });
  return ok({ ativa: corpo.data.ativa }, { requestId });
}
