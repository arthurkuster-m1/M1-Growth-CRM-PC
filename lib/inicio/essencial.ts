import type { Agendamento } from "@/components/agenda/tipos";
import { compromissosDeTrabalho } from "@/lib/agenda/compromissos-de-trabalho";
import { diasEntre, situacaoDoCliente, type ClienteSimples } from "@/lib/crm/clientes-simples";

import { chaveDoDia } from "./datas";

/**
 * AS CONTAS DA TELA INICIAL DO ESSENCIAL: o dia da agenda, quem chegou agora e quem parou de vir.
 * Tudo puro; a tela só desenha.
 */

/** Contato que entrou nos últimos dias, contando hoje. */
export const DIAS_DE_CONTATO_NOVO = 7;
/** Até quantos dias atrás um atendimento sem "compareceu" ou "faltou" ainda é cobrado. */
export const DIAS_SEM_DESFECHO = 7;

const EM_ABERTO = new Set(["pending", "confirmed"]);

export function agendaDoEssencial<T extends Agendamento>(
  lista: readonly T[],
  hoje: string,
  fuso: string,
): { doDia: T[]; semDesfecho: T[] } {
  const trabalho = compromissosDeTrabalho(lista)
    .map((a) => ({ a, dia: chaveDoDia(new Date(a.comeca), fuso) }))
    .sort((x, y) => Date.parse(x.a.comeca) - Date.parse(y.a.comeca));
  return {
    doDia: trabalho.filter((x) => x.dia === hoje).map((x) => x.a),
    // Sem o desfecho, a visita não conta e o cliente nunca aparece como "sem voltar".
    semDesfecho: trabalho
      .filter((x) => x.dia < hoje && EM_ABERTO.has(x.a.situacao))
      .map((x) => x.a),
  };
}

/** Ainda não passou nem foi encerrado: o que falta atender. */
export function faltaAtender(a: Pick<Agendamento, "situacao" | "termina">, agora: Date): boolean {
  return EM_ABERTO.has(a.situacao) && Date.parse(a.termina) > agora.getTime();
}

/** O que a equipe pode registrar agora: confirmar antes da hora, o desfecho depois dela. */
export function acaoDoMomento(
  a: Pick<Agendamento, "situacao" | "comeca">,
  agora: Date,
): "confirmar" | "desfecho" | null {
  if (!EM_ABERTO.has(a.situacao)) return null;
  if (Date.parse(a.comeca) <= agora.getTime()) return "desfecho";
  return a.situacao === "pending" ? "confirmar" : null;
}

/** Quem entrou na lista nos últimos dias, do mais novo para o mais antigo. */
export function novosContatos(
  clientes: readonly ClienteSimples[],
  hoje: string,
  fuso: string,
): ClienteSimples[] {
  return clientes
    .filter((c) => diasEntre(chaveDoDia(new Date(c.entrou_em), fuso), hoje) < DIAS_DE_CONTATO_NOVO)
    .sort((a, b) => Date.parse(b.entrou_em) - Date.parse(a.entrou_em));
}

/**
 * Quem já veio e não volta há mais de `dias` dias. Fica de fora quem já tem horário marcado e quem
 * pediu para não ser chamado. Quem sumiu há menos tempo vem primeiro: é quem mais fácil volta.
 */
export function clientesSemVoltar(
  clientes: readonly ClienteSimples[],
  hoje: string,
  dias: number,
): ClienteSimples[] {
  return clientes
    .filter(
      (c) => situacaoDoCliente(c, hoje, dias) === "sumido" && !c.proximo_horario && !c.nao_chamar,
    )
    .sort(
      (a, b) =>
        b.ultima_visita!.localeCompare(a.ultima_visita!) || a.nome.localeCompare(b.nome, "pt-BR"),
    );
}

const primeiroNome = (nome: string) => nome.trim().split(/\s+/)[0] ?? "";
/** Sem nome, a lista mostra o telefone: não se chama ninguém de "+55". */
const saudacao = (nome: string) => {
  const primeiro = primeiroNome(nome);
  return /\p{L}{2,}/u.test(primeiro) && nome !== "Sem nome" ? `Oi, ${primeiro}!` : "Oi!";
};

export function mensagemParaVoltar(nome: string, empresa: string): string {
  return `${saudacao(nome)} Aqui é da ${empresa}. Faz um tempinho que você não aparece por aqui. Quer marcar um horário?`;
}

export function mensagemDeBoasVindas(nome: string, empresa: string): string {
  return `${saudacao(nome)} Aqui é da ${empresa}. Tudo bem? Posso ajudar você a marcar um horário?`;
}

/** O que o cliente pediu ao responder o lembrete, enquanto o horário ainda está de pé. */
export function pedidoDoCliente(
  a: Pick<Agendamento, "situacao" | "respostaDoCliente">,
): string | null {
  if (a.situacao !== "pending" && a.situacao !== "confirmed") return null;
  if (a.respostaDoCliente === "reschedule") return "O cliente quer remarcar";
  if (a.respostaDoCliente === "cancel") return "O cliente quer cancelar";
  return null;
}
