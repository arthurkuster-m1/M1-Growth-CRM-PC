/**
 * POST /api/v1/automacoes/:id/testar — executa UM nó do editor e devolve o que ele entrega.
 *
 *   { "acao": "gatilho", "gatilho": {...} }   quem o gatilho pegaria agora (só lê)
 *   { "acao": "buscar", "busca": "ana" }      qualquer lead, para testar com quem se quer (só lê)
 *   { "acao": "passo", "no": {...}, "itens": [...] }   roda o passo DE VERDADE nesses leads
 *
 * O nó vem do editor (pode não estar salvo); os leads são relidos do banco pela organização. Gerente em diante.
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { alvosPorId, buscarLeads, leadsDoGatilho } from "@/lib/automation/leads-do-gatilho";
import { testarPasso } from "@/lib/automation/testar-passo";
import { limiteDoTeste } from "@/lib/automation/teste-no-editor";
import { triggerConfigSchema } from "@/lib/followup/api-schemas";
import { flowNodeSchema, type FlowGraph } from "@/lib/followup/graph-schema";
import { idsDoAlvo } from "@/lib/followup/rotina-sweep";
import { abrirRodada } from "@/lib/followup/rodadas";
import { cifrarSegredosDoGrafo } from "@/lib/followup/segredos-do-grafo";
import { protecoesDaEmpresa } from "@/lib/automation/protecoes";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Quantos leads o gatilho mostra no editor. */
const LEADS_NA_TELA = 200;

const id = z.string().uuid().nullish();
const corpoSchema = z.discriminatedUnion("acao", [
  // Sem `gatilho`, vale o que está salvo (o botão «Executar» da lista).
  z.strictObject({ acao: z.literal("gatilho"), gatilho: triggerConfigSchema.optional() }),
  z.strictObject({ acao: z.literal("buscar"), busca: z.string().trim().min(2).max(80) }),
  z.strictObject({
    acao: z.literal("passo"),
    no: flowNodeSchema,
    itens: z
      .array(
        z.strictObject({
          contact_id: id,
          lead_id: id,
          appointment_id: id,
          passos: z
            .record(z.string().max(80), z.record(z.string().max(40), z.string().max(4000)))
            .default({}),
        }),
      )
      .min(1)
      .max(50),
  }),
]);

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: NextRequest, ctx: Ctx): Promise<Response> {
  const requestId = randomUUID();
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const authz = await requireRole("manager", { requestId, resource: "followup_flows" });
  if (!authz.ok) return authz.response;
  const org = authz.org.orgId;

  const fluxoId = z
    .string()
    .uuid()
    .safeParse((await ctx.params).id);
  if (!fluxoId.success) return fail("invalid_request", "Automação inválida.", 400, { requestId });
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) {
    return fail("validation_failed", "Complete este passo antes de executar.", 422, {
      requestId,
      details: corpo.error.flatten(),
    });
  }

  const { data: fluxo, error } = await (
    await createClient()
  )
    .from("followup_flow_pointers")
    .select("id, trigger_config")
    .eq("id", fluxoId.data)
    .eq("organization_id", org)
    .in("surface", ["crm_automation", "followup"])
    .maybeSingle();
  if (error) return fail("internal_error", error.message, 500, { requestId });
  if (!fluxo) return fail("not_found", "Automação não encontrada.", 404, { requestId });

  const admin = createAdminClient();
  // «Pausar todas» vale também para o clique: quem pausou não quer mensagem saindo por engano.
  if ((await protecoesDaEmpresa(admin, org)).pausadas && corpo.data.acao === "passo") {
    return fail(
      "automacoes_pausadas",
      "As automações estão pausadas. Retome em Automações para poder executar.",
      409,
      { requestId },
    );
  }
  try {
    if (corpo.data.acao === "gatilho") {
      const achados = await leadsDoGatilho(admin, org, corpo.data.gatilho ?? fluxo.trigger_config, {
        limite: LEADS_NA_TELA,
      });
      return ok(achados, { requestId });
    }
    if (corpo.data.acao === "buscar") {
      const alvos = await buscarLeads(admin, org, corpo.data.busca, 20);
      return ok({ alvos, cortado: false, aproximado: false }, { requestId });
    }

    const { itens, no: recebido } = corpo.data;
    const limite = limiteDoTeste(recebido);
    if (itens.length > limite) {
      return fail(
        "validation_failed",
        `Este passo pode ser testado com até ${limite} leads por vez.`,
        422,
        { requestId },
      );
    }
    // Segredo de webhook digitado agora ainda está em claro: a ação só conhece o cifrado.
    const cifrado = await cifrarSegredosDoGrafo(admin, {
      nodes: [recebido],
      edges: [],
    } as unknown as FlowGraph);
    const no = cifrado?.nodes[0];
    if (!no) {
      return fail(
        "encryption_not_configured",
        "O segredo deste passo não pôde ser protegido. Fale com o suporte.",
        422,
        { requestId },
      );
    }
    const alvos = await alvosPorId(admin, org, itens);
    if (alvos.length === 0) {
      return fail("not_found", "Os leads escolhidos não existem mais.", 404, { requestId });
    }
    const passosDe = new Map(itens.map((i) => [i.lead_id ?? i.contact_id, i.passos]));
    const resultado = await testarPasso(admin, {
      organizationId: org,
      pointerId: fluxoId.data,
      no,
      alvos: alvos.map((a) => ({
        ...a,
        passos: passosDe.get(a.lead_id) ?? passosDe.get(a.contact_id) ?? {},
      })),
    });
    await abrirRodada(admin, {
      organization_id: org,
      pointer_id: fluxoId.data,
      origem: "teste",
      disparado_por: authz.user.id,
      encontrados: resultado.length,
      iniciados: resultado.filter((r) => r.resultado === "ok").length,
      dados: {
        passo: { tipo: no.type, nome: no.label },
        alvos: resultado.map((r) => ({
          ...idsDoAlvo(r),
          resultado: r.resultado,
          explicacao: r.explicacao,
        })),
      },
    });
    void audit({
      action: "automacao.passo_testado",
      actorUserId: authz.user.id,
      organizationId: org,
      resourceType: "followup_flow_pointer",
      resourceId: fluxoId.data,
      requestId,
      metadata: { passo: no.type, leads: resultado.length },
    });
    return ok({ itens: resultado }, { requestId });
  } catch (e) {
    logger.error("[automacoes] teste falhou", {
      requestId,
      error: e instanceof Error ? e.message : String(e),
    });
    return fail("internal_error", "Não foi possível executar agora. Tente de novo.", 500, {
      requestId,
    });
  }
}
