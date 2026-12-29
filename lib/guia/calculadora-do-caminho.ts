/**
 * A CONTA DA META, uma calculadora só: a meta por mês, quantos clientes novos cabem, e o que isso pede de
 * contato, de MQL e de verba. Funções PURAS. Abre com os números do plano; mexer é simular, e "Salvar no
 * plano" leva o que mudou. O que a empresa já mediu nunca é trocado por aqui: muda na linha "Hoje".
 */
import { ehReal, reaisBR, type Caminho } from "./caminho";
import { mesesEmTexto, planoDaMeta, type PlanoDaMeta } from "./meta";

export interface Simulacao {
  /** Faturamento por mês (centavos). */
  meta: number | null;
  /** Clientes novos que dá para receber por mês; `null` = sem limite. */
  capacidade: number | null;
  mensal: boolean;
  /** Centavos. */
  ticket: number | null;
  /** % dos contatos que são MQL. */
  mql: number;
  /** % dos MQL que viram cliente. */
  fechamento: number;
  /** Centavos por contato de anúncio. */
  custo: number;
  /** Verba de anúncio por mês (centavos), contando a que já roda. */
  verba: number;
}

const seguro = (n: number | null | undefined) =>
  typeof n === "number" && Number.isFinite(n) && n > 0 ? n : 0;
const paraCima = (n: number) => Math.ceil(n - 1e-9);
const para50 = (cents: number) => Math.ceil(cents / 5_000) * 5_000;
const umaCasa = (n: number) => Math.round(n * 10) / 10;

/** O foco é vender melhor: a conta usa a conversão BOA, que é uma mira, e não a de hoje. */
const miraNaVenda = (c: Caminho) => c.foco === "vendas" || c.foco === "atendimento";

/** Os números do plano, com o que a pessoa mudou por cima. */
export function simulacaoDo(c: Caminho, mudou: Partial<Simulacao> = {}): Simulacao {
  const n = c.numeros;
  const mql = mudou.mql ?? umaCasa(c.mqlUsada);
  // A empresa mediu quantos contatos compram: mudar a taxa de MQL não muda isso, só reparte.
  const medida = !!n.conversao.valor && !miraNaVenda(c);
  const fechamento =
    medida && seguro(mql) > 0
      ? Math.min(100, (100 * c.conversaoUsada) / seguro(mql))
      : c.fechamentoUsado;
  return {
    meta: n.metaMes.valor,
    capacidade: c.capacidade,
    mensal: c.mensal,
    ticket: n.ticket.valor,
    custo: c.custoUsadoCents,
    verba: n.verba.valor ?? 0,
    fechamento: umaCasa(fechamento),
    ...mudou,
    mql,
  };
}

export interface Ritmo {
  contatosDeAnuncio: number;
  /** Clientes novos por mês que os contatos de hoje mais a verba trazem. */
  clientes: number;
  /** Meses até a meta neste ritmo; `null` = não chega. */
  meses: number | null;
}

export interface ResultadoDaConta {
  /** `null` = falta a meta ou o ticket. */
  plano: PlanoDaMeta | null;
  /** Por mês, para o plano fechar; `null` se alguma taxa está em zero. */
  contatos: number | null;
  mqls: number | null;
  /** Contatos por mês além dos que já chegam, e quanto custam só com anúncio. */
  faltamContatos: number | null;
  verbaParaFaltar: number | null;
  /** O que acontece com a verba escrita. */
  comAVerba: Ritmo | null;
  /** O faturamento por mês, mês a mês, até a meta (só para quem cobra todo mês). */
  subida: number[];
}

export function resultadoDaConta(c: Caminho, s: Simulacao): ResultadoDaConta {
  const ticket = seguro(s.ticket);
  const hoje = s.mensal ? (c.numeros.faturamento.valor ?? 0) : 0;
  const plano = planoDaMeta({
    meta: seguro(s.meta),
    ticket,
    hoje,
    capacidade: s.capacidade,
    mensal: s.mensal,
  });
  const fechamento = Math.min(100, seguro(s.fechamento));
  const conversao = (Math.min(100, seguro(s.mql)) * fechamento) / 100;
  const porMes = plano?.porMes ?? 0;
  const contatos = plano && conversao > 0 ? paraCima((100 * porMes) / conversao) : null;
  const custo = seguro(s.custo);
  const chegam = c.contatosHoje ?? 0;
  const faltam = contatos === null ? null : Math.max(0, contatos - chegam);

  let comAVerba: Ritmo | null = null;
  if (plano && conversao > 0) {
    const nova = Math.max(0, seguro(s.verba) - c.gastoAtualCents);
    const contatosDeAnuncio = custo > 0 ? Math.floor(nova / custo) : 0;
    const daria = ((chegam + contatosDeAnuncio) * conversao) / 100;
    const clientes = plano.capacidade === null ? daria : Math.min(plano.capacidade, daria);
    const meses =
      plano.meses === 0
        ? 0
        : s.mensal
          ? clientes > 0
            ? Math.max(1, paraCima(plano.clientes / clientes))
            : null
          : clientes >= plano.clientes - 1e-9
            ? 1
            : null;
    comAVerba = { contatosDeAnuncio, clientes, meses };
  }
  const subida =
    plano?.mensal && plano.meses
      ? Array.from(
          { length: Math.min(plano.meses, 60) },
          (_, i) => hoje + Math.min(plano.clientes, (i + 1) * plano.porMes) * ticket,
        )
      : [];
  return {
    plano,
    contatos,
    mqls: plano && fechamento > 0 ? paraCima((100 * porMes) / fechamento) : null,
    faltamContatos: faltam,
    verbaParaFaltar: faltam === null || custo === 0 ? null : para50(faltam * custo),
    comAVerba,
    subida,
  };
}

