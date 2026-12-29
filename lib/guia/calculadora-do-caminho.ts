/**
 * A CONTA DA META, uma calculadora só. Funções PURAS. Quem mexe nela mexe num RASCUNHO das respostas
 * (`comRascunho`): o Caminho inteiro se refaz com ele, e "Salvar como meta oficial" grava o rascunho nas
 * mesmas perguntas de sempre. Por isso não existe uma meta da calculadora e outra do formulário.
 */
import { calcularCaminho, reaisBR, type Caminho, type OrigemDosContatos } from "./caminho";
import {
  PERGUNTA_DA_QUALIDADE,
  alvoDoPeriodo,
  mesAMes,
  mesesEmTexto,
  metaDoMes,
  ritmoDaMeta,
  type AlvoDoPeriodo,
  type MesDaMeta,
  type PlanoDaMeta,
} from "./meta";
import { respondida, type RespostasDaFase0 } from "./onboarding";

/** O que mudou: id da pergunta → valor novo (`null` limpa). */
export type Rascunho = Readonly<Record<string, number | string | null>>;

const para50 = (cents: number) => Math.ceil(cents / 5_000 - 1e-9) * 5_000;
const paraCima = (n: number) => Math.ceil(n - 1e-9) || 0;
const numeroBR = (n: number, casas = 0) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

export function comRascunho(r: RespostasDaFase0, mudou: Rascunho): RespostasDaFase0 {
  const juntas = { ...r };
  for (const [id, valor] of Object.entries(mudou)) {
    if (valor === null) delete juntas[id];
    else juntas[id] = { valor };
  }
  return juntas;
}

/** Só o que ficou diferente do que está gravado: voltar um número ao que era não é mudança. */
export const mudancasDe = (
  r: RespostasDaFase0,
  mudou: Rascunho,
): Record<string, Rascunho[string]> =>
  Object.fromEntries(
    Object.entries(mudou).filter(([id, valor]) =>
      valor === null ? respondida(r[id]) : !respondida(r[id]) || r[id]!.valor !== valor,
    ),
  );

export interface Cenario {
  contatos: number;
  /** Clientes novos por mês que esses contatos dão, dentro do que a empresa recebe. */
  clientes: number;
  /** Meses até a meta; `null` = não chega. */
  meses: number | null;
  /** Em quanto o faturamento para, quando não chega. */
  teto: number | null;
}

export interface ContaDaMeta {
  /** Contatos por mês que o plano pede, e quantos deles são bons. `null` = falta a meta ou o ticket. */
  contatos: number | null;
  mqls: number | null;
  /** Os que já chegam mais os de cada fonte, em contatos e em MQL. */
  total: number;
  mqlsHoje: number;
  totalMqls: number;
  /** MQL por mês ainda sem fonte: é neles que a meta se mede. */
  faltam: number;
  /** O que as fontes custam por mês, com a verba (centavos). */
  custo: number;
  /** A verba por mês do plano, e a que cobriria tudo só com anúncio. */
  verba: number;
  verbaSoAnuncio: number | null;
  /** Depois da meta: clientes e contatos por mês só para repor quem sai. */
  repor: { clientes: number; contatos: number } | null;
  cenarios: { hoje: Cenario; comVerba: Cenario; comTudo: Cenario } | null;
  meses: MesDaMeta[];
}

