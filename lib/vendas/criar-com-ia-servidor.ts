/**
 * Cria cartões e situações com a IA da agência e guarda, sempre sem aprovar. Server-only.
 * Antes de gastar, confere se há onde guardar. O gasto entra na conta comum (`guia_estudos_ia_uso`).
 */
import { randomUUID } from "node:crypto";

import { chamadasDoDia, gerarComAChave } from "@/lib/ia-da-agencia/gerar";
import type { createAdminClient } from "@/lib/supabase/admin";

import { CHAVE_DA_IA, montarBanco } from "./banco";
import {
  conteudoDaSituacaoSchema,
  instrucoesDasSituacoes,
  instrucoesDosCartoes,
  lerCartoes,
  lerSituacoes,
  type OQueCriar,
  type SituacaoDaEmpresa,
} from "./criar-com-ia";
import { faltaOBanco, lerLinhas, lerOfertas, lerOuvidas } from "./guardado";
import { lerOfertaParaIa } from "./oferta-para-ia";
import { SITUACOES } from "./situacoes";

type Db = ReturnType<typeof createAdminClient>;

const TRABALHOS: Record<OQueCriar, string> = {
  cartoes: "vendas-cartoes",
  situacoes: "vendas-situacoes",
};
/** Por empresa, em 24 horas, somando os dois. */
const LIMITE_DO_DIA = 20;
/** As sem resposta que entram por vez: sobra lugar para cartões novos. */
const SEM_RESPOSTA_POR_VEZ = 4;

export async function lerSituacoesDaEmpresa(
  db: Db,
  org: string,
): Promise<{
  situacoes: (SituacaoDaEmpresa & { chaveDaOferta: string | null })[];
  semBanco: boolean;
}> {
  const r = await db
    .from("vendas_situacoes")
    .select("id, oferta, conteudo, aprovada")
    .eq("organization_id", org)
    .order("created_at", { ascending: false })
    .limit(200);
  if (faltaOBanco(r.error)) return { situacoes: [], semBanco: true };
  if (r.error) throw new Error(r.error.message);
  const linhas = r.data as {
    id: string;
    oferta: string | null;
    conteudo: unknown;
    aprovada: boolean;
  }[];
  return {
    semBanco: false,
    situacoes: linhas.flatMap((l) => {
      const c = conteudoDaSituacaoSchema.safeParse(l.conteudo);
      return c.success
        ? [
            {
              situacao: { id: l.id, ...c.data },
              oferta: null,
              chaveDaOferta: l.oferta,
              aprovada: l.aprovada,
            },
          ]
        : [];
    }),
  };
}

export type ResultadoDeCriar =
  | { ok: true; criadas: number }
  | {
      ok: false;
      motivo:
        | "sem_chave"
        | "teto_do_mes"
        | "limite_do_dia"
        | "sem_oferta"
        | "oferta_vazia"
        | "sem_banco"
        | "ia_falhou"
        | "nada_novo";
    };

export async function criarComIa(
  db: Db,
  org: string,
  userId: string,
  { oque, oferta }: { oque: OQueCriar; oferta: string },
): Promise<ResultadoDeCriar> {
  const [venda, chamadas] = await Promise.all([
    lerOfertaParaIa(db, org, oferta),
    chamadasDoDia(db, org, Object.values(TRABALHOS)),
  ]);
  if (!venda) return { ok: false, motivo: "sem_oferta" };
  if (!venda.detalhes) return { ok: false, motivo: "oferta_vazia" };
  if (chamadas >= LIMITE_DO_DIA) return { ok: false, motivo: "limite_do_dia" };
  const pedir = (instrucoes: string) =>
    gerarComAChave(db, {
      orgId: org,
      userId,
      trabalho: TRABALHOS[oque],
      instrucoes,
      mensagens: [{ role: "user", content: "Pode criar." }],
      maximo: 16_000,
      prazoMs: 110_000,
      esforco: "medium",
    });
  return oque === "cartoes" ? cartoes() : situacoes();

  async function cartoes(): Promise<ResultadoDeCriar> {
    const [{ linhas, semBanco }, ofertas, ouvidas] = await Promise.all([
      lerLinhas(db, org),
      lerOfertas(db, org),
      lerOuvidas(db, org),
    ]);
    if (semBanco) return { ok: false, motivo: "sem_banco" };
    const { itens, escondidas } = montarBanco({ linhas, ofertas, ouvidas });
    const semResposta = itens
      .filter((i) => i.situacao === "falta" && (!i.oferta || i.oferta === oferta))
      .slice(0, SEM_RESPOSTA_POR_VEZ);
    const alvos = new Set(semResposta.map((i) => i.chave));
    // As escondidas entram: o gerente já disse que não quer.
    const jaTem = [...itens.filter((i) => !alvos.has(i.chave)), ...escondidas].map(
      (i) => i.objecao,
    );
    const r = await pedir(instrucoesDosCartoes(venda!, jaTem, semResposta));
    if (!r.ok) return r;
    const novos = lerCartoes(r.texto, jaTem, semResposta);
    if (!novos.length) return { ok: false, motivo: "nada_novo" };
    const linha = ({ n, ...c }: (typeof novos)[number]) => {
      const alvo = n === null ? null : semResposta[n - 1]!;
      return {
        organization_id: org,
        chave: alvo?.chave ?? `${CHAVE_DA_IA}${randomUUID()}`,
        ...c,
        oferta: alvo ? alvo.oferta : oferta,
        aprovada: false,
        oculta: false,
        criada_por: userId,
        updated_at: new Date().toISOString(),
      };
    };
    const gravar = novos.map(linha);
    const { error } = await db
      .from("vendas_objecoes")
      .upsert(gravar, { onConflict: "organization_id,chave", ignoreDuplicates: true });
    if (error) throw new Error(error.message);
    // As que já tinham linha: só se ninguém respondeu enquanto a IA escrevia.
    for (const g of gravar.filter((x) => alvos.has(x.chave))) {
      const u = await db
        .from("vendas_objecoes")
        .update(g)
        .eq("organization_id", org)
        .eq("chave", g.chave)
        .eq("resposta", "")
        .eq("oculta", false);
      if (u.error) throw new Error(u.error.message);
    }
    return { ok: true, criadas: gravar.length };
  }

  async function situacoes(): Promise<ResultadoDeCriar> {
    const { situacoes: daEmpresa, semBanco } = await lerSituacoesDaEmpresa(db, org);
    if (semBanco) return { ok: false, motivo: "sem_banco" };
    const jaTem = [...SITUACOES, ...daEmpresa.map((s) => s.situacao)].map((s) => s.titulo);
    const r = await pedir(instrucoesDasSituacoes(venda!, jaTem));
    if (!r.ok) return r;
    const novas = lerSituacoes(r.texto, jaTem);
    if (!novas.length) return { ok: false, motivo: "nada_novo" };
    const { error } = await db
      .from("vendas_situacoes")
      .insert(
        novas.map((conteudo) => ({ organization_id: org, oferta, conteudo, criada_por: userId })),
      );
    if (error) throw new Error(error.message);
    return { ok: true, criadas: novas.length };
  }
}
