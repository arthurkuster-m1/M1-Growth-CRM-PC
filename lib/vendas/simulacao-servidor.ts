/**
 * O cliente simulado no servidor: usa a chave de IA que a agência deu à empresa, respeita o teto do mês e um limite por
 * pessoa, e registra o gasto na conta comum (`guia_estudos_ia_uso`, com `estudo = simulacao`). A conversa não é guardada.
 */
import type { ModelMessage } from "ai";

import { chamadasDoDia, gerarComAChave } from "@/lib/ia-da-agencia/gerar";
import { chaveDoCliente } from "@/lib/ia-da-agencia/servidor";
import { tetoAtingido } from "@/lib/ia-da-agencia/uso";
import type { createAdminClient } from "@/lib/supabase/admin";

import { aprovadas, montarBanco } from "./banco";
import { lerLinhas, lerOfertas, lerOuvidas } from "./guardado";
import { lerOfertaParaIa } from "./oferta-para-ia";
import {
  clientePorId,
  conversaEmTexto,
  falasDoVendedor,
  instrucoesDaAvaliacao,
  instrucoesDoCliente,
  lerAvaliacao,
  lerFalaDoCliente,
  type Avaliacao,
  type DesfechoDaConversa,
  type PedidoDaSimulacao,
} from "./simulacao";

type Db = ReturnType<typeof createAdminClient>;
const TRABALHO = "simulacao";

/**
 * Chamadas de IA por pessoa em 24 horas: perto de seis conversas. Quem já começou termina: o limite barra a conversa
 * nova; o teto de cima só existe para ninguém contornar a tela.
 */
const PARA_COMECAR = 60;
const PARA_QUALQUER_COISA = 90;

export type Impedimento = "sem_chave" | "teto_do_mes" | "limite_do_dia";

export async function situacaoDaSimulacao(
  db: Db,
  org: string,
  userId: string,
): Promise<Impedimento | null> {
  const chave = await chaveDoCliente(org, db);
  if (!chave) return "sem_chave";
  if (await tetoAtingido(db, chave.chaveId)) return "teto_do_mes";
  return (await chamadasDoDia(db, org, [TRABALHO], userId)) >= PARA_COMECAR
    ? "limite_do_dia"
    : null;
}

export type ResultadoDaSimulacao =
  | { ok: true; acao: "responder"; texto: string; fim: DesfechoDaConversa | null }
  | { ok: true; acao: "avaliar"; avaliacao: Avaliacao }
  | { ok: false; motivo: Impedimento | "sem_oferta" | "ia_falhou" };

export async function simular(
  db: Db,
  org: string,
  userId: string,
  { acao, cenario, conversa }: PedidoDaSimulacao,
): Promise<ResultadoDaSimulacao> {
  const falas = falasDoVendedor(conversa);
  const comecando = acao === "responder" && falas === 1;
  const [chamadas, venda, { linhas }, ofertas, ouvidas] = await Promise.all([
    chamadasDoDia(db, org, [TRABALHO], userId),
    cenario.oferta === null
      ? { nome: cenario.produto, detalhes: "" }
      : lerOfertaParaIa(db, org, cenario.oferta),
    lerLinhas(db, org),
    lerOfertas(db, org),
    lerOuvidas(db, org),
  ]);
  if (chamadas >= (comecando ? PARA_COMECAR : PARA_QUALQUER_COISA))
    return { ok: false, motivo: "limite_do_dia" };
  if (!venda) return { ok: false, motivo: "sem_oferta" };

  const cliente = clientePorId(cenario.cliente);
  const objecoes = aprovadas(montarBanco({ linhas, ofertas, ouvidas }).itens).filter((i) =>
    cenario.objecoes.includes(i.chave),
  );
  const mensagens: ModelMessage[] =
    acao === "avaliar"
      ? [{ role: "user", content: `<conversa>\n${conversaEmTexto(conversa)}\n</conversa>` }]
      : [
          // O cliente abre, mas alguns provedores exigem que a primeira mensagem seja de quem pede.
          { role: "user", content: "(A conversa começa.)" },
          ...conversa.map((f): ModelMessage => ({
            role: f.de === "vendedor" ? "user" : "assistant",
            content: f.texto,
          })),
        ];
  const base = { orgId: org, userId, trabalho: TRABALHO, mensagens };
  const r = await gerarComAChave(
    db,
    acao === "avaliar"
      ? {
          ...base,
          instrucoes: instrucoesDaAvaliacao(cliente, venda, objecoes),
          maximo: 8000,
          prazoMs: 55_000,
          esforco: "medium",
        }
      : {
          ...base,
          instrucoes: instrucoesDoCliente(cliente, venda, objecoes),
          maximo: 3000,
          prazoMs: 40_000,
          esforco: "low",
        },
  );
  if (!r.ok) return r;

  if (acao === "avaliar") {
    const avaliacao = lerAvaliacao(r.texto, conversa);
    return avaliacao ? { ok: true, acao, avaliacao } : { ok: false, motivo: "ia_falhou" };
  }
  const { texto, fim } = lerFalaDoCliente(r.texto, falas);
  return texto ? { ok: true, acao, texto, fim } : { ok: false, motivo: "ia_falhou" };
}