export function contaDaMeta(c: Caminho): ContaDaMeta {
  const p = c.plano;
  const chegam = c.contatosHoje ?? 0;
  const mqlsHoje = (chegam * c.mqlUsada) / 100;
  const anuncios = c.origens.find((o) => o.id === "anuncios")!;
  const total = chegam + c.origens.reduce((a, o) => a + o.contatos, 0);
  const totalMqls = mqlsHoje + c.origens.reduce((a, o) => a + o.mqls, 0);
  // Meta já batida e sem ninguém para repor: não falta contato nenhum.
  const pedidos = p ? (p.porMes > 0 ? c.mqlsNecessarios! : 0) : null;
  const cenario = (n: number, mqls: number): Cenario => {
    const daria = (mqls * c.fechamentoUsado) / 100;
    const clientes = c.capacidade === null ? daria : Math.min(c.capacidade, daria);
    return { contatos: n, clientes, ...ritmoDaMeta(c.entrada, clientes) };
  };
  const verba = Math.max(c.numeros.verba.valor ?? 0, 0);
  return {
    contatos: pedidos === null ? null : pedidos > 0 ? c.contatosNecessarios : 0,
    mqls: pedidos === null ? null : paraCima(pedidos),
    total,
    mqlsHoje,
    totalMqls,
    faltam: pedidos === null ? 0 : Math.max(0, paraCima(pedidos - totalMqls)),
    custo: c.gastoAtualCents + c.origens.reduce((a, o) => a + o.custoCents, 0),
    verba,
    verbaSoAnuncio:
      pedidos === null
        ? null
        : c.gastoAtualCents +
          para50(
            paraCima((100 * Math.max(0, pedidos - mqlsHoje)) / anuncios.qualidade) *
              c.custoUsadoCents,
          ),
    repor:
      p?.mensal && p.repor > 0
        ? {
            clientes: p.repor,
            contatos: paraCima((10_000 * p.repor) / c.fechamentoUsado / c.mqlDaMeta),
          }
        : null,
    cenarios: p
      ? {
          hoje: cenario(chegam, mqlsHoje),
          comVerba: cenario(chegam + anuncios.contatos, mqlsHoje + anuncios.mqls),
          comTudo: cenario(total, totalMqls),
        }
      : null,
    meses: p?.mensal ? mesAMes(c.entrada) : [],
  };
}

export interface LinhaDoTempo {
  dias: number;
  /** Quando compram os contatos que chegam hoje. */
  primeiras: Date;
  /** O mês em que a meta chega, e até quando o contato dela tem de entrar. */
  meta: Date | null;
  ultimoContato: Date | null;
}

/** Do contato que entra hoje até o mês da meta: quem quer vender em março capta antes de março. */
export function linhaDoTempo(c: Caminho, hoje: Date): LinhaDoTempo | null {
  const dias = c.numeros.tempo.valor;
  if (dias === null) return null;
  const somar = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const meses = c.plano?.meses ?? 0;
  // O mês 1 da conta é o atual; o último dia dele é até quando dá para vender dentro do prazo.
  const meta = meses > 0 ? new Date(hoje.getFullYear(), hoje.getMonth() + meses, 0) : null;
  return {
    dias,
    primeiras: somar(hoje, Math.round(dias)),
    meta,
    ultimoContato: meta && somar(meta, -Math.round(dias)),
  };
}

/** A pergunta que guarda os contatos de cada fonte. Anúncio não tem: ali se decide a verba (K9). */
export const PERGUNTA_DA_ORIGEM = { conhecidos: "K22", conteudo: "K23", fria: "K24" } as const;

/** Definir quantos contatos uma fonte traz: no anúncio, isso muda a verba. */
export function definirOrigem(
  c: Caminho,
  id: OrigemDosContatos["id"],
  contatos: number | null,
): Rascunho {
  if (id !== "anuncios") return { [PERGUNTA_DA_ORIGEM[id]]: contatos };
  return { K9: contatos ? c.gastoAtualCents + contatos * c.custoUsadoCents : c.gastoAtualCents };
}

/** O que cada fonte teria de fazer A MAIS para cobrir, sozinha, os MQL que faltam. */
export function esforcoPara(c: Caminho, id: OrigemDosContatos["id"], mqls: number) {
  const o = c.origens.find((x) => x.id === id)!;
  const faltam = paraCima((100 * mqls) / o.qualidade);
  const texto =
    id === "anuncios"
      ? `+ ${reaisBR(faltam * c.custoUsadoCents)} por mês`
      : o.taxa === null
        ? `+ ${numeroBR(faltam)} contatos`
        : `+ ${numeroBR(paraCima((100 * faltam) / o.taxa / 20))} por dia`;
  return { texto, mudanca: definirOrigem(c, id, o.contatos + faltam) };
}

/** Já existe uma meta oficial combinada por aqui? */
export const temMetaOficial = (r: RespostasDaFase0): boolean =>
  ["K11", "K18", "K19", "K20"].every((id) => respondida(r[id]));