export interface ParaSalvar {
  /** O id da pergunta ou da hipótese e o valor a gravar (`null` limpa). */
  valores: Record<string, number | string | null>;
  /** Em palavras, para o botão dizer o que vai mudar. */
  textos: string[];
  /** O que a pessoa mexeu e fica só na simulação, porque a empresa já mediu. */
  soSimula: string[];
}

/**
 * O que "Salvar no plano" grava. Meta, clientes por mês, forma de pagar e verba são decisões: gravam na
 * própria pergunta, a mesma das Perguntas iniciais. Ticket, MQL, fechamento e custo só entram como
 * HIPÓTESE, enquanto a empresa não tem o número de verdade.
 */
export function paraSalvar(c: Caminho, mudou: Partial<Simulacao>): ParaSalvar {
  const n = c.numeros;
  const s = simulacaoDo(c, mudou);
  const antes = simulacaoDo(c);
  const valores: ParaSalvar["valores"] = {};
  const textos: string[] = [];
  const soSimula: string[] = [];
  const pct = (x: number) => `${umaCasa(x).toLocaleString("pt-BR")}%`;

  // A meta que veio da pergunta antiga (90 dias) ou de um chute também pede confirmação.
  if (seguro(s.meta) > 0 && (s.meta !== antes.meta || n.metaMes.origem !== "respondido")) {
    valores.K11 = s.meta;
    textos.push(`meta de ${reaisBR(s.meta!)} por mês`);
  }
  if (s.capacidade !== antes.capacidade) {
    valores.K12 = seguro(s.capacidade) || null;
    textos.push(
      seguro(s.capacidade)
        ? `até ${s.capacidade} clientes novos por mês`
        : "sem limite de clientes",
    );
  }
  if (s.mensal !== antes.mensal) {
    valores.K13 = s.mensal ? "mensal" : "unico";
    textos.push(s.mensal ? "cliente paga todo mês" : "cliente paga uma vez");
  }
  if (s.verba !== antes.verba) {
    valores.K9 = seguro(s.verba);
    textos.push(`verba de ${reaisBR(seguro(s.verba))} por mês`);
  }
  const suposto = (
    campo: "ticket" | "mql" | "fechamento" | "custo",
    id: string,
    pode: boolean,
    nome: string,
    texto: string,
  ) => {
    const valor = seguro(s[campo]);
    if (mudou[campo] === undefined || valor === 0 || valor === antes[campo]) return;
    if (!pode) return void soSimula.push(nome);
    valores[id] = valor;
    textos.push(texto);
  };
  const mira = miraNaVenda(c);
  suposto("ticket", "X7", !ehReal(n.ticket), "o ticket", `ticket de ${reaisBR(seguro(s.ticket))}`);
  suposto("mql", "X9", !ehReal(n.mql), "a taxa de MQL", `${pct(s.mql)} de MQL`);
  suposto(
    "fechamento",
    mira ? "X2" : "X3",
    mira || !n.conversao.valor,
    "o fechamento",
    `${pct(s.fechamento)} dos MQL fechando`,
  );
  suposto(
    "custo",
    "X4",
    !ehReal(n.custoPorContato),
    "o custo por contato",
    `${reaisBR(seguro(s.custo))} por contato`,
  );
  return { valores, textos, soSimula };
}

/** A resposta grande da conta: em quanto tempo a meta chega. */
export function tituloDoPrazo(p: PlanoDaMeta | null): string {
  if (!p) return "Falta a meta ou o ticket";
  if (p.meses === 0) return "A meta já foi batida";
  if (p.meses === null) return "A meta não cabe";
  if (!p.mensal) return "Dá para bater todo mês";
  return `Você chega em ${mesesEmTexto(p.meses)}`;
}
