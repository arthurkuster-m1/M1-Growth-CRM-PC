/**
 * GET  /api/v1/treino-de-vendas/objecoes — o banco de objeções da empresa, já montado (`lib/vendas/banco.ts`).
 * POST /api/v1/treino-de-vendas/objecoes — uma ação (`acaoNoBancoSchema`). O gerente grava aprovada, ajusta e
 * esconde; o vendedor só sugere uma nova, que espera o gerente.
 */
import { randomUUID } from "node:crypto";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { acaoNoBancoSchema, montarBanco, paraVendedor } from "@/lib/vendas/banco";
import {
  falhaDeVendas,
  faltaOBanco,
  lerLinhas,
  lerOfertas,
  lerOuvidas,
  portaDeVendas,
  semOBanco,
} from "@/lib/vendas/guardado";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const porta = await portaDeVendas(false);
  if (!porta.ok) return porta.response;
  const { db, org, gerente, requestId } = porta;
  try {
    const [{ linhas, semBanco }, ofertas, ouvidas] = await Promise.all([
      lerLinhas(db, org),
      lerOfertas(db, org),
      // O Guia é do gerente: o que foi ouvido lá só vira item para todos depois de respondido.
      gerente ? lerOuvidas(db, org) : [],
    ]);
    const { itens, escondidas } = montarBanco({ linhas, ofertas, ouvidas });
    return ok(
      {
        itens: gerente ? itens : itens.filter(paraVendedor),
        escondidas: gerente ? escondidas : [],
        ofertas: ofertas.map(({ chave, titulo }) => ({ chave, titulo })),
        podeEditar: gerente,
        semBanco,
      },
      { requestId },
    );
  } catch (e) {
    return falhaDeVendas(e, requestId);
  }
}

export async function POST(req: Request): Promise<Response> {
  const porta = await portaDeVendas(true);
  if (!porta.ok) return porta.response;
  const { db, org, userId, gerente, requestId } = porta;
  const corpo = acaoNoBancoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", "Dados inválidos.", 422, { requestId });
  const a = corpo.data;
  if (!gerente && (a.acao !== "salvar" || a.chave)) {
    return fail("forbidden", "Só o gerente pode mudar o banco de objeções.", 403, { requestId });
  }
  const chave = a.chave ?? `minha:${randomUUID()}`;
  let erro;
  if (a.acao === "tirar") {
    ({ error: erro } = await db
      .from("vendas_objecoes")
      .delete()
      .eq("organization_id", org)
      .eq("chave", chave));
  } else {
    const { acao, chave: _chave, ...conteudo } = a;
    ({ error: erro } = await db.from("vendas_objecoes").upsert(
      {
        organization_id: org,
        chave,
        ...conteudo,
        aprovada: gerente,
        oculta: acao === "esconder",
        criada_por: userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,chave" },
    ));
  }
  if (faltaOBanco(erro)) return semOBanco(requestId);
  if (erro) return falhaDeVendas(erro, requestId);
  void audit({
    action: a.acao === "salvar" ? "vendas.objecao_salva" : "vendas.objecao_retirada",
    actorUserId: userId,
    organizationId: org,
    resourceType: "vendas_objecao",
    requestId,
    metadata: { chave, acao: a.acao, aprovada: gerente },
  });
  return ok({ chave }, { requestId });
}
