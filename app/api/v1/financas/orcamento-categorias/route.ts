/**
 * /api/v1/financas/orcamento-categorias — orçamento por categoria, mês a mês.
 *   GET ?ano=AAAA   { valores: { "categoriaId|AAAA-MM": centavos }, modos: { categoriaId: { modo, total, fixos } } }
 *                   (`valores` traz todos os meses; `modos` só os do ano pedido, com `fixos` de 0 a 11)
 *   PUT { acao: "meses" | "ano" | "ajustar_mes", categoria, valor_cents, ... }   valor 0 tira o orçamento
 *
 * No modo ANUAL o total do ano é fixo: ajustar um mês redistribui o resto nos meses ainda não mexidos.
 */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { chaveOrc, dividirNoAno, redistribuirAnual } from "@/lib/financas/orcamentoCategorias";
import {
  autorizarFinancas,
  lerCorpo,
  lerTodas,
  respostaDeErroDoBanco,
} from "@/lib/financas/servidor";
import { orcamentoCategoriaSchema } from "@/lib/financas/validacao";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

const mesesDoAno = (ano: number) =>
  Array.from({ length: 12 }, (_, i) => `${ano}-${String(i + 1).padStart(2, "0")}`);

export async function GET(req: NextRequest): Promise<Response> {
  const a = await autorizarFinancas(false);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const ano = z.coerce
    .number()
    .int()
    .min(2000)
    .max(2100)
    .optional()
    .safeParse(new URL(req.url).searchParams.get("ano") ?? undefined);
  if (!ano.success) return fail("validation_failed", "Ano inválido.", 422, { requestId });
  const [valores, modos] = await Promise.all([
    lerTodas<{ category_id: string; mes: string; valor_cents: number }>((de, ate) =>
      supabase
        .from("fin_orcamento_categoria_mes")
        .select("category_id,mes,valor_cents")
        .eq("organization_id", orgId)
        .order("category_id")
        .order("mes")
        .range(de, ate),
    ),
    ano.data === undefined
      ? Promise.resolve({ data: [], error: null })
      : supabase
          .from("fin_orcamento_categoria_ano")
          .select("category_id,modo,total_cents,fixos")
          .eq("organization_id", orgId)
          .eq("ano", ano.data),
  ]);
  const erro = valores.error ?? modos.error;
  if (erro) return respostaDeErroDoBanco(erro, requestId, "orcamento_categorias.ler");
  return ok(
    {
      valores: Object.fromEntries(
        valores.data.map((l) => [
          chaveOrc(l.category_id, String(l.mes).slice(0, 7)),
          Number(l.valor_cents),
        ]),
      ),
      modos: Object.fromEntries(
        (modos.data ?? []).map((l) => [
          l.category_id as string,
          {
            modo: l.modo as "anual" | "mensal",
            total: Number(l.total_cents),
            fixos: ((l.fixos as number[] | null) ?? []).map((m) => m - 1),
          },
        ]),
      ),
    },
    { requestId },
  );
}

