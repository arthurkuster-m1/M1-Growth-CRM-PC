/**
 * AS RESPOSTAS DAS PERGUNTAS INICIAIS EM TEXTO, para o Dossiê (e, por ele, para a IA e o Agency
 * Machine). Funções PURAS. O Raio-X resume em 13 campos; aqui vai tudo o que foi respondido, mais o
 * que a empresa quer ter, o que não é interesse e o que falta levantar.
 */
import { formatCentsBRL } from "@/lib/money";

import {
  ATIVAS,
  ANTIGAS,
  BLOCOS,
  PRINCIPAIS,
  partesDe,
  respondida,
  type PerguntaDaFase0,
  type ProdutoDaFase0,
  type RespostaDaFase0,
  type RespostasDaFase0,
} from "./onboarding";

/** O nome curto da pergunta: o do campo, quando ela tem um. */
export const nomeDaPergunta = (p: PerguntaDaFase0): string => p.campo ?? p.rotulo;

/** "Clareamento (carro-chefe): R$ 1.500,00 · margem 60% · 12 vendas por mês" */
export function produtoEmTexto(p: ProdutoDaFase0, chefe = p.chefe): string {
  const preco =
    p.precoCents === null
      ? p.cobranca === "sob-consulta"
        ? "preço sob consulta"
        : null
      : `${formatCentsBRL(p.precoCents)}${p.cobranca === "mensal" ? " por mês" : ""}`;
  const partes = [
    preco,
    p.margem === null ? null : `margem ${String(p.margem).replace(".", ",")}%`,
    p.vendasMes === null ? null : `${p.vendasMes.toLocaleString("pt-BR")} vendas por mês`,
  ].filter(Boolean);
  return `${p.nome}${chefe ? " (carro-chefe)" : ""}${partes.length ? `: ${partes.join(" · ")}` : ""}`;
}

/** O valor como a pessoa lê: rótulo da opção, dinheiro em reais, sim ou não. */
export function respostaEmTexto(p: PerguntaDaFase0, r: RespostaDaFase0 | undefined): string | null {
  if (!r || !respondida(r)) return null;
  const v = r.valor;
  const rotulo = (x: unknown) => p.opcoes?.find((o) => o.valor === x)?.rotulo ?? String(x);
  switch (p.tipo) {
    case "dinheiro":
      return formatCentsBRL(Number(v));
    case "percentual":
      return `${String(v).replace(".", ",")}%`;
    case "numero":
      return Number(v).toLocaleString("pt-BR");
    case "sim_nao":
      return v === true ? "Sim" : "Não";
    case "escolha":
      return rotulo(v);
    case "multipla":
      return Array.isArray(v) ? v.map(rotulo).join(", ") : null;
    case "produtos":
      return (v as ProdutoDaFase0[]).map((x) => produtoEmTexto(x)).join("\n");
    // É a montagem do plano, e não uma resposta: aparece no próprio plano.
    case "plano":
    // As conversas têm seção própria no dossiê.
    case "validacao":
      return null;
    default:
      return String(v);
  }
}

/** Os canais que a empresa não tem, separados em oportunidade e fora do plano. */
export function presencaQueFalta(respostas: RespostasDaFase0): { quer: string[]; nao: string[] } {
  const de = (x: "quer" | "nao") =>
    ATIVAS.filter((p) => respostas[p.id]?.naoTem === x).map(nomeDaPergunta);
  return { quer: de("quer"), nao: de("nao") };
}

/** As perguntas marcadas com "Não sei": o que falta levantar com o cliente. */
export const paraLevantar = (respostas: RespostasDaFase0): PerguntaDaFase0[] =>
  PRINCIPAIS.filter((p) => respostas[p.id]?.naoSei === true);

/** WhatsApp fica fora: o dossiê não leva telefone. */
const FORA_DO_DOSSIE = new Set(["A2"]);

const item = (nome: string, valor: string): string => {
  const [primeira, ...resto] = valor.split("\n");
  return resto.length === 0
    ? `- **${nome}** ${primeira}`
    : [`- **${nome}**`, ...[primeira, ...resto].map((l) => `  ${l}`)].join("\n");
};
const comDoisPontos = (nome: string) => (/[?:]$/.test(nome) ? nome : `${nome}:`);

/** Todas as respostas em Markdown; vazio quando ninguém respondeu nada. */
export function respostasEmMarkdown(respostas: RespostasDaFase0): string {
  const linhaDe = (p: PerguntaDaFase0, nome: string): string | null => {
    if (FORA_DO_DOSSIE.has(p.id)) return null;
    const valor = respostaEmTexto(p, respostas[p.id]);
    return valor ? item(comDoisPontos(nome), valor) : null;
  };
  const secoes: string[] = [];
  for (const b of BLOCOS) {
    const linhas = PRINCIPAIS.filter((p) => p.bloco === b.id).flatMap((p) => {
      const partes = partesDe(p.id);
      return [
        linhaDe(p, partes.length > 0 ? nomeDaPergunta(p) : p.rotulo),
        ...partes.map((x) => linhaDe(x, nomeDaPergunta(x))),
      ].filter((l): l is string => l !== null);
    });
    if (linhas.length > 0) secoes.push(`**${b.titulo}**\n${linhas.join("\n")}`);
  }
  // Com a meta nova combinada, as antigas só confundiriam quem lê.
  const superadas = respondida(respostas.K11) ? ["K5", "X8"] : [];
  const antigas = ANTIGAS.filter((p) => !superadas.includes(p.id))
    .map((p) => linhaDe(p, p.rotulo))
    .filter((l): l is string => l !== null);
  if (antigas.length > 0) secoes.push(`**Respostas de perguntas antigas**\n${antigas.join("\n")}`);

  const falta = presencaQueFalta(respostas);
  const levantar = paraLevantar(respostas);
  const decisoes = [
    falta.quer.length > 0
      ? `- **Não tem e quer ter (oportunidade):** ${falta.quer.join(", ")}`
      : null,
    falta.nao.length > 0
      ? `- **Não tem e não é interesse (não recomende):** ${falta.nao.join(", ")}`
      : null,
    levantar.length > 0
      ? `- **O cliente não soube responder (levantar):** ${levantar.map((p) => p.rotulo).join(" · ")}`
      : null,
  ].filter((l): l is string => l !== null);
  if (decisoes.length > 0)
    secoes.push(`**O que falta e o que está fora do plano**\n${decisoes.join("\n")}`);
  return secoes.join("\n\n");
}
