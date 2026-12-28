/**
 * FINANÇAS › CLIENTES (puro): as parcelas das vendas vistas por cliente. Nada é guardado aqui: o
 * dinheiro mora nas parcelas da venda (`crm_sale_payments`), as mesmas que viram Lançamentos. As
 * entradas avulsas ligadas a um cliente (0742) entram como mais um grupo dele, "Outras entradas".
 */
import { semAcento } from "@/components/financas/kit/busca";
import type { Lancamento } from "@/lib/financas/tipos";
import { somarDias } from "@/lib/inicio/datas";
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

/** O que o CRM já sabe do cliente e ajuda a ler o dinheiro dele. */
export interface PerfilDoCliente {
  etiquetas: string[];
  origem: string | null;
  responsavel_id: string | null;
  /** O ciclo de vida do CRM diz que é cliente ativo (pagou dentro da janela ou tem assinatura). */
  ativo: boolean;
  /** Por quantos meses depois do último pagamento o cliente ainda conta como ativo. */
  janela_meses: number;
  /** Dia do próximo compromisso marcado na Agenda. */
  proximo_agendamento: string | null;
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
  /** Repetido em cada venda do mesmo cliente. */
  perfil?: PerfilDoCliente;
  parcelas: ParcelaDaCarteira[];
}

