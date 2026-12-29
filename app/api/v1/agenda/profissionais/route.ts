import { randomUUID } from "node:crypto";
import { z } from "zod";

import { criarProfissionalSemAcesso, ehProfissionalSemAcesso } from "@/lib/agenda/profissionais";
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { availabilityScheduleSchema, type ScheduleWindow } from "@/lib/schemas/routing";
import { createAdminClient } from "@/lib/supabase/admin";
import { fusoUtilizavel } from "@/lib/tempo/fusos";

export const dynamic = "force-dynamic";

export interface ProfissionalDaAgenda {
  user_id: string;
  nome: string | null;
  /** Só existe na agenda: não tem login. */
  sem_acesso: boolean;
  fuso: string;
  horarios: ScheduleWindow[];
}

/** Quem pode atender: a equipe com acesso e os profissionais que só existem na agenda. */
export async function GET() {
  const requestId = randomUUID();
  const auth = await requireRole("manager", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const org = auth.org.orgId;
  const admin = createAdminClient();
  const [membros, jornadas, empresa] = await Promise.all([
    admin
      .from("user_organizations")
      .select("user_id")
      .eq("organization_id", org)
      .is("revoked_at", null)
      .order("created_at", { ascending: true }),
    admin.from("attendant_availability").select("user_id, schedule").eq("organization_id", org),
    admin.from("organizations").select("timezone").eq("id", org).maybeSingle(),
  ]);
  if (membros.error || jornadas.error)
    return fail("internal_error", "Não foi possível carregar os profissionais.", 500, {
      requestId,
    });
  const fusoDaEmpresa = fusoUtilizavel(empresa.data?.timezone as string | null | undefined);
  const jornadaDe = new Map(
    (jornadas.data ?? []).map((j) => [j.user_id as string, j.schedule as unknown]),
  );
  const lista: ProfissionalDaAgenda[] = await Promise.all(
    (membros.data ?? []).map(async (m) => {
      const id = m.user_id as string;
      const { data } = await admin.auth.admin.getUserById(id);
      const jornada = availabilityScheduleSchema.safeParse(jornadaDe.get(id));
      return {
        user_id: id,
        nome: (data.user?.user_metadata?.full_name as string | undefined)?.trim() || null,
        sem_acesso: ehProfissionalSemAcesso(data.user),
        // Sem nenhum dia gravado, o fuso da jornada é só o padrão do schema, não uma escolha.
        fuso:
          jornada.success && jornada.data.windows.length > 0
            ? jornada.data.timezone
            : fusoDaEmpresa,
        horarios: jornada.success ? jornada.data.windows : [],
      };
    }),
  );
  return ok(lista, { requestId });
}

const corpo = z.object({ nome: z.string().trim().min(2).max(80) });

/** Um ponto de partida para já aparecer na agenda; a tela abre em seguida para ajustar. */
const HORARIO_INICIAL: ScheduleWindow[] = [1, 2, 3, 4, 5].map((dow) => ({
  dow,
  start: "09:00",
  end: "18:00",
}));

/** Cria um profissional que só existe na agenda (sem login). Gerente ou acima. */
export async function POST(req: Request) {
  const requestId = randomUUID();
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const auth = await requireRole("manager", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const body = corpo.safeParse(await req.json().catch(() => null));
  if (!body.success)
    return fail("validation_failed", "Escreva o nome do profissional.", 422, { requestId });
  const org = auth.org.orgId;
  const admin = createAdminClient();
  let id: string;
  try {
    id = await criarProfissionalSemAcesso(admin, {
      organizationId: org,
      nome: body.data.nome,
      convidadoPor: auth.user.id,
    });
  } catch (erro) {
    logger.error("[agenda] profissional não criado", {
      organization_id: org,
      detalhe: erro instanceof Error ? erro.message : String(erro),
    });
    return fail("internal_error", "Não foi possível adicionar o profissional.", 500, { requestId });
  }
  const { data: empresa } = await admin
    .from("organizations")
    .select("timezone")
    .eq("id", org)
    .maybeSingle();
  // Sem horário ninguém consegue marcar com ele. Se falhar, a tela mostra "sem horário" e dá para salvar.
  const { error: erroDoHorario } = await admin.from("attendant_availability").insert({
    organization_id: org,
    user_id: id,
    schedule: {
      timezone: fusoUtilizavel(empresa?.timezone as string | null | undefined),
      windows: HORARIO_INICIAL,
    },
  });
  if (erroDoHorario)
    logger.warn("[agenda] profissional sem horário inicial", {
      organization_id: org,
      detalhe: erroDoHorario.message,
    });
  void audit({
    action: "agenda.profissional_criado",
    actorUserId: auth.user.id,
    organizationId: org,
    resourceType: "membership",
    resourceId: id,
    requestId,
    metadata: { sem_acesso: true },
  });
  return ok({ user_id: id }, { requestId, status: 201 });
}
