/**
 * GET /api/v1/demand-campaigns/[id]/lista — a lista de leads da campanha: painel de abordagem, quem está nela e as
 * automações que disparam para ela. Gerente em diante.
 */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { ok } from "@/lib/api/wrappers";
import { falhaDasListas, portaDasListas } from "@/lib/listas/api";
import { painelDaLista } from "@/lib/listas/painel";
import { abordagemDaCampanha, lerClientes } from "@/lib/listas/servidor";
import { campanhaNaoEncontrada } from "@/lib/marketing/campanhas-servidor";

export const dynamic = "force-dynamic";
type Ctx = { params: Promise<{ id: string }> };

const NA_TELA = 500;

export async function GET(_req: NextRequest, ctx: Ctx): Promise<Response> {
  const porta = await portaDasListas(false);
  if (!porta.ok) return porta.response;
  const { db, org, requestId } = porta;
  const id = z.string().uuid().safeParse((await ctx.params).id);
  if (!id.success) return campanhaNaoEncontrada((s) => s, requestId);
  try {
    const leads = await abordagemDaCampanha(db, org, id.data);
    const agora = new Date();
    // Quem falta abordar primeiro; depois os mais recentes.
    const ordenados = [...leads].sort(
      (a, b) =>
        Number(!!a.abordado_em) - Number(!!b.abordado_em) ||
        Date.parse(b.abordado_em ?? b.entrou_em) - Date.parse(a.abordado_em ?? a.entrou_em),
    );
    const pagina = ordenados.slice(0, NA_TELA);
    const clientes = new Map(
      (
        await lerClientes(
          db,
          org,
          agora,
          pagina.map((l) => l.contact_id),
        )
      ).map((c) => [c.id, c]),
    );
    const automacoes = await db
      .from("followup_flow_pointers")
      .select("id, name, status")
      .eq("organization_id", org)
      .eq("trigger_config->params->config->filtro->>campanha_id", id.data)
      .order("name");
    if (automacoes.error) throw new Error(automacoes.error.message);
    return ok(
      {
        painel: painelDaLista(leads, agora),
        leads: pagina.flatMap((l) => {
          const c = clientes.get(l.contact_id);
          return c
            ? [
                {
                  contact_id: l.contact_id,
                  nome: c.nome,
                  telefone: c.telefone,
                  abordado_em: l.abordado_em,
                  respondeu_em: l.respondeu_em,
                },
              ]
            : [];
        }),
        automacoes: (automacoes.data ?? []).map((a) => ({
          id: a.id as string,
          nome: a.name as string,
          ligada: a.status === "active",
        })),
      },
      { requestId },
    );
  } catch (e) {
    return falhaDasListas(e, requestId);
  }
}
