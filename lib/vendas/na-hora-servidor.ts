/**
 * A sugestão da IA durante a reunião. Server-only. O que o cliente falou não é guardado: só o gasto entra em
 * `guia_estudos_ia_uso`, com `estudo = vendas-na-hora`.
 */
import { chamadasDoDia, gerarComAChave } from "@/lib/ia-da-agencia/gerar";
import type { createAdminClient } from "@/lib/supabase/admin";

import { montarBanco } from "./banco";
import { lerLinhas, lerOfertas } from "./guardado";
import { lerLicoesEditadas } from "./metodos-guardados";
import {
  acharNoBanco,
  daOferta,
  instrucoesNaHora,
  lerRespostaNaHora,
  type PedidoNaHora,
  type RespostaNaHora,
} from "./na-hora";
import { lerOfertaParaIa } from "./oferta-para-ia";
import { tecnicasEmVigor } from "./tecnicas";

const TRABALHO = "vendas-na-hora";
/** Por pessoa, em 24 horas. */
const LIMITE_DO_DIA = 60;
/** Quantas prontas a IA lê: as mais parecidas primeiro. Mais que isso só deixa a resposta lenta. */
const PRONTAS_NO_PEDIDO = 60;

export type ResultadoNaHora =
  | ({ ok: true } & RespostaNaHora)
  | {
      ok: false;
      motivo: "sem_chave" | "teto_do_mes" | "limite_do_dia" | "sem_oferta" | "ia_falhou";
    };

export async function responderNaHora(
  db: ReturnType<typeof createAdminClient>,
  org: string,
  userId: string,
  { ouviu, oferta, etapa }: PedidoNaHora,
): Promise<ResultadoNaHora> {
  const [chamadas, venda, { linhas }, ofertas, textos] = await Promise.all([
    chamadasDoDia(db, org, [TRABALHO], userId),
    oferta ? lerOfertaParaIa(db, org, oferta) : null,
    lerLinhas(db, org),
    lerOfertas(db, org),
    // Sem elas, valem as técnicas do aplicativo: a resposta não pode esperar por isso.
    lerLicoesEditadas().catch(() => null),
  ]);
  const tecnicas = tecnicasEmVigor(textos?.tecnicasEditadas ?? {}, textos?.tecnicasNovas);
  if (chamadas >= LIMITE_DO_DIA) return { ok: false, motivo: "limite_do_dia" };
  if (oferta && !venda) return { ok: false, motivo: "sem_oferta" };

  const todas = daOferta(montarBanco({ linhas, ofertas, ouvidas: [] }).itens, oferta);
  const parecidas = acharNoBanco(todas, ouviu, PRONTAS_NO_PEDIDO).map((x) => x.item);
  const prontas = [...new Set([...parecidas, ...todas])].slice(0, PRONTAS_NO_PEDIDO);
  const r = await gerarComAChave(db, {
    orgId: org,
    userId,
    trabalho: TRABALHO,
    instrucoes: instrucoesNaHora(venda, prontas, etapa, tecnicas),
    mensagens: [{ role: "user", content: `<ouviu>${ouviu.replace(/[<>]/g, " ")}</ouviu>` }],
    maximo: 3000,
    prazoMs: 30_000,
    // O cliente está esperando do outro lado.
    esforco: "low",
  });
  if (!r.ok) return r;
  const lida = lerRespostaNaHora(r.texto, prontas, oferta, tecnicas);
  return lida ? { ok: true, ...lida } : { ok: false, motivo: "ia_falhou" };
}