export async function PUT(req: NextRequest): Promise<Response> {
  // a guarda do modo somente leitura do suporte vem ANTES de qualquer efeito
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarFinancas(true);
  if (!a.ok) return a.response;
  const { supabase, orgId, requestId } = a.ctx;
  const corpo = await lerCorpo(req, orcamentoCategoriaSchema, requestId);
  if (!corpo.ok) return corpo.response;
  const c = corpo.dados;

  /** Grava os meses com valor e tira os que ficaram em zero. */
  const gravarMeses = async (linhas: { mes: string; valor: number }[]) => {
    const com = linhas.filter((l) => l.valor > 0);
    const sem = linhas.filter((l) => l.valor <= 0);
    if (com.length > 0) {
      const { error } = await supabase.from("fin_orcamento_categoria_mes").upsert(
        com.map((l) => ({
          organization_id: orgId,
          category_id: c.categoria,
          mes: `${l.mes}-01`,
          valor_cents: l.valor,
        })),
        { onConflict: "category_id,mes" },
      );
      if (error) return error;
    }
    if (sem.length > 0) {
      const { error } = await supabase
        .from("fin_orcamento_categoria_mes")
        .delete()
        .eq("organization_id", orgId)
        .eq("category_id", c.categoria)
        .in(
          "mes",
          sem.map((l) => `${l.mes}-01`),
        );
      if (error) return error;
    }
    return null;
  };
  const gravarModo = async (
    ano: number,
    m: { modo: "anual" | "mensal"; total: number; fixos: number[] } | null,
  ) =>
    m === null
      ? (
          await supabase
            .from("fin_orcamento_categoria_ano")
            .delete()
            .eq("organization_id", orgId)
            .eq("category_id", c.categoria)
            .eq("ano", ano)
        ).error
      : (
          await supabase.from("fin_orcamento_categoria_ano").upsert(
            {
              organization_id: orgId,
              category_id: c.categoria,
              ano,
              modo: m.modo,
              total_cents: m.total,
              fixos: m.fixos.map((i) => i + 1),
            },
            { onConflict: "category_id,ano" },
          )
        ).error;

  let erro: { code?: string; message?: string } | null = null;
  if (c.acao === "meses") {
    erro = await gravarMeses(c.meses.map((mes) => ({ mes, valor: c.valor_cents })));
  } else if (c.acao === "ano") {
    const valores =
      c.modo === "anual" ? dividirNoAno(c.valor_cents) : Array<number>(12).fill(c.valor_cents);
    erro =
      (await gravarMeses(mesesDoAno(c.ano).map((mes, i) => ({ mes, valor: valores[i] ?? 0 })))) ??
      (await gravarModo(
        c.ano,
        c.valor_cents > 0
          ? {
              modo: c.modo,
              total: c.modo === "anual" ? c.valor_cents : c.valor_cents * 12,
              fixos: [],
            }
          : null,
      ));
  } else {
    const ano = Number(c.mes.slice(0, 4));
    const { data: modo, error } = await supabase
      .from("fin_orcamento_categoria_ano")
      .select("modo,total_cents,fixos")
      .eq("organization_id", orgId)
      .eq("category_id", c.categoria)
      .eq("ano", ano)
      .maybeSingle();
    if (error) return respostaDeErroDoBanco(error, requestId, "orcamento_categorias.mudar");
    if (modo?.modo !== "anual") {
      erro = await gravarMeses([{ mes: c.mes, valor: c.valor_cents }]);
    } else {
      const meses = mesesDoAno(ano);
      const atuais = await supabase
        .from("fin_orcamento_categoria_mes")
        .select("mes,valor_cents")
        .eq("organization_id", orgId)
        .eq("category_id", c.categoria)
        .gte("mes", `${ano}-01-01`)
        .lte("mes", `${ano}-12-01`);
      if (atuais.error)
        return respostaDeErroDoBanco(atuais.error, requestId, "orcamento_categorias.mudar");
      const porMes = new Map(
        (atuais.data ?? []).map((l) => [String(l.mes).slice(0, 7), Number(l.valor_cents)]),
      );
      const r = redistribuirAnual(
        meses.map((m) => porMes.get(m) ?? 0),
        Number(modo.total_cents),
        ((modo.fixos as number[] | null) ?? []).map((m) => m - 1),
        Number(c.mes.slice(5, 7)) - 1,
        c.valor_cents,
      );
      erro =
        (await gravarMeses(meses.map((mes, i) => ({ mes, valor: r.valores[i] ?? 0 })))) ??
        (await gravarModo(ano, { modo: "anual", total: r.total, fixos: r.fixos }));
    }
  }
  if (erro) return respostaDeErroDoBanco(erro, requestId, "orcamento_categorias.mudar");
  const category_id = c.categoria;
  await audit({
    action: "financas.orcamento_categoria_alterado",
    resourceType: "fin_category",
    resourceId: category_id,
    requestId,
    metadata: { acao: c.acao, valor_cents: c.valor_cents },
  });
  return ok({ saved: true }, { requestId });
}
