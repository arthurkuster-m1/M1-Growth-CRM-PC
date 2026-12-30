/**
 * /api/v1/agenda/apresentacoes/<tipo de reunião> — os slides que o modo reunião controla.
 *   GET  a apresentação do tipo (ou `null`). Quem atende.
 *   POST sobe UM slide, já como imagem, e devolve o nome dele. Gerente em diante.
 *   PUT  grava `{ apresentacao }` (ou `null` para tirar) e apaga os slides que saíram. Gerente em diante.
 */
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { BUCKET_DAS_NOTAS, caminhoDoArquivo, receberArquivo } from "@/lib/anotacoes/midia/servidor";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  LIMITE_DE_SLIDES,
  apresentacaoSchema,
  arquivosQueSairam,
  lerApresentacao,
} from "@/lib/vendas/apresentacao";

export const dynamic = "force-dynamic";

type Contexto = { params: Promise<{ tipo: string }> };
type Settings = Record<string, unknown>;
const uuid = z.string().uuid();
const porTipoDe = (s: Settings) => (s.apresentacao_por_tipo ?? {}) as Record<string, unknown>;

export async function GET(_req: Request, { params }: Contexto): Promise<Response> {
  const requestId = randomUUID();
  const auth = await requireRole("agent", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const { tipo } = await params;
  const db = await createClient();
  const { data, error } = await db
    .from("organizations")
    .select("settings")
    .eq("id", auth.org.orgId)
    .maybeSingle();
  if (error) return fail("internal_error", "Não foi possível abrir.", 500, { requestId });
  const porTipo = porTipoDe((data?.settings ?? {}) as Settings);
  return ok({ apresentacao: lerApresentacao(porTipo[tipo]) }, { requestId });
}

export async function POST(req: Request): Promise<Response> {
  const requestId = randomUUID();
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const auth = await requireRole("manager", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  return receberArquivo(req, {
    requestId,
    userId: auth.user.id,
    orgId: auth.org.orgId,
    t: (texto) => texto,
    // Uma apresentação cheia são muitos envios seguidos; e dá para errar o arquivo e mandar de novo.
    limite: { nome: "slides", teto: LIMITE_DE_SLIDES * 4 },
  });
}

const corpoSchema = z.object({ apresentacao: apresentacaoSchema.nullable() }).strict();

export async function PUT(req: Request, { params }: Contexto): Promise<Response> {
  const requestId = randomUUID();
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const auth = await requireRole("manager", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const tipo = uuid.safeParse((await params).tipo);
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!tipo.success || !corpo.success)
    return fail("validation_failed", "Dados inválidos.", 422, { requestId });
  const org = auth.org.orgId;
  // `organizations` só aceita escrita do cliente admin (a RLS recusa o membro em silêncio).
  const admin = createAdminClient();
  const [achado, linha] = await Promise.all([
    admin
      .from("calendar_event_types")
      .select("id")
      .eq("organization_id", org)
      .eq("id", tipo.data)
      .maybeSingle(),
    admin.from("organizations").select("settings").eq("id", org).maybeSingle(),
  ]);
  if (achado.error || linha.error || !linha.data)
    return fail("internal_error", "Não foi possível salvar.", 500, { requestId });
  if (!achado.data) return fail("not_found", "Tipo de reunião não encontrado.", 404, { requestId });

  const settings = (linha.data.settings ?? {}) as Settings;
  const { [tipo.data]: antes, ...outras } = porTipoDe(settings);
  const { apresentacao } = corpo.data;
  const { error } = await admin
    .from("organizations")
    .update({
      settings: {
        ...settings,
        apresentacao_por_tipo: apresentacao ? { ...outras, [tipo.data]: apresentacao } : outras,
      },
    })
    .eq("id", org);
  if (error) return fail("internal_error", "Não foi possível salvar.", 500, { requestId });

  const sairam = arquivosQueSairam(lerApresentacao(antes), apresentacao);
  if (sairam.length > 0) {
    const { error: sobrou } = await admin.storage
      .from(BUCKET_DAS_NOTAS)
      .remove(sairam.map((a) => caminhoDoArquivo(org, a)));
    // A apresentação nova já vale; o que sobrou só ocupa espaço.
    if (sobrou) logger.warn("[apresentacao] slides antigos ficaram", { detalhe: sobrou.message });
  }
  void audit({
    action: "agenda.appointment_updated",
    actorUserId: auth.user.id,
    organizationId: org,
    resourceType: "calendar_event_type",
    resourceId: tipo.data,
    requestId,
    metadata: { apresentacao_slides: apresentacao?.slides.length ?? 0 },
  });
  return ok({ apresentacao }, { requestId });
}
