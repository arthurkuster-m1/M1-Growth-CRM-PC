/**
 * O RAIO-X DO CLIENTE — os dados brutos do cliente que a IA precisa para escrever os estudos,
 * montados das respostas da Fase 0 (docs/PLANO-TRILHA-FASE-0-E-1-M1.md). Função PURA.
 *
 * Cada campo nasce AUTOMÁTICO (calculado das respostas) e pode ser EDITADO à mão: o texto editado
 * vale mais e nunca é sobrescrito ao recalcular; apagar a edição volta ao automático. Entra no
 * Dossiê, e por isso em todos os prompts do Guia. Só dados da empresa: nada de dado pessoal de lead.
 */
import { formatCentsBRL } from "@/lib/money";

import {
  PERGUNTAS,
  carroChefe,
  produtosDasRespostas,
  respondida,
  ticketDoCarroChefe,
  type RespostasDaFase0,
} from "./onboarding";
import {
  alvosCombinados,
  capacidadePorMes,
  faturamentoInformado,
  mesesQueFica,
  metaDoMes,
  pagaTodoMes,
  planoDaMeta,
  prazoEmTexto,
} from "./meta";
import { produtoEmTexto } from "./respostas-em-texto";

export const CAMPOS_DO_RAIO_X = [
  { chave: "nicho", rotulo: "Nicho de atuação" },
  { chave: "produto", rotulo: "Produto principal" },
  { chave: "oferta", rotulo: "Oferta irrecusável" },
  { chave: "ticket", rotulo: "Ticket médio do produto ou serviço" },
  { chave: "faturamento", rotulo: "Faturamento mensal atual" },
  { chave: "meta", rotulo: "Meta de faturamento por mês" },
  { chave: "icp", rotulo: "Perfil do cliente ideal (ICP e persona)" },
  { chave: "dor", rotulo: "A dor visceral (o medo das 3 da manhã)" },
  { chave: "objecoes", rotulo: "As 3 maiores objeções do mercado" },
  { chave: "concorrentes", rotulo: "Maiores concorrentes (locais ou digitais)" },
  { chave: "gargalo", rotulo: "O maior gargalo operacional atual" },
  { chave: "estrutura", rotulo: "Estrutura atual de marketing e vendas" },
  { chave: "verba", rotulo: "Verba disponível por mês" },
] as const;
export type ChaveDoRaioX = (typeof CAMPOS_DO_RAIO_X)[number]["chave"];
export const CHAVES_DO_RAIO_X: readonly ChaveDoRaioX[] = CAMPOS_DO_RAIO_X.map((c) => c.chave);

export type OrigemDoCampo = "manual" | "respostas" | "vazio";

export interface CampoDoRaioX {
  chave: ChaveDoRaioX;
  rotulo: string;
  /** O que as respostas dizem, ou `null` se não deu para montar. */
  automatico: string | null;
  /** O que alguém escreveu à mão, ou `null`. */
  manual: string | null;
  /** O que vale: o manual, senão o automático. */
  valor: string | null;
  origem: OrigemDoCampo;
}

const opcoesDe = new Map(PERGUNTAS.map((p) => [p.id, p.opcoes ?? []]));

function texto(r: RespostasDaFase0, id: string): string | null {
  const v = r[id]?.valor;
  return respondida(r[id]) && typeof v === "string" && v.trim() !== "" ? v.trim() : null;
}
function numero(r: RespostasDaFase0, id: string): number | null {
  const v = r[id]?.valor;
  return respondida(r[id]) && typeof v === "number" ? v : null;
}
/** O rótulo da opção escolhida (ou dos itens marcados), em vez do código interno. */
function rotulos(r: RespostasDaFase0, id: string): string[] {
  const v = r[id]?.valor;
  if (!respondida(r[id])) return [];
  const valores = Array.isArray(v) ? (v as string[]) : typeof v === "string" ? [v] : [];
  const opcoes = opcoesDe.get(id) ?? [];
  return valores.map((x) => opcoes.find((o) => o.valor === x)?.rotulo ?? x);
}
const juntar = (partes: Array<string | null>): string | null => {
  const ok = partes.filter((p): p is string => !!p);
  return ok.length > 0 ? ok.join("\n") : null;
};
const linha = (rotulo: string, valor: string | null) => (valor ? `${rotulo}: ${valor}` : null);

