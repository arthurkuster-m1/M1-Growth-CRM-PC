/** Ler e gravar a biblioteca de roteiros (`roteiros.ts`). Server-only; a empresa vem sempre da sessão. */
import { randomUUID } from "node:crypto";

import { PADRAO_DE_EXCLUIDO } from "@/lib/agenda/tipo-excluido";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { createAdminClient } from "@/lib/supabase/admin";

import {
  gravarBiblioteca,
  lerBiblioteca,
  type Biblioteca,
  type RoteirosDaAgenda,
  type TipoDaAgenda,
} from "./roteiros";

type Db = Pick<ReturnType<typeof createAdminClient>, "from">;

async function ler(db: Db, org: string) {
  const [tipos, linha] = await Promise.all([
    db
      .from("calendar_event_types")
      .select("id, name, slug")
      .eq("organization_id", org)
      .not("slug", "like", PADRAO_DE_EXCLUIDO)
      .order("name"),
    db.from("organizations").select("settings").eq("id", org).maybeSingle(),
  ]);
  // Sem isto, uma falha de leitura viraria "a empresa não tem roteiro", e a próxima gravação apagaria todos.
  if (tipos.error || linha.error || !linha.data) return null;
  const lista: TipoDaAgenda[] = (tipos.data ?? []).map((t) => ({
    id: t.id as string,
    nome: t.name as string,
    slug: t.slug as string,
  }));
  const settings: unknown = linha.data.settings;
  return { settings, tipos: lista, biblioteca: lerBiblioteca(settings, lista) };
}

export async function lerRoteirosDaAgenda(db: Db, org: string): Promise<RoteirosDaAgenda | null> {
  const lido = await ler(db, org);
  return lido && { ...lido.biblioteca, tipos: lido.tipos.map(({ id, nome }) => ({ id, nome })) };
}

/** Uma mudança na biblioteca, de gerente para cima. `mudar` devolve a biblioteca nova ou o motivo da recusa. */
export async function mudarRoteiros(
  recurso: { tipo: "calendar_event_type" | "roteiro_de_venda"; id: string },
  detalhe: Record<string, unknown>,
  mudar: (b: Biblioteca) => Biblioteca | { status: 404 | 422; motivo: string },
): Promise<Response> {
  const requestId = randomUUID();
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const auth = await requireRole("manager", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const org = auth.org.orgId;
  // `organizations` só aceita escrita do cliente admin (a RLS recusa o membro em silêncio).
  const admin = createAdminClient();
  const lido = await ler(admin, org);
  if (!lido) return fail("internal_error", "Não foi possível salvar.", 500, { requestId });
  const nova = mudar(lido.biblioteca);
  if ("motivo" in nova)
    return fail(nova.status === 404 ? "not_found" : "validation_failed", nova.motivo, nova.status, {
      requestId,
    });
  const { error } = await admin
    .from("organizations")
    .update({ settings: gravarBiblioteca(lido.settings, lido.biblioteca, nova) as never })
    .eq("id", org);
  if (error) return fail("internal_error", "Não foi possível salvar.", 500, { requestId });
  void audit({
    action: "agenda.appointment_updated",
    actorUserId: auth.user.id,
    organizationId: org,
    resourceType: recurso.tipo,
    resourceId: recurso.id,
    requestId,
    metadata: detalhe,
  });
  return ok({ id: recurso.id }, { requestId });
}
