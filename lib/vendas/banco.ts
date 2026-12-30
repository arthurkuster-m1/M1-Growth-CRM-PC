/**
 * O BANCO DE OBJEÇÕES: junta a base da agência, as objeções das ofertas publicadas, as ouvidas nas conversas de
 * validação e as da própria empresa. Cada uma tem uma `chave`; a linha gravada com a mesma chave vale por cima
 * (ajuste) ou some da lista (`oculta`). Só a aprovada vai para os jogos e para a oferta. Funções PURAS.
 */
import { z } from "zod";

import { BASE_DE_OBJECOES } from "./base-de-objecoes";
import { IDS_DAS_OBJECOES, type TipoDeObjecao } from "./objecoes";

const texto = (max: number) => z.string().trim().max(max).default("");
const chaveSchema = z
  .string()
  .regex(/^(base|oferta|validacao|minha):.+$/)
  .max(300);

export const conteudoSchema = z.object({
  tipo: z.enum(IDS_DAS_OBJECOES),
  objecao: z.string().trim().min(1).max(200),
  significado: texto(400),
  resposta: texto(600),
  pergunta: texto(300),
  evitar: texto(400),
  /** A página da oferta a que pertence; vazio = vale para todas. */
  oferta: z.string().trim().max(200).nullable().default(null),
});
export type ConteudoDaObjecao = z.infer<typeof conteudoSchema>;

export const acaoNoBancoSchema = z.discriminatedUnion("acao", [
  conteudoSchema.extend({ acao: z.literal("salvar"), chave: chaveSchema.nullable().default(null) }),
  conteudoSchema.extend({ acao: z.literal("esconder"), chave: chaveSchema }),
  /** Tira a linha gravada: a da empresa some; a ajustada ou escondida volta ao original. */
  z.object({ acao: z.literal("tirar"), chave: chaveSchema }),
]);
export type AcaoNoBanco = z.infer<typeof acaoNoBancoSchema>;

export interface LinhaDoBanco extends ConteudoDaObjecao {
  chave: string;
  aprovada: boolean;
  oculta: boolean;
}
export interface OfertaComObjecoes {
  chave: string;
  titulo: string;
  objecoes: ReadonlyArray<{ objecao: string; resposta: string }>;
}
export interface ObjecaoOuvida {
  id: string;
  tipo: TipoDeObjecao;
  frase: string;
}

export interface ItemDoBanco extends ConteudoDaObjecao {
  chave: string;
  origem: "base" | "oferta" | "validacao" | "minha";
  /** `falta`: ainda sem resposta. `sugestao`: escrita por vendedor, esperando o gerente. */
  situacao: "aprovada" | "sugestao" | "falta";
  /** Tem linha gravada por cima do original. */
  ajustada: boolean;
}

export const normalizar = (s: string): string =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const origemDa = (chave: string): ItemDoBanco["origem"] =>
  chave.slice(0, chave.indexOf(":")) as ItemDoBanco["origem"];
export const chaveDaOferta = (oferta: string, objecao: string): string =>
  `oferta:${oferta}:${normalizar(objecao).replace(/ /g, "-")}`.slice(0, 300);

/** A objeção da oferta não diz o tipo: as palavras dela dão um palpite, e o gerente pode trocar. */
export function tipoPeloTexto(frase: string): TipoDeObjecao {
  const s = ` ${normalizar(frase)} `;
  if (
    / (caro|cara|salgado|grana|custa|preco|valor|dinheiro|desconto|barato|pagar|parcel\w*|orcamento) /.test(
      s,
    )
  )
    return "preco";
  if (/ (socio|socia|marido|esposa|mulher|familia|casa|chefe|decido|decide) /.test(s))
    return "decisor";
  if (/ (ja tenho|ja temos|ja faco|agencia|contrato|eu mesmo) /.test(s)) return "ja_tem";
  if (/ (tempo|correria|demora\w*|rapido) /.test(s)) return "tempo";
  if (/ (funciona|garantia|garante|confi\w*|resultado|ja tentei|golpe|conheco) /.test(s))
    return "confianca";
  if (/ (pensar|prioridade|depois|mes que vem|agora nao|urgente) /.test(s)) return "prioridade";
  return "outra";
}

