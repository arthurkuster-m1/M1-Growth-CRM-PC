/**
 * O MEIO DO FUNIL e o DINHEIRO PARADO, do que o CRM já guarda. Funções PURAS: quem conta no banco é
 * `medido-no-crm.ts`. Só quantidades, nunca dado de pessoa.
 */

/** Os contatos que chegaram nos últimos 90 dias, e até onde cada um foi. */
export interface FunilDoCrm {
  contatos: number;
  /** Quantos escreveram para a empresa, e quantos desses tiveram resposta. */
  conversas: number;
  respondidos: number;
  /** Pessoas com reunião ou horário marcado; das que já passaram, quantas foram e quantas faltaram. */
  agendaram: number;
  compareceram: number;
  faltaram: number;
  /** Pessoas que receberam proposta. */
  propostas: number;
  vendas: number;
  /** Dos que compraram, quantos passaram por uma reunião ou horário marcado. */
  vendasComAgenda?: number;
  /** Minutos até a primeira resposta (o caso do meio), contados no horário de atendimento. */
  minutosAteResponder?: number | null;
}

export interface EtapaDoFunil {
  id: "contatos" | "respondidos" | "agendaram" | "compareceram" | "propostas" | "vendas";
  nome: string;
  n: number;
  /** % de quem chegou até aqui, e de que grupo se está falando. */
  taxa: number | null;
  de: string;
}

export interface MeioDoFunil {
  etapas: EtapaDoFunil[];
  /** % das conversas que tiveram resposta e das reuniões em que a pessoa foi; `null` = pouco para dizer. */
  resposta: number | null;
  comparecimento: number | null;
  /** Que parte (0 a 1) dos contatos escreve, e que parte das vendas passa pela agenda. */
  escrevem: number;
  passamPelaAgenda: number;
  minutosAteResponder: number | null;
}

/** Com menos gente do que isto, a porcentagem ainda é sorte. */
export const MINIMO_DO_FUNIL = 10;

const pct = (n: number, de: number): number | null =>
  de > 0 ? Math.min(100, (100 * n) / de) : null;

/** `null` = o CRM ainda não tem contato para mostrar. Etapa que a empresa não usa não aparece como zero. */
export function meioDoFunil(f: FunilDoCrm | null | undefined): MeioDoFunil | null {
  if (!f || f.contatos <= 0) return null;
  const foram = f.compareceram + f.faltaram;
  const etapas: EtapaDoFunil[] = [
    { id: "contatos", nome: "Chegaram", n: f.contatos, taxa: null, de: "em 90 dias" },
  ];
  const por = (usa: boolean, x: EtapaDoFunil) => usa && etapas.push(x);
  por(f.conversas > 0, {
    id: "respondidos",
    nome: "Tiveram resposta",
    n: f.respondidos,
    taxa: pct(f.respondidos, f.conversas),
    de: "de quem escreveu",
  });
  por(f.agendaram > 0, {
    id: "agendaram",
    nome: "Agendaram",
    n: f.agendaram,
    taxa: pct(f.agendaram, f.contatos),
    de: "de quem chegou",
  });
  por(foram > 0, {
    id: "compareceram",
    nome: "Compareceram",
    n: f.compareceram,
    taxa: pct(f.compareceram, foram),
    de: "dos horários que já passaram",
  });
  por(f.propostas > 0, {
    id: "propostas",
    nome: "Receberam proposta",
    n: f.propostas,
    taxa: pct(f.propostas, f.contatos),
    de: "de quem chegou",
  });
  etapas.push({
    id: "vendas",
    nome: "Compraram",
    n: f.vendas,
    taxa: pct(f.vendas, f.contatos),
    de: "de quem chegou",
  });
  return {
    etapas,
    resposta: f.conversas >= MINIMO_DO_FUNIL ? pct(f.respondidos, f.conversas) : null,
    comparecimento: foram >= MINIMO_DO_FUNIL ? pct(f.compareceram, foram) : null,
    escrevem: Math.min(1, f.conversas / f.contatos),
    passamPelaAgenda: Math.min(
      1,
      f.vendas > 0 ? (f.vendasComAgenda ?? f.agendaram) / f.vendas : f.agendaram / f.contatos,
    ),
    minutosAteResponder: f.minutosAteResponder ?? null,
  };
}

/** Os prazos que se pode escolher para "não compra há…", em meses. */
export const PRAZOS_SEM_COMPRAR = [1, 2, 3, 6, 12, 24] as const;
export type PrazoSemComprar = (typeof PRAZOS_SEM_COMPRAR)[number];
export const PRAZO_SEM_COMPRAR_PADRAO: PrazoSemComprar = 3;

export interface ParadosDoCrm {
  /** Cadastrados que nunca compraram (sem os desqualificados). */
  nuncaCompraram: number;
  /** Quem já comprou e não compra há pelo menos tantos meses (sem quem tem assinatura ativa). */
  semComprar: Readonly<Record<PrazoSemComprar, number>>;
  /** Propostas enviadas e ainda sem resposta. */
  propostas: number;
  propostasCents: number;
}

export interface DinheiroParado {
  nuncaCompraram: number;
  sumidos: number;
  meses: PrazoSemComprar;
  propostas: number;
  propostasCents: number;
  /** De 100 chamados, quantos compram: quem nunca comprou e quem já comprou. */
  taxaDosNovos: number;
  taxaDosSumidos: number;
  /** Quantos comprariam se todos fossem chamados, e quanto entraria na primeira compra. */
  clientes: number;
  receitaCents: number | null;
}

export function dinheiroParado(
  p: ParadosDoCrm | null | undefined,
  e: { meses: number | null; ticket: number | null; taxaDosNovos: number; taxaDosSumidos: number },
): DinheiroParado | null {
  if (!p) return null;
  const meses = PRAZOS_SEM_COMPRAR.find((m) => m === e.meses) ?? PRAZO_SEM_COMPRAR_PADRAO;
  const sumidos = p.semComprar[meses];
  const clientes = (p.nuncaCompraram * e.taxaDosNovos + sumidos * e.taxaDosSumidos) / 100;
  return {
    nuncaCompraram: p.nuncaCompraram,
    sumidos,
    meses,
    propostas: p.propostas,
    propostasCents: p.propostasCents,
    taxaDosNovos: e.taxaDosNovos,
    taxaDosSumidos: e.taxaDosSumidos,
    clientes,
    receitaCents: e.ticket === null ? null : Math.round(clientes * e.ticket),
  };
}
