/**
 * /api/v1/agenda/modelos-de-atendimento — a tela do atendimento de cada tipo de agendamento.
 *   GET a de cada tipo, já com o texto do roteiro que ele usa, e os roteiros da empresa. Quem atende.
 *   PUT grava a de UM tipo: o modelo, o que aparece e qual roteiro. Gerente em diante.
 */
import { randomUUID } from "node:crypto";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { createClient } from "@/lib/supabase/server";
import { comRoteiro } from "@/lib/vendas/roteiros";
import { lerRoteirosDaAgenda, mudarRoteiros } from "@/lib/vendas/roteiros-guardados";
import { roteiroPronto } from "@/lib/vendas/roteiros-prontos";

export const dynamic = "force-dynamic";

export async function GET() {
  const requestId = randomUUID();
  const auth = await requireRole("agent", { requestId, resource: "agenda" });
  if (!auth.ok) return auth.response;
  const dados = await lerRoteirosDaAgenda(await createClient(), auth.org.orgId);
  if (!dados) return fail("internal_error", "Não foi possível abrir.", 500, { requestId });
  return ok(dados, { requestId });
}

const corpoSchema = z.object({
  event_type_id: z.string().uuid(),
  modelo: z.enum(["vendas", "padrao"]),
  blocos: z.object({
    roteiro: z.boolean(),
    anotacoes: z.boolean(),
    oportunidade: z.boolean(),
    ia: z.boolean(),
  }),
  roteiro_id: z.string().min(1).max(60).nullable(),
});

export async function PUT(req: Request) {
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", "Dados inválidos.", 422);
  const { event_type_id: tipo, modelo, blocos, roteiro_id } = corpo.data;
  return mudarRoteiros(
    { tipo: "calendar_event_type", id: tipo },
    { modelo_de_atendimento: modelo, roteiro_id },
    (b) => {
      if (!b.modelos[tipo]) return { status: 404, motivo: "Tipo de atendimento não encontrado." };
      if (roteiro_id && !roteiroPronto(roteiro_id) && !b.roteiros.some((r) => r.id === roteiro_id))
        return { status: 404, motivo: "Este roteiro não existe mais. Escolha outro." };
      return {
        ...b,
        modelos: {
          ...b.modelos,
          [tipo]: comRoteiro({ modelo, blocos, roteiro: [] }, roteiro_id, b.roteiros),
        },
      };
    },
  );
}
