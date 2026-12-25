/**
 * FINANÇAS › CLIENTES (puro): as parcelas das vendas vistas por cliente. Nada é guardado aqui: o
 * dinheiro mora nas parcelas da venda (`crm_sale_payments`), as mesmas que viram Lançamentos. As
 * entradas avulsas ligadas a um cliente (0742) entram como mais um grupo dele, "Outras entradas".
 */
import { semAcento } from "@/components/financas/kit/busca";
import type { Lancamento } from "@/lib/financas/tipos";
import { precisaDeConfirmacao } from "@/lib/vendas-recorrentes";

export interface ParcelaDaCarteira {
  id: string;
  number: number;
  due_on: string;
  paid_on: string | null;
  amount_cents: number;
  status: "prevista" | "recebida" | "cancelada";
  forma: string | null;
  /** Entrada avulsa: o lançamento das Finanças, para abrir e editar ali mesmo. */
  lancamento?: Lancamento;
}

export interface VendaDaCarteira {
  id: string;
  contact_id: string;
  cliente: string;
  telefone: string | null;
  nome: string;
  produtos: string;
  perdida: boolean;
  recorrente: boolean;
  recorrencia_ativa: boolean;
  /** Contrato com prazo: o total de meses (null = sem prazo ou venda comum). */
  meses: number | null;
  forma: string | null;
  /** A anotação da venda. */
  nota?: string | null;
  /** Não é venda: as entradas lançadas à mão nas Finanças para este cliente. */
  avulsa?: boolean;
  parcelas: ParcelaDaCarteira[];
}

/** Os lançamentos de entrada ligados a um cliente → um grupo por cliente, no formato das vendas. */
export function carteiraDasEntradas(
  entradas: ReadonlyArray<
    Lancamento & { contact_id: string; cliente: string; telefone: string | null }
  >,
): VendaDaCarteira[] {
  const grupos = new Map<string, VendaDaCarteira>();
  for (const { cliente, telefone, ...l } of entradas) {
    let g = grupos.get(l.contact_id);
    if (!g) {
      g = {
        id: `avulsas:${l.contact_id}`,
        contact_id: l.contact_id,
        cliente,
        telefone,
        nome: "Outras entradas",
        produtos: "",
        perdida: false,
        recorrente: false,
        recorrencia_ativa: false,
        meses: null,
        forma: null,
        avulsa: true,
        parcelas: [],
      };
      grupos.set(l.contact_id, g);
    }
    g.parcelas.push({
      id: l.id,
      number: g.parcelas.length + 1,
      due_on: l.data,
      paid_on: l.status === "pago" ? l.data : null,
      amount_cents: l.valor_cents,
      status:
        l.status === "pago" ? "recebida" : l.status === "cancelado" ? "cancelada" : "prevista",
      forma: null,
      lancamento: l,
    });
  }
  return [...grupos.values()];
}

export type Situacao = "recebida" | "vencida" | "a_receber" | "cancelada";

export interface LinhaDeParcela extends ParcelaDaCarteira {
  situacao: Situacao;
  /** Vence até amanhã ou já venceu: pede resposta. */
  agora: boolean;
  /** "2 de 6", sem contar as canceladas (nulo na cancelada e na venda de parcela única). */
  posicao: string | null;
  venda: VendaDaCarteira;
}

/** Parcela prevista de venda perdida não vem mais: conta como cancelada (mesma regra do gatilho). */
export function situacaoDaParcela(
  p: Pick<ParcelaDaCarteira, "status" | "due_on">,
  perdida: boolean,
  hoje: string,
): Situacao {
  if (p.status === "recebida") return "recebida";
  if (p.status === "cancelada" || perdida) return "cancelada";
  return p.due_on < hoje ? "vencida" : "a_receber";
}

