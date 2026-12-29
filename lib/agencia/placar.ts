/**
 * O PLACAR DA SEMANA, só da agência: o que cada cliente deveria ter feito até agora, o que aconteceu, onde
 * travou e qual é o próximo foco. Funções PURAS e automáticas: ninguém digita nada. O cliente não vê.
 */
import { diasDaSemana, somarDias } from "@/lib/inicio/datas";

export type SemanaDoPlacar = "atual" | "passada";

/** Um mês tem 4,35 semanas: a meta do mês dividida assim é a da semana. */
const SEMANAS_NO_MES = 365.25 / 12 / 7;

export interface NumerosDaSemana {
  contatos: number;
  /** Contatos marcados como bons (MQL). */
  bons: number;
  agendados: number;
  compareceram: number;
  clientes: number;
  gastoCents: number;
}

/** O que o plano pede por MÊS; `null` = a empresa não tem meta, ou não dá para dizer. */
export interface MetaDoMes {
  contatos: number | null;
  bons: number | null;
  clientes: number | null;
  verbaCents: number | null;
}

export interface LinhaDoPlacar {
  id: "contatos" | "bons" | "clientes" | "gastoCents";
  nome: string;
  real: number;
  /** A meta da semana inteira. */
  meta: number | null;
  /** Do que já deveria ter acontecido até agora, quanto aconteceu (1 = no ritmo). */
  ritmo: number | null;
}

export interface FocoDoPlacar {
  titulo: string;
  prontas: number;
  total: number;
  /** A primeira tarefa aberta do foco. */
  proxima: string | null;
}

export interface ClienteNoPlacar {
  id: string;
  moeda: string;
  linhas: LinhaDoPlacar[];
  agendados: number;
  compareceram: number;
  situacao: "no-ritmo" | "atencao" | "travado" | "sem-meta";
  /** Onde travou, em uma frase. */
  travou: string;
  foco: FocoDoPlacar | null;
}

/** Os sete dias (segunda a domingo) e quanto da semana já passou. */
export function periodoDoPlacar(
  hoje: string,
  qual: SemanaDoPlacar,
): { de: string; ate: string; parte: number } {
  const dias = diasDaSemana(qual === "atual" ? hoje : somarDias(hoje, -7));
  return {
    de: dias[0]!,
    ate: dias[6]!,
    parte: qual === "atual" ? (dias.indexOf(hoje) + 1) / 7 : 1,
  };
}

const NOME = {
  contatos: "Contatos",
  bons: "Contatos bons",
  clientes: "Clientes novos",
  gastoCents: "Investimento",
} as const;
const FRASE = {
  contatos: "Chegaram poucos contatos",
  bons: "Chegam contatos, mas poucos são bons",
  clientes: "Há contatos, mas poucos fecham",
} as const;

/** Abaixo disto do que já deveria ter vindo, está travado; entre um e outro, merece atenção. */
const TRAVADO = 0.6;
const NO_RITMO = 0.9;
const numeroBR = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

export function placarDoCliente(e: {
  id: string;
  moeda: string;
  numeros: NumerosDaSemana;
  meta: MetaDoMes | null;
  parte: number;
  foco: FocoDoPlacar | null;
}): ClienteNoPlacar {
  const { numeros: n, meta: m } = e;
  const linha = (id: LinhaDoPlacar["id"], doMes: number | null): LinhaDoPlacar => {
    const meta = doMes ? doMes / SEMANAS_NO_MES : null;
    return { id, nome: NOME[id], real: n[id], meta, ritmo: meta ? n[id] / (meta * e.parte) : null };
  };
  const linhas = [
    linha("contatos", m?.contatos ?? null),
    linha("bons", m?.bons ?? null),
    linha("clientes", m?.clientes ?? null),
    linha("gastoCents", m?.verbaCents ?? null),
  ];
  // Meta de menos de 1 até agora não diz nada: nenhuma venda na segunda-feira não é atraso.
  const contam = linhas.filter(
    (l): l is LinhaDoPlacar & { id: keyof typeof FRASE; meta: number; ritmo: number } =>
      l.id !== "gastoCents" && l.meta !== null && l.ritmo !== null && l.meta * e.parte >= 1,
  );
  const base = {
    id: e.id,
    moeda: e.moeda,
    linhas,
    agendados: n.agendados,
    compareceram: n.compareceram,
    foco: e.foco,
  };
  if (linhas.every((l) => l.meta === null))
    return { ...base, situacao: "sem-meta", travou: "Falta a meta deste cliente no Guia." };
  // Vendeu o que devia: o meio do funil pode estar fraco (ou mal marcado), mas a semana não travou.
  const vendas = linhas.find((l) => l.id === "clientes")!;
  if (vendas.real >= 1 && vendas.ritmo !== null && vendas.ritmo >= NO_RITMO)
    return { ...base, situacao: "no-ritmo", travou: "As vendas estão no ritmo da meta." };
  if (contam.length === 0)
    return { ...base, situacao: "no-ritmo", travou: "Ainda é cedo para dizer nesta semana." };
  // O funil trava de cima para baixo: sem contato, o resto não anda. Empate fica com o que vem antes.
  const pior = contam.reduce((a, b) => (b.ritmo < a.ritmo - 1e-9 ? b : a));
  if (pior.ritmo >= NO_RITMO)
    return { ...base, situacao: "no-ritmo", travou: "Tudo no ritmo da meta." };
  return {
    ...base,
    situacao: pior.ritmo < TRAVADO ? "travado" : "atencao",
    travou: `${FRASE[pior.id]}: ${numeroBR(pior.real)} de ${numeroBR(Math.ceil(pior.meta * e.parte - 1e-9))} esperados.`,
  };
}

const PESO = { travado: 0, atencao: 1, "sem-meta": 2, "no-ritmo": 3 } as const;
/** Quem precisa de ajuda primeiro; dentro do grupo, a ordem que a agência já usa. */
export const naOrdemDoPlacar = (lista: readonly ClienteNoPlacar[]): ClienteNoPlacar[] =>
  lista
    .map((x, i) => ({ x, i }))
    .sort((a, b) => PESO[a.x.situacao] - PESO[b.x.situacao] || a.i - b.i)
    .map(({ x }) => x);