/**
 * O que "Salvar como meta oficial" grava: tudo o que mudou e, junto, os números que a conta usou e ninguém
 * tinha combinado (taxas, ticket, custo). Assim a meta não muda sozinha quando o CRM medir outro número.
 */
export function metaOficial(
  gravadas: RespostasDaFase0,
  mudou: Rascunho,
  c: Caminho,
): Record<string, number | string | null> {
  const valores = mudancasDe(gravadas, mudou);
  const juntas = comRascunho(gravadas, mudou);
  const fixar = (id: string, valor: number | string | null) => {
    if (valor !== null && valor !== 0 && !respondida(juntas[id])) valores[id] = valor;
  };
  fixar("K11", metaDoMes(juntas).valor);
  fixar("K13", c.mensal ? "mensal" : "unico");
  if (c.mensal) fixar("K16", c.numeros.fica.valor);
  fixar("K18", c.ticketUsado);
  fixar("K19", c.mqlUsada);
  fixar("K20", c.fechamentoUsado);
  fixar("K21", Math.round(c.custoUsadoCents));
  for (const o of c.origens) fixar(PERGUNTA_DA_QUALIDADE[o.id], o.qualidade);
  return valores;
}

/** O alvo de cada mês do que foi respondido; com a meta oficial, os contatos são os da conta da meta. */
export function alvoDoMes(r: RespostasDaFase0): AlvoDoPeriodo {
  const alvo = alvoDoPeriodo(r);
  if (alvo.leadsNecessarios === null || !temMetaOficial(r)) return alvo;
  return { ...alvo, leadsNecessarios: contaDaMeta(calcularCaminho(r)).contatos };
}

/** Em quanto tempo a meta chega, em poucas palavras. */
export function tituloDoPrazo(p: PlanoDaMeta | null): string {
  if (!p) return "Falta a meta ou o ticket";
  if (p.meses === 0)
    return p.teto === null ? "A meta já foi batida" : "Já bateu, mas não se mantém";
  if (p.meses === null) return p.mensal ? "A meta não se sustenta" : "A meta não cabe";
  if (!p.mensal) return "Dá para bater todo mês";
  return `Você chega em ${mesesEmTexto(p.meses)}`;
}

const clientes = (n: number, tipo = "") => {
  const um = n > 0 && n <= 1;
  return `${numeroBR(n, 1)} ${um ? "cliente" : "clientes"}${tipo && ` ${tipo}${um ? "" : "s"}`}`;
};

/** O porquê do prazo, em uma ou duas frases. */
export function porqueDoPrazo(p: PlanoDaMeta | null, ticket: number | null): string {
  if (!p)
    return "Escreva a meta e o ticket médio, mesmo que seja um chute. O resto da conta aparece na hora.";
  const cada = reaisBR(ticket ?? 0);
  if (!p.mensal)
    return p.teto === null
      ? `São ${clientes(p.ativos, "novo")} em cada mês, a ${cada} cada.`
      : `São ${clientes(p.ativos, "novo")} por mês, e cabem ${numeroBR(p.porMes)}: no máximo ${reaisBR(p.teto)} por mês. Dá para abrir mais espaço, subir o ticket ou cobrar todo mês.`;
  const carteira = `A meta pede ${clientes(p.ativos, "ativo")}, a ${cada} por mês.`;
  if (p.teto !== null && p.fica !== null)
    return `${carteira} Entrando ${numeroBR(p.porMes, 1)} por mês e ficando ${mesesEmTexto(p.fica)}, o máximo é ${reaisBR(p.teto)} por mês. Para sustentar, receba ${numeroBR(paraCima(p.repor))} por mês ou faça cada um ficar ${mesesEmTexto(paraCima(p.ativos / p.porMes))}.`;
  if (p.fica === null)
    return `${carteira} A conta supõe que ninguém sai: diga quantos meses o cliente fica.`;
  return `${carteira} Como cada um fica ${mesesEmTexto(p.fica)}, depois da meta entram em média ${clientes(p.repor, "novo")} por mês só para repor quem sai.`;
}