/** Os lançamentos de entrada ligados a um cliente → um grupo por cliente, no formato das vendas. */
export function carteiraDasEntradas(
  entradas: ReadonlyArray<
    Lancamento & {
      contact_id: string;
      cliente: string;
      telefone: string | null;
      perfil?: PerfilDoCliente;
    }
  >,
): VendaDaCarteira[] {
  const grupos = new Map<string, VendaDaCarteira>();
  for (const { cliente, telefone, perfil, ...l } of entradas) {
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
        ...(perfil ? { perfil } : {}),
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

/* ─── A FICHA FINANCEIRA DO CLIENTE ─────────────────────────────────────────────────────────── */

export const STATUS_DO_CLIENTE = [
  "atrasado",
  "em_dia",
  "hora_de_voltar",
  "inativo",
  "sem_pagamento",
] as const;
export type StatusDoCliente = (typeof STATUS_DO_CLIENTE)[number];

export const TIPOS_DE_CLIENTE = ["contrato", "mensalidade", "avulso", "encerrado"] as const;
/** Como ele paga: contrato com prazo, mensalidade sem prazo, por compra, ou já teve mensalidade. */
export type TipoDeCliente = (typeof TIPOS_DE_CLIENTE)[number];

/** O pedaço das parcelas que se quer ver. Vazio = todas. */
export interface Recorte {
  situacoes?: readonly Situacao[];
  /** "AAAA-MM": o mês em que a parcela entrou ou vence. */
  meses?: readonly string[];
}

export function noRecorte(l: LinhaDeParcela, recortes: readonly Recorte[]): boolean {
  return recortes.every(
    (r) =>
      (!r.situacoes?.length || r.situacoes.includes(l.situacao)) &&
      (!r.meses?.length || r.meses.includes(dataDaParcela(l).slice(0, 7))),
  );
}

/**
 * Um cliente. `recebido`, `aReceber`, `vencido` e `parcelas` obedecem ao recorte (o mês escolhido);
 * todo o resto é da vida inteira dele e não muda com filtro nenhum.
 */
export interface FichaDoCliente extends Totais {
  contact_id: string;
  nome: string;
  telefone: string | null;
  perfil: PerfilDoCliente | null;
  parcelas: LinhaDeParcela[];
  status: StatusDoCliente;
  tipo: TipoDeCliente;
  /** Tudo o que ele já pagou. */
  ltv: number;
  /** O que já pagou mais o que ainda está combinado. */
  ltvPrevisto: number;
  /** Quantos meses diferentes tiveram pagamento. */
  mesesAtivos: number;
  /** LTV dividido pelos meses ativos. */
  ticketMensal: number | null;
  /** Quanto as mensalidades em vigor somam por mês; nulo para quem não tem. */
  mrr: number | null;
  /** Vendas com algum pagamento mais as entradas avulsas recebidas. */
  compras: number;
  valorPorCompra: number | null;
  /** Só parcelas de venda, sem as canceladas. */
  pagas: number;
  totalDeParcelas: number;
  /** De 0 a 100: das parcelas pagas, quantas entraram até o vencimento. */
  pagasEmDia: number | null;
  /** A parcela em aberto mais antiga. */
  proxima: LinhaDeParcela | null;
  diasDeAtraso: number | null;
  primeiroPagamento: string | null;
  ultimoPagamento: string | null;
  diasSemPagar: number | null;
  /** Fim do contrato com prazo em vigor (o vencimento da última parcela). */
  contratoAte: string | null;
  /** De quantos em quantos dias costuma comprar (só quem não tem mensalidade em vigor). */
  voltaACada: number | null;
  retornoEsperado: string | null;
  vendas: string[];
  formas: string[];
  /** Os meses em que ele tem parcela paga ou em aberto, e as situações delas (para os filtros). */
  meses: string[];
  situacoes: Situacao[];
}

const DIA = 86_400_000;
const diasEntre = (de: string, ate: string) =>
  Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / DIA);

/** O dia `meses` antes de `dia` (dia 31 cai no último dia do mês mais curto). */
export function mesesAntes(dia: string, meses: number): string {
  const [a = 0, m = 1, d = 1] = dia.split("-").map(Number);
  const total = a * 12 + (m - 1) - meses;
  const ano = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  const ultimo = new Date(Date.UTC(ano, mes, 0)).getUTCDate();
  return `${ano}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}

const JANELA_PADRAO = 6;
const estaAberta = (l: LinhaDeParcela) => l.situacao === "vencida" || l.situacao === "a_receber";
const unicos = <T>(lista: readonly T[]) => [...new Set(lista)];

function fichaDoCliente(
  todas: readonly LinhaDeParcela[],
  recortes: readonly Recorte[],
  hoje: string,
): FichaDoCliente {
  const vendas = unicos(todas.map((l) => l.venda));
  const primeira = vendas[0]!;
  const perfil = vendas.find((v) => v.perfil)?.perfil ?? null;
  const parcelas = recortes.length ? todas.filter((l) => noRecorte(l, recortes)) : [...todas];

  const abertas = todas.filter(estaAberta).sort((a, b) => a.due_on.localeCompare(b.due_on));
  const recebidas = todas
    .filter((l) => l.situacao === "recebida")
    .sort((a, b) => dataDaParcela(a).localeCompare(dataDaParcela(b)));
  const totais = totaisDasParcelas(todas);
  const mesesPagos = unicos(recebidas.map((l) => dataDaParcela(l).slice(0, 7)));
  const deVenda = todas.filter((l) => !l.venda.avulsa && l.situacao !== "cancelada");
  const pagas = deVenda.filter((l) => l.situacao === "recebida");

  // Contrato com prazo vale enquanto tem parcela por vir; mensalidade, enquanto está ligada.
  const emVigor = vendas.filter(
    (v) =>
      v.recorrente &&
      !v.perdida &&
      (v.meses ? abertas.some((l) => l.venda === v) : v.recorrencia_ativa),
  );
  const mensalidades = emVigor.map((v) => {
    const l =
      abertas.find((x) => x.venda === v) ?? [...recebidas].reverse().find((x) => x.venda === v);
    return l?.amount_cents ?? 0;
  });
  const tipo: TipoDeCliente = emVigor.some((v) => v.meses)
    ? "contrato"
    : emVigor.length > 0
      ? "mensalidade"
      : vendas.some((v) => v.recorrente)
        ? "encerrado"
        : "avulso";
  const fimDosContratos = abertas
    .filter((l) => l.venda.meses && emVigor.includes(l.venda))
    .map((l) => l.due_on);

  // Uma venda conta como uma compra (no dia do primeiro pagamento); cada entrada avulsa, também.
  const vendasPagas = unicos(pagas.map((l) => l.venda));
  const avulsasPagas = recebidas.filter((l) => l.venda.avulsa);
  const compras = vendasPagas.length + avulsasPagas.length;
  const diasDeCompra = unicos([
    ...vendasPagas.map((v) => dataDaParcela(recebidas.find((l) => l.venda === v)!)),
    ...avulsasPagas.map(dataDaParcela),
  ]).sort();
  const ultimaCompra = diasDeCompra.at(-1) ?? null;
  const voltaACada =
    emVigor.length === 0 && diasDeCompra.length > 1
      ? Math.max(
          1,
          Math.round(diasEntre(diasDeCompra[0]!, ultimaCompra!) / (diasDeCompra.length - 1)),
        )
      : null;
  const retornoEsperado = voltaACada && ultimaCompra ? somarDias(ultimaCompra, voltaACada) : null;

  const primeiroPagamento = recebidas[0] ? dataDaParcela(recebidas[0]) : null;
  const ultimoPagamento = recebidas.length ? dataDaParcela(recebidas.at(-1)!) : null;
  const vencida = abertas.find((l) => l.situacao === "vencida");
  const agendado = perfil?.proximo_agendamento ?? null;
  const ativo =
    perfil?.ativo === true ||
    (ultimoPagamento !== null &&
      ultimoPagamento >= mesesAntes(hoje, perfil?.janela_meses ?? JANELA_PADRAO));

  const status: StatusDoCliente = vencida
    ? "atrasado"
    : abertas.length > 0 || emVigor.length > 0
      ? "em_dia"
      : ultimoPagamento === null
        ? "sem_pagamento"
        : agendado
          ? "em_dia"
          : !ativo
            ? "inativo"
            : retornoEsperado && retornoEsperado < hoje
              ? "hora_de_voltar"
              : "em_dia";

  return {
    contact_id: primeira.contact_id,
    nome: primeira.cliente,
    telefone: primeira.telefone,
    perfil,
    parcelas,
    ...(recortes.length ? totaisDasParcelas(parcelas) : totais),
    status,
    tipo,
    ltv: totais.recebido,
    ltvPrevisto: totais.recebido + totais.aReceber + totais.vencido,
    mesesAtivos: mesesPagos.length,
    ticketMensal: mesesPagos.length ? Math.round(totais.recebido / mesesPagos.length) : null,
    mrr: emVigor.length ? mensalidades.reduce((t, v) => t + v, 0) : null,
    compras,
    valorPorCompra: compras ? Math.round(totais.recebido / compras) : null,
    pagas: pagas.length,
    totalDeParcelas: deVenda.length,
    pagasEmDia: pagas.length
      ? Math.round(
          (pagas.filter((l) => dataDaParcela(l).slice(0, 10) <= l.due_on).length / pagas.length) *
            100,
        )
      : null,
    proxima: abertas[0] ?? null,
    diasDeAtraso: vencida ? diasEntre(vencida.due_on, hoje) : null,
    primeiroPagamento,
    ultimoPagamento,
    diasSemPagar: ultimoPagamento ? Math.max(0, diasEntre(ultimoPagamento, hoje)) : null,
    contratoAte: fimDosContratos.at(-1) ?? null,
    voltaACada,
    retornoEsperado,
    vendas: unicos(vendas.filter((v) => !v.avulsa).map((v) => v.nome || "Venda")),
    formas: unicos(todas.flatMap((l) => l.forma ?? l.venda.forma ?? [])),
    meses: unicos(
      todas.filter((l) => l.situacao !== "cancelada").map((l) => dataDaParcela(l).slice(0, 7)),
    ).sort(),
    situacoes: unicos(todas.map((l) => l.situacao)),
  };
}

/**
 * Um cliente por linha: quem deve primeiro (o maior valor), depois por ordem de nome. Com recorte,
 * só quem tem alguma parcela dentro dele.
 */
export function fichasDosClientes(
  linhas: readonly LinhaDeParcela[],
  hoje: string,
  recortes: readonly Recorte[] = [],
): FichaDoCliente[] {
  const porCliente = new Map<string, LinhaDeParcela[]>();
  for (const l of linhas) {
    const lista = porCliente.get(l.venda.contact_id);
    if (lista) lista.push(l);
    else porCliente.set(l.venda.contact_id, [l]);
  }
  return [...porCliente.values()]
    .map((lista) => fichaDoCliente(lista, recortes, hoje))
    .filter((c) => c.parcelas.length > 0)
    .sort((a, b) => b.vencido - a.vencido || a.nome.localeCompare(b.nome, "pt-BR"));
}

export interface VendaDaFicha {
  venda: VendaDaCarteira;
  parcelas: LinhaDeParcela[];
  /** "2 de 6 pagas" da venda inteira, sem as canceladas. */
  pagas: number;
  vivas: number;
}

/** As parcelas do cliente separadas por venda: a que tem vencida primeiro, depois a que tem a receber. */
export function vendasDaFicha(
  parcelas: readonly LinhaDeParcela[],
  todas: readonly LinhaDeParcela[] = parcelas,
): VendaDaFicha[] {
  const peso = (ls: LinhaDeParcela[]) =>
    ls.some((l) => l.situacao === "vencida") ? 0 : ls.some(estaAberta) ? 1 : 2;
  const ultima = (ls: LinhaDeParcela[]) => ls.reduce((m, l) => (l.due_on > m ? l.due_on : m), "");
  return unicos(parcelas.map((l) => l.venda))
    .map((venda) => {
      const vivas = todas.filter((l) => l.venda === venda && l.situacao !== "cancelada");
      return {
        venda,
        parcelas: parcelas.filter((l) => l.venda === venda),
        pagas: vivas.filter((l) => l.situacao === "recebida").length,
        vivas: vivas.length,
      };
    })
    .sort(
      (a, b) =>
        peso(a.parcelas) - peso(b.parcelas) || ultima(b.parcelas).localeCompare(ultima(a.parcelas)),
    );
}

export function tipoDaVenda(v: VendaDaCarteira): string {
  if (v.avulsa) return "Lançadas direto nas Finanças";
  if (v.perdida) return "Venda cancelada";
  if (!v.recorrente) return "Venda única";
  if (v.meses) return `Contrato de ${v.meses} ${v.meses === 1 ? "mês" : "meses"}`;
  return v.recorrencia_ativa ? "Mensalidade sem prazo" : "Recorrência encerrada";
}

/** A busca da tela: cliente, telefone, venda, produto ou anotação, sem acento. */
export function buscarParcelas(linhas: readonly LinhaDeParcela[], busca: string): LinhaDeParcela[] {
  const termos = semAcento(busca).split(/\s+/).filter(Boolean);
  if (termos.length === 0) return [...linhas];
  return linhas.filter((l) => {
    const v = l.venda;
    const texto = semAcento(
      `${v.cliente} ${v.telefone ?? ""} ${v.nome} ${v.produtos} ${l.lancamento?.nota ?? ""}`,
    );
    return termos.every((x) => texto.includes(x));
  });
}