export function linhasDeParcelas(
  vendas: readonly VendaDaCarteira[],
  hoje: string,
): LinhaDeParcela[] {
  return vendas.flatMap((venda) => {
    const emOrdem = [...venda.parcelas].sort(
      (a, b) => a.due_on.localeCompare(b.due_on) || a.number - b.number,
    );
    const vivas = emOrdem.filter((p) => p.status !== "cancelada");
    return emOrdem.map((p) => {
      const situacao = situacaoDaParcela(p, venda.perdida, hoje);
      const posicao = vivas.indexOf(p) + 1;
      return {
        ...p,
        venda,
        situacao,
        agora:
          situacao === "vencida" ||
          (situacao === "a_receber" && precisaDeConfirmacao(p.due_on, hoje)),
        posicao:
          posicao > 0 && vivas.length > 1 && !venda.avulsa ? `${posicao} de ${vivas.length}` : null,
      };
    });
  });
}

/** A data em que a parcela conta: quando entrou ou, se ainda não entrou, quando vence. */
export const dataDaParcela = (p: Pick<LinhaDeParcela, "situacao" | "paid_on" | "due_on">) =>
  p.situacao === "recebida" ? (p.paid_on ?? p.due_on) : p.due_on;

export interface Totais {
  recebido: number;
  /** Ainda no prazo. O vencido é à parte: os três somam o total. */
  aReceber: number;
  vencido: number;
}

export function totaisDasParcelas(linhas: readonly LinhaDeParcela[]): Totais {
  const soma = (s: Situacao) =>
    linhas.filter((l) => l.situacao === s).reduce((t, l) => t + l.amount_cents, 0);
  return { recebido: soma("recebida"), aReceber: soma("a_receber"), vencido: soma("vencida") };
}

export interface ResumoDoCliente extends Totais {
  contact_id: string;
  nome: string;
  telefone: string | null;
  vendas: number;
  /** A próxima parcela a entrar (a mais antiga em aberto). */
  proxima: LinhaDeParcela | null;
}

/** Um cliente por linha: quem tem parcela vencida primeiro, depois por ordem de nome. */
export function resumoDosClientes(linhas: readonly LinhaDeParcela[]): ResumoDoCliente[] {
  const porCliente = new Map<string, LinhaDeParcela[]>();
  for (const l of linhas) {
    const lista = porCliente.get(l.venda.contact_id);
    if (lista) lista.push(l);
    else porCliente.set(l.venda.contact_id, [l]);
  }
  return [...porCliente.entries()]
    .map(([contact_id, lista]) => ({
      contact_id,
      nome: lista[0]!.venda.cliente,
      telefone: lista[0]!.venda.telefone,
      vendas: new Set(lista.filter((l) => !l.venda.avulsa).map((l) => l.venda.id)).size,
      proxima:
        lista
          .filter((l) => l.situacao === "vencida" || l.situacao === "a_receber")
          .sort((a, b) => a.due_on.localeCompare(b.due_on))[0] ?? null,
      ...totaisDasParcelas(lista),
    }))
    .sort((a, b) => b.vencido - a.vencido || a.nome.localeCompare(b.nome, "pt-BR"));
}

export interface FiltroDaCarteira {
  busca?: string;
  cliente?: string | null;
  situacao?: Situacao | null;
  /** "AAAA-MM": só o que entrou ou vence nesse mês. */
  mes?: string | null;
}

export function filtrarParcelas(
  linhas: readonly LinhaDeParcela[],
  { busca = "", cliente, situacao, mes }: FiltroDaCarteira,
): LinhaDeParcela[] {
  const termos = semAcento(busca).split(/\s+/).filter(Boolean);
  return linhas.filter((l) => {
    if (cliente && l.venda.contact_id !== cliente) return false;
    if (situacao && l.situacao !== situacao) return false;
    if (mes && !dataDaParcela(l).startsWith(mes)) return false;
    if (termos.length === 0) return true;
    const v = l.venda;
    const texto = semAcento(
      `${v.cliente} ${v.telefone ?? ""} ${v.nome} ${v.produtos} ${l.lancamento?.nota ?? ""}`,
    );
    return termos.every((x) => texto.includes(x));
  });
}