/** O valor automático de cada campo, das respostas da Fase 0. */
function automaticos(r: RespostasDaFase0): Record<ChaveDoRaioX, string | null> {
  const ticket = ticketDoCarroChefe(r);
  const chefe = carroChefe(r);
  const produtos = produtosDasRespostas(r).map((p) => produtoEmTexto(p, p === chefe));
  const faturamento12 = numero(r, "K2");
  const faturamentoHoje = numero(r, "K15");
  const meta = metaDoMes(r).valor;
  const prazo = prazoEmTexto(
    planoDaMeta({
      meta,
      ticket: alvosCombinados(r).ticket ?? ticket,
      hoje: pagaTodoMes(r) ? (faturamentoInformado(r) ?? 0) : 0,
      capacidade: capacidadePorMes(r),
      mensal: pagaTodoMes(r),
      fica: mesesQueFica(r),
    }),
  );
  const investimento = numero(r, "K8");
  const verba = numero(r, "K9");
  const gargalos = rotulos(r, "E5");
  const fechamentos = rotulos(r, "D1");
  return {
    nicho: rotulos(r, "C2")[0] ?? null,
    produto:
      produtos.length > 0
        ? produtos.join("\n")
        : (texto(r, "G3") ?? texto(r, "G2") ?? texto(r, "G1")),
    oferta: juntar([
      linha("Promessa", texto(r, "G11")),
      linha("O que está incluso", texto(r, "G5")),
      linha("Garantia", texto(r, "H6")),
      linha("Tempo até sentir o benefício", texto(r, "G13")),
      linha("Vitórias rápidas depois da compra", texto(r, "G14")),
    ]),
    ticket: ticket === null ? null : formatCentsBRL(ticket),
    faturamento:
      faturamentoHoje !== null
        ? `${formatCentsBRL(faturamentoHoje)} por mês, hoje`
        : faturamento12 === null
          ? null
          : `${formatCentsBRL(Math.round(faturamento12 / 12))} por mês (média dos últimos 12 meses)`,
    meta: meta === null ? null : `${formatCentsBRL(meta)} por mês${prazo ? ` (${prazo})` : ""}`,
    icp: juntar([
      linha("Quem é", texto(r, "I1")),
      linha("Gênero", rotulos(r, "I2")[0] ?? null),
      linha("Região", texto(r, "I3")),
      linha("Renda e escolaridade", texto(r, "I4")),
      linha("Objetivos de vida", texto(r, "I7")),
      linha("Ganho oculto ao comprar", texto(r, "I8")),
      linha("Que contato vale a pena", texto(r, "I15")),
    ]),
    dor: texto(r, "I6"),
    objecoes: texto(r, "I10"),
    concorrentes: texto(r, "A5"),
    gargalo: juntar([gargalos.length > 0 ? gargalos.join(", ") : null, texto(r, "E5b")]),
    estrutura: juntar([
      linha("Principal fonte de clientes", texto(r, "E1")),
      linha("Como o cliente fecha", fechamentos.length > 0 ? fechamentos.join(", ") : null),
      linha("Tempo até fechar", rotulos(r, "D5")[0] ?? null),
      linha("Quem atende", rotulos(r, "D3a")[0] ?? null),
      linha("Tempo de resposta", rotulos(r, "D3b")[0] ?? null),
      linha(
        "Investimento atual em marketing",
        investimento === null ? null : `${formatCentsBRL(investimento)} por mês`,
      ),
    ]),
    verba: verba === null ? null : `${formatCentsBRL(verba)} por mês`,
  };
}

/**
 * Os 13 campos do Raio-X. `editados` são os textos escritos à mão (por chave); o que for vazio ou
 * só espaço não conta como edição.
 */
export function raioXDasRespostas(
  respostas: RespostasDaFase0,
  editados: Readonly<Partial<Record<ChaveDoRaioX, string>>> = {},
): CampoDoRaioX[] {
  const auto = automaticos(respostas);
  return CAMPOS_DO_RAIO_X.map((c): CampoDoRaioX => {
    const manual = editados[c.chave]?.trim() ? editados[c.chave]!.trim() : null;
    const automatico = auto[c.chave];
    const valor = manual ?? automatico;
    return {
      chave: c.chave,
      rotulo: c.rotulo,
      automatico,
      manual,
      valor,
      origem: manual ? "manual" : automatico ? "respostas" : "vazio",
    };
  });
}

/** O Raio-X em Markdown, para o Dossiê: campo sem dado diz "não informado" (a IA não inventa). */
export function raioXEmMarkdown(campos: readonly CampoDoRaioX[]): string {
  return campos
    .map((c) => {
      if (!c.valor) return `- **${c.rotulo}:** _(não informado)_`;
      const [primeira, ...resto] = c.valor.split("\n");
      return [`- **${c.rotulo}:** ${primeira}`, ...resto.map((l) => `  ${l}`)].join("\n");
    })
    .join("\n");
}

export const raioXTemDados = (campos: readonly CampoDoRaioX[]): boolean =>
  campos.some((c) => c.valor !== null);
