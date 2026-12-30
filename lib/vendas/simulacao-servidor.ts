/**
 * O cliente simulado no servidor: usa a chave de IA que a agência deu à empresa, respeita o teto do mês e um limite por
 * pessoa, e registra o gasto na conta comum (`guia_estudos_ia_uso`, com `estudo = simulacao`). A conversa não é guardada.
 */
import { generateText, type ModelMessage } from "ai";

import { MODELO_PADRAO } from "@/lib/guia/estudos";
import { chaveDoCliente } from "@/lib/ia-da-agencia/servidor";
import { custoDaChamada, modeloDe, registrarUso, tetoAtingido } from "@/lib/ia-da-agencia/uso";
import { logger } from "@/lib/logger";
import { lerPublicado, ofertaDoDocumento } from "@/lib/marketing/blocos-no-documento";
import { lerChaveDePagina } from "@/lib/marketing/modulos";
import type { createAdminClient } from "@/lib/supabase/admin";

import { aprovadas, montarBanco } from "./banco";
import { lerLinhas, lerOfertas, lerOuvidas } from "./guardado";
import {
  clientePorId,
  conversaEmTexto,
  falasDoVendedor,
  instrucoesDaAvaliacao,
  instrucoesDoCliente,
  lerAvaliacao,
  lerFalaDoCliente,
  type Avaliacao,
  type Cenario,
  type DesfechoDaConversa,
  type OQueSeVende,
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

async function chamadasDoDia(db: Db, org: string, userId: string): Promise<number> {
  const { count, error } = await db
    .from("guia_estudos_ia_uso")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", org)
    .eq("criado_por", userId)
    .eq("estudo", TRABALHO)
    .gte("created_at", new Date(Date.now() - 86_400_000).toISOString());
  if (error) throw new Error(error.message);
  return count ?? 0;
}

export type Impedimento = "sem_chave" | "teto_do_mes" | "limite_do_dia";

export async function situacaoDaSimulacao(
  db: Db,
  org: string,
  userId: string,
): Promise<Impedimento | null> {
  const chave = await chaveDoCliente(org, db);
  if (!chave) return "sem_chave";
  if (await tetoAtingido(db, chave.chaveId)) return "teto_do_mes";
  return (await chamadasDoDia(db, org, userId)) >= PARA_COMECAR ? "limite_do_dia" : null;
}

/** O que a oferta publicada diz, em texto corrido. Página de outra empresa ou não publicada não entra. */
async function lerVenda(db: Db, org: string, c: Cenario): Promise<OQueSeVende | null> {
  if (c.oferta === null) return { nome: c.produto, detalhes: "" };
  if (lerChaveDePagina(c.oferta)?.tipo !== "oferta") return null;
  const { data, error } = await db
    .from("marketing_pages")
    .select("title, published_blocks")
    .eq("organization_id", org)
    .eq("module_key", c.oferta)
    .not("published_blocks", "is", null)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const o = ofertaDoDocumento(lerPublicado(data.published_blocks));
  const linhas: [string, string | undefined][] = o
    ? [
        ["Resumo", o.resumo],
        ["Promessa", o.promessa],
        ["Para quem é", o.paraQuem],
        ["Para quem não é", o.naoEParaQuem],
        ["Inclui", o.inclui.join("; ")],
        ["Não inclui", o.naoInclui.join("; ")],
        ["Entregas", o.entregaveis.map((e) => e.nome).join("; ")],
        ["Prazo", o.prazo],
        ["Preço", [o.preco.valor, o.preco.condicoes].filter(Boolean).join(". ")],
        ["Garantia", o.garantia],
        ["Nunca prometer", o.nuncaPrometer.join("; ")],
      ]
    : [];
  return {
    nome: String(data.title ?? "").trim() || "Oferta da empresa",
    detalhes: linhas
      .filter(([, v]) => v?.trim())
      .map(([r, v]) => `${r}: ${v}`)
      .join("\n"),
  };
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
  const chave = await chaveDoCliente(org, db);
  if (!chave) return { ok: false, motivo: "sem_chave" };
  const falas = falasDoVendedor(conversa);
  const comecando = acao === "responder" && falas === 1;
  const [estourou, chamadas, venda, { linhas }, ofertas, ouvidas] = await Promise.all([
    tetoAtingido(db, chave.chaveId),
    chamadasDoDia(db, org, userId),
    lerVenda(db, org, cenario),
    lerLinhas(db, org),
    lerOfertas(db, org),
    lerOuvidas(db, org),
  ]);
  if (estourou) return { ok: false, motivo: "teto_do_mes" };
  if (chamadas >= (comecando ? PARA_COMECAR : PARA_QUALQUER_COISA))
    return { ok: false, motivo: "limite_do_dia" };
  if (!venda) return { ok: false, motivo: "sem_oferta" };

  const cliente = clientePorId(cenario.cliente);
  const objecoes = aprovadas(montarBanco({ linhas, ofertas, ouvidas }).itens).filter((i) =>
    cenario.objecoes.includes(i.chave),
  );
  const modelo = chave.modelo ?? MODELO_PADRAO[chave.provider] ?? "";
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

  let bruto: string;
  try {
    const r = await generateText({
      model: modeloDe(chave.provider, chave.apiKey, modelo),
      system:
        acao === "avaliar"
          ? instrucoesDaAvaliacao(cliente, venda, objecoes)
          : instrucoesDoCliente(cliente, venda, objecoes),
      messages: mensagens,
      // Com folga: o que o modelo pensa antes de escrever também conta aqui.
      maxOutputTokens: acao === "avaliar" ? 8000 : 3000,
      // Conversa curta não pede reflexão longa: responde mais rápido e gasta menos. Só os Claude 5 têm este ajuste.
      ...(chave.provider === "anthropic" && /^claude-(sonnet|opus|fable|haiku)-5/.test(modelo)
        ? { providerOptions: { anthropic: { effort: acao === "avaliar" ? "medium" : "low" } } }
        : {}),
      abortSignal: AbortSignal.timeout(acao === "avaliar" ? 55_000 : 40_000),
    });
    bruto = r.text;
    const entrada = r.usage?.inputTokens ?? 0;
    const saida = r.usage?.outputTokens ?? 0;
    await registrarUso(db, {
      orgId: org,
      userId,
      trabalho: TRABALHO,
      chave,
      modelo,
      tokensEntrada: entrada,
      tokensSaida: saida,
      custoCents: await custoDaChamada(modelo, entrada, saida),
    });
  } catch (e) {
    logger.warn("[vendas] a IA do cliente simulado falhou", {
      provider: chave.provider,
      modelo,
      erro: e instanceof Error ? e.name : "desconhecido",
    });
    return { ok: false, motivo: "ia_falhou" };
  }

  if (acao === "avaliar") {
    const avaliacao = lerAvaliacao(bruto, conversa);
    return avaliacao ? { ok: true, acao, avaliacao } : { ok: false, motivo: "ia_falhou" };
  }
  const { texto, fim } = lerFalaDoCliente(bruto, falas);
  return texto ? { ok: true, acao, texto, fim } : { ok: false, motivo: "ia_falhou" };
}