const VAZIO = { significado: "", resposta: "", pergunta: "", evitar: "", oferta: null } as const;

export function montarBanco({
  linhas,
  ofertas,
  ouvidas,
}: {
  linhas: readonly LinhaDoBanco[];
  ofertas: readonly OfertaComObjecoes[];
  ouvidas: readonly ObjecaoOuvida[];
}): { itens: ItemDoBanco[]; escondidas: { chave: string; objecao: string }[] } {
  const gravadas = new Map(linhas.map((l) => [l.chave, l]));
  const originais = new Map<string, ConteudoDaObjecao>();
  // A mesma frase entra uma vez só, venha de onde vier.
  const frases = new Set(linhas.map((l) => normalizar(l.objecao)));

  for (const { chave, ...c } of BASE_DE_OBJECOES) {
    if (!gravadas.has(chave) && frases.has(normalizar(c.objecao))) continue;
    originais.set(chave, { ...c, oferta: null });
    frases.add(normalizar(c.objecao));
  }
  for (const o of ofertas)
    for (const { objecao, resposta } of o.objecoes) {
      const chave = chaveDaOferta(o.chave, objecao);
      if (!normalizar(objecao)) continue;
      if (!gravadas.has(chave) && frases.has(normalizar(objecao))) continue;
      const tipo = tipoPeloTexto(objecao);
      originais.set(chave, { ...VAZIO, tipo, objecao, resposta, oferta: o.chave });
      frases.add(normalizar(objecao));
    }
  for (const v of ouvidas) {
    const chave = `validacao:${v.id}`;
    const objecao = v.frase.trim().slice(0, 200);
    if (!normalizar(objecao)) continue;
    if (!gravadas.has(chave) && frases.has(normalizar(objecao))) continue;
    originais.set(chave, { ...VAZIO, tipo: v.tipo, objecao });
    frases.add(normalizar(objecao));
  }

  const itens: ItemDoBanco[] = [];
  const escondidas: { chave: string; objecao: string }[] = [];
  const por = (chave: string, c: ConteudoDaObjecao, aprovada: boolean, ajustada: boolean) =>
    itens.push({
      tipo: c.tipo,
      objecao: c.objecao,
      significado: c.significado,
      resposta: c.resposta,
      pergunta: c.pergunta,
      evitar: c.evitar,
      oferta: c.oferta,
      chave,
      origem: origemDa(chave),
      situacao: !c.resposta.trim() ? "falta" : aprovada ? "aprovada" : "sugestao",
      ajustada,
    });
  // As da empresa primeiro, das mais novas para as mais antigas (a ordem em que chegam).
  for (const l of linhas) {
    if (l.oculta) escondidas.push({ chave: l.chave, objecao: l.objecao });
    else if (!originais.has(l.chave)) por(l.chave, l, l.aprovada, false);
  }
  for (const origem of ["oferta", "validacao", "base"] as const)
    for (const [chave, c] of originais) {
      if (origemDa(chave) !== origem) continue;
      const l = gravadas.get(chave);
      if (l?.oculta) continue;
      por(chave, l ?? c, l?.aprovada ?? true, Boolean(l));
    }
  return { itens, escondidas };
}

/** O que se diz, inteiro: a resposta e a pergunta que devolve a conversa. Cabe no campo da oferta (600). */
export const respostaCompleta = (i: Pick<ItemDoBanco, "resposta" | "pergunta">): string =>
  [i.resposta.trim(), i.pergunta.trim()].filter(Boolean).join(" ").slice(0, 600);

/** O começo da chave dos cartões novos que a IA criou. */
export const CHAVE_DA_IA = "minha:ia-";
/** O vendedor não vê o que a IA escreveu antes de o gerente ler; a sugestão de um colega, sim. */
export const paraVendedor = (i: ItemDoBanco): boolean =>
  i.situacao !== "sugestao" || (i.origem === "minha" && !i.chave.startsWith(CHAVE_DA_IA));

export const aprovadas = (itens: readonly ItemDoBanco[]): ItemDoBanco[] =>
  itens.filter((i) => i.situacao === "aprovada");
