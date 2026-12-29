/**
 * AS REGRAS LIVRES DAS LISTAS: o catálogo do que se pode perguntar sobre um cliente, o formato gravado
 * e a avaliação. Puro (roda no navegador e no servidor).
 */
import { z } from "zod";

export type Tipo = "numero" | "data" | "futuro" | "lista" | "simnao" | "texto";

/** De onde o servidor precisa ler para responder (`dados.ts`). */
export type Fonte =
  | "vendas"
  | "funil"
  | "conversas"
  | "agenda"
  | "disparos"
  | "listas"
  | "tarefas"
  | "envios"
  | "contato";

export interface Lead {
  funil_id: string;
  etapa_id: string;
  status: string;
  motivo: string | null;
  responsavel: string | null;
  valor: number;
  etapa_desde: string | null;
  criado: string;
  campanha_id: string | null;
  landing_id: string | null;
  criativo_id: string | null;
  anuncio_id: string | null;
  utm_source: string | null;
  utm_campaign: string | null;
  campos: Record<string, unknown>;
}

export interface Dados {
  compras: { em: string; cents: number }[];
  produtos: string[];
  recorrente: boolean;
  formas: string[];
  a_vencer: string[];
  em_aberto: number;
  msg_nossa: string | null;
  aguardando: boolean;
  conversou: boolean;
  atendimentos: {
    em: string;
    status: string;
    tipo: string | null;
    profissional: string | null;
  }[];
  anuncios: string[];
  leads: Lead[];
  disparos: string[];
  respostas: string[];
  origem: string | null;
  email: string | null;
  /** `MM-DD`. */
  nascimento: string | null;
  campos: Record<string, unknown>;
  listas: string[];
  tarefa_aberta: boolean;
  tarefa_atrasada: boolean;
  fora_dos_envios: boolean;
}

export const DADOS_VAZIOS: Dados = {
  compras: [],
  produtos: [],
  recorrente: false,
  formas: [],
  a_vencer: [],
  em_aberto: 0,
  msg_nossa: null,
  aguardando: false,
  conversou: false,
  atendimentos: [],
  anuncios: [],
  leads: [],
  disparos: [],
  respostas: [],
  origem: null,
  email: null,
  nascimento: null,
  campos: {},
  listas: [],
  tarefa_aberta: false,
  tarefa_atrasada: false,
  fora_dos_envios: false,
};

/** O que o avaliador lê de um cliente (um recorte de `FatosDoCliente`). */
export interface Sujeito {
  nome?: string;
  telefone?: string | null;
  tags: string[];
  criado_em: string;
  compras: number;
  ultima_compra: string | null;
  ultima_mensagem_dele: string | null;
  ultima_visita: string | null;
  tem_agendamento: boolean;
  atrasada_desde: string | null;
  dados?: Dados;
}

const DIA_MS = 86_400_000;
const haDias = (data: string, agora: Date) =>
  Math.floor((agora.getTime() - Date.parse(data)) / DIA_MS);

const maisNova = (datas: ReadonlyArray<string | null>): string | null =>
  datas.reduce<string | null>((a, b) => (b && (!a || Date.parse(b) > Date.parse(a)) ? b : a), null);
const maisAntiga = (datas: readonly string[]) =>
  [...datas].sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;

const texto = (v: unknown) =>
  v === null || v === undefined ? "" : Array.isArray(v) ? v.join(", ") : String(v);

interface Ctx {
  agora: Date;
  /** Só conta o que aconteceu nos últimos N dias (campos `periodo`). */
  dias: number | null;
  chave: string;
}

interface Base {
  grupo: string;
  rotulo: string;
  fontes?: Fonte[];
  /** A pergunta aceita «nos últimos X dias». */
  periodo?: boolean;
  dinheiro?: boolean;
  /** Onde estão as opções de uma regra `lista` (`/api/v1/listas/opcoes`). */
  opcoes?: string;
}
type Campo = Base &
  (
    | { tipo: "numero"; ler: (s: Sujeito, d: Dados, c: Ctx) => number }
    | { tipo: "data"; ler: (s: Sujeito, d: Dados, c: Ctx) => string | null }
    | { tipo: "futuro"; ler: (s: Sujeito, d: Dados, c: Ctx) => string[] }
    | { tipo: "lista"; ler: (s: Sujeito, d: Dados, c: Ctx) => Array<string | null> }
    | { tipo: "simnao"; ler: (s: Sujeito, d: Dados, c: Ctx) => boolean }
    | { tipo: "texto"; ler: (s: Sujeito, d: Dados, c: Ctx) => string }
  );

const noPeriodo = <T extends { em: string }>(itens: readonly T[], c: Ctx) =>
  c.dias ? itens.filter((i) => haDias(i.em, c.agora) <= c.dias!) : [...itens];
const soma = (itens: readonly { cents: number }[]) => itens.reduce((n, i) => n + i.cents, 0);
const atendidos = (d: Dados) => d.atendimentos.filter((a) => a.status === "completed");
const futuros = (d: Dados, agora: Date) =>
  d.atendimentos.filter(
    (a) =>
      (a.status === "pending" || a.status === "confirmed") && Date.parse(a.em) > agora.getTime(),
  );
const abertos = (d: Dados) => d.leads.filter((l) => l.status === "open");

/** Próximo aniversário (`MM-DD`) como data, a partir de hoje em São Paulo. */
export function proximoAniversario(mmdd: string, agora: Date): string {
  const hoje = new Date(agora.getTime() - 3 * 3_600_000).toISOString().slice(0, 10);
  const ano = Number(hoje.slice(0, 4));
  return `${mmdd < hoje.slice(5) ? ano + 1 : ano}-${mmdd}`;
}

export const CAMPOS = {
  compras_qtd: {
    grupo: "Compras",
    rotulo: "Quantidade de compras",
    tipo: "numero",
    periodo: true,
    fontes: ["vendas"],
    ler: (s, d, c) => (c.dias ? noPeriodo(d.compras, c).length : s.compras),
  },
  ultima_compra: {
    grupo: "Compras",
    rotulo: "Última compra",
    tipo: "data",
    ler: (s) => s.ultima_compra,
  },
  primeira_compra: {
    grupo: "Compras",
    rotulo: "Primeira compra",
    tipo: "data",
    fontes: ["vendas"],
    ler: (_s, d) => maisAntiga(d.compras.map((x) => x.em)),
  },
  total_gasto: {
    grupo: "Compras",
    rotulo: "Valor total gasto",
    tipo: "numero",
    dinheiro: true,
    periodo: true,
    fontes: ["vendas"],
    ler: (_s, d, c) => soma(noPeriodo(d.compras, c)),
  },
  ticket_medio: {
    grupo: "Compras",
    rotulo: "Ticket médio",
    tipo: "numero",
    dinheiro: true,
    fontes: ["vendas"],
    ler: (_s, d) => (d.compras.length ? soma(d.compras) / d.compras.length : 0),
  },
  maior_compra: {
    grupo: "Compras",
    rotulo: "Maior compra",
    tipo: "numero",
    dinheiro: true,
    fontes: ["vendas"],
    ler: (_s, d) => Math.max(0, ...d.compras.map((x) => x.cents)),
  },
  produto: {
    grupo: "Compras",
    rotulo: "Comprou o produto ou serviço",
    tipo: "lista",
    opcoes: "produtos",
    fontes: ["vendas"],
    ler: (_s, d) => d.produtos,
  },
  recorrente: {
    grupo: "Compras",
    rotulo: "Tem compra recorrente",
    tipo: "simnao",
    fontes: ["vendas"],
    ler: (_s, d) => d.recorrente,
  },
  parcela_atrasada: {
    grupo: "Pagamentos",
    rotulo: "Parcela atrasada",
    tipo: "data",
    ler: (s) => s.atrasada_desde,
  },
  parcela_a_vencer: {
    grupo: "Pagamentos",
    rotulo: "Parcela a vencer",
    tipo: "futuro",
    fontes: ["vendas"],
    ler: (_s, d) => d.a_vencer,
  },
  em_aberto: {
    grupo: "Pagamentos",
    rotulo: "Valor em aberto",
    tipo: "numero",
    dinheiro: true,
    fontes: ["vendas"],
    ler: (_s, d) => d.em_aberto,
  },
  forma_pagamento: {
    grupo: "Pagamentos",
    rotulo: "Forma de pagamento",
    tipo: "lista",
    opcoes: "formas",
    fontes: ["vendas"],
    ler: (_s, d) => d.formas,
  },
  msg_dele: {
    grupo: "Conversas",
    rotulo: "Última mensagem do cliente",
    tipo: "data",
    ler: (s) => s.ultima_mensagem_dele,
  },
  msg_nossa: {
    grupo: "Conversas",
    rotulo: "Última mensagem da empresa",
    tipo: "data",
    fontes: ["conversas"],
    ler: (_s, d) => d.msg_nossa,
  },
  aguardando: {
    grupo: "Conversas",
    rotulo: "Esperando nossa resposta",
    tipo: "simnao",
    fontes: ["conversas"],
    ler: (_s, d) => d.aguardando,
  },
  conversou: {
    grupo: "Conversas",
    rotulo: "Já conversou pelo Inbox",
    tipo: "simnao",
    fontes: ["conversas"],
    ler: (_s, d) => d.conversou,
  },
  sem_sinal: {
    grupo: "Conversas",
    rotulo: "Último sinal (mensagem, visita ou compra)",
    tipo: "data",
    ler: (s) => maisNova([s.ultima_mensagem_dele, s.ultima_visita, s.ultima_compra]) ?? s.criado_em,
  },
  horario_marcado: {
    grupo: "Agenda",
    rotulo: "Horário marcado",
    tipo: "futuro",
    fontes: ["agenda"],
    ler: (s, d, c) => {
      const datas = futuros(d, c.agora).map((a) => a.em);
      // Sem a agenda lida (filtro antigo), vale o que se sabe: tem ou não tem.
      return s.dados ? datas : s.tem_agendamento ? [c.agora.toISOString()] : [];
    },
  },
  ultimo_atendimento: {
    grupo: "Agenda",
    rotulo: "Último atendimento ou reunião",
    tipo: "data",
    ler: (s) => s.ultima_visita,
  },
  atendimentos_qtd: {
    grupo: "Agenda",
    rotulo: "Quantidade de atendimentos",
    tipo: "numero",
    periodo: true,
    fontes: ["agenda"],
    ler: (_s, d, c) => noPeriodo(atendidos(d), c).length,
  },
  faltas: {
    grupo: "Agenda",
    rotulo: "Faltas",
    tipo: "numero",
    periodo: true,
    fontes: ["agenda"],
    ler: (_s, d, c) =>
      noPeriodo(
        d.atendimentos.filter((a) => a.status === "no_show"),
        c,
      ).length,
  },
  cancelamentos: {
    grupo: "Agenda",
    rotulo: "Cancelamentos",
    tipo: "numero",
    periodo: true,
    fontes: ["agenda"],
    ler: (_s, d, c) =>
      noPeriodo(
        d.atendimentos.filter((a) => a.status === "cancelled"),
        c,
      ).length,
  },
  tipo_servico: {
    grupo: "Agenda",
    rotulo: "Tipo de compromisso",
    tipo: "lista",
    opcoes: "tipos",
    fontes: ["agenda"],
    ler: (_s, d) => d.atendimentos.filter((a) => a.status !== "cancelled").map((a) => a.tipo),
  },
  profissional: {
    grupo: "Agenda",
    rotulo: "Profissional que atendeu",
    tipo: "lista",
    opcoes: "membros",
    fontes: ["agenda"],
    ler: (_s, d) => atendidos(d).map((a) => a.profissional),
  },
  anuncio: {
    grupo: "Marketing",
    rotulo: "Veio do anúncio",
    tipo: "lista",
    opcoes: "anuncios",
    fontes: ["funil", "contato"],
    ler: (_s, d) => [...d.anuncios, ...d.leads.map((l) => l.anuncio_id)],
  },
  veio_de_anuncio: {
    grupo: "Marketing",
    rotulo: "Veio de algum anúncio",
    tipo: "simnao",
    fontes: ["funil", "contato"],
    ler: (_s, d) => d.anuncios.length > 0 || d.leads.some((l) => l.anuncio_id),
  },
  landing_page: {
    grupo: "Marketing",
    rotulo: "Veio da landing page",
    tipo: "lista",
    opcoes: "landings",
    fontes: ["funil"],
    ler: (_s, d) => d.leads.map((l) => l.landing_id),
  },
  criativo: {
    grupo: "Marketing",
    rotulo: "Veio do criativo",
    tipo: "lista",
    opcoes: "criativos",
    fontes: ["funil"],
    ler: (_s, d) => d.leads.map((l) => l.criativo_id),
  },
  campanha: {
    grupo: "Marketing",
    rotulo: "Está na campanha",
    tipo: "lista",
    opcoes: "campanhas",
    fontes: ["funil"],
    ler: (_s, d) => d.leads.map((l) => l.campanha_id),
  },
  disparo_recebido: {
    grupo: "Marketing",
    rotulo: "Recebeu disparo",
    tipo: "data",
    fontes: ["disparos"],
    ler: (_s, d) => maisNova(d.disparos),
  },
  disparo_respondido: {
    grupo: "Marketing",
    rotulo: "Respondeu disparo",
    tipo: "data",
    fontes: ["disparos"],
    ler: (_s, d) => maisNova(d.respostas),
  },
  origem: {
    grupo: "Marketing",
    rotulo: "Origem do cadastro",
    tipo: "lista",
    opcoes: "origens",
    fontes: ["contato"],
    ler: (_s, d) => [d.origem],
  },
  utm_source: {
    grupo: "Marketing",
    rotulo: "UTM source",
    tipo: "texto",
    fontes: ["funil"],
    ler: (_s, d) => d.leads.map((l) => l.utm_source ?? "").join(" "),
  },
  utm_campaign: {
    grupo: "Marketing",
    rotulo: "UTM campaign",
    tipo: "texto",
    fontes: ["funil"],
    ler: (_s, d) => d.leads.map((l) => l.utm_campaign ?? "").join(" "),
  },
  funil: {
    grupo: "Funil",
    rotulo: "Funil",
    tipo: "lista",
    opcoes: "funis",
    fontes: ["funil"],
    ler: (_s, d) => d.leads.map((l) => l.funil_id),
  },
  etapa: {
    grupo: "Funil",
    rotulo: "Etapa do funil",
    tipo: "lista",
    opcoes: "etapas",
    fontes: ["funil"],
    ler: (_s, d) => d.leads.map((l) => l.etapa_id),
  },
  situacao: {
    grupo: "Funil",
    rotulo: "Situação do negócio",
    tipo: "lista",
    opcoes: "situacoes",
    fontes: ["funil"],
    ler: (_s, d) => d.leads.map((l) => l.status),
  },
  na_etapa_desde: {
    grupo: "Funil",
    rotulo: "Entrou na etapa atual (negócio aberto)",
    tipo: "data",
    fontes: ["funil"],
    ler: (_s, d) => maisNova(abertos(d).map((l) => l.etapa_desde ?? l.criado)),
  },
  motivo_perda: {
    grupo: "Funil",
    rotulo: "Motivo da perda",
    tipo: "texto",
    fontes: ["funil"],
    ler: (_s, d) =>
      d.leads
        .map((l) => l.motivo ?? "")
        .join(" ")
        .trim(),
  },
  responsavel: {
    grupo: "Funil",
    rotulo: "Responsável",
    tipo: "lista",
    opcoes: "membros",
    fontes: ["funil"],
    ler: (_s, d) => d.leads.map((l) => l.responsavel),
  },
  valor_negocio: {
    grupo: "Funil",
    rotulo: "Valor em negócios abertos",
    tipo: "numero",
    dinheiro: true,
    fontes: ["funil"],
    ler: (_s, d) => abertos(d).reduce((n, l) => n + l.valor, 0),
  },
  tag: {
    grupo: "Pessoa",
    rotulo: "Tag",
    tipo: "lista",
    opcoes: "tags",
    ler: (s) => s.tags.map((t) => t.toLowerCase()),
  },
  campo: {
    grupo: "Pessoa",
    rotulo: "Campo personalizado",
    tipo: "texto",
    opcoes: "campos",
    fontes: ["funil", "contato"],
    ler: (_s, d, c) =>
      [d.campos, ...d.leads.map((l) => l.campos)]
        .map((x) => texto(x[c.chave]))
        .filter(Boolean)
        .join(" "),
  },
  nome: { grupo: "Pessoa", rotulo: "Nome", tipo: "texto", ler: (s) => s.nome ?? "" },
  telefone: { grupo: "Pessoa", rotulo: "Telefone", tipo: "texto", ler: (s) => s.telefone ?? "" },
  email: {
    grupo: "Pessoa",
    rotulo: "E-mail",
    tipo: "texto",
    fontes: ["contato"],
    ler: (_s, d) => d.email ?? "",
  },
  aniversario: {
    grupo: "Pessoa",
    rotulo: "Aniversário",
    tipo: "futuro",
    fontes: ["contato"],
    ler: (_s, d, c) => (d.nascimento ? [proximoAniversario(d.nascimento, c.agora)] : []),
  },
  cadastro: {
    grupo: "Pessoa",
    rotulo: "Cadastrado",
    tipo: "data",
    ler: (s) => s.criado_em,
  },
  outra_lista: {
    grupo: "Outros",
    rotulo: "Está em outra lista (manual)",
    tipo: "lista",
    opcoes: "listas",
    fontes: ["listas"],
    ler: (_s, d) => d.listas,
  },
  tarefa_aberta: {
    grupo: "Outros",
    rotulo: "Tem tarefa aberta",
    tipo: "simnao",
    fontes: ["tarefas"],
    ler: (_s, d) => d.tarefa_aberta,
  },
  tarefa_atrasada: {
    grupo: "Outros",
    rotulo: "Tem tarefa atrasada",
    tipo: "simnao",
    fontes: ["tarefas"],
    ler: (_s, d) => d.tarefa_atrasada,
  },
  fora_dos_envios: {
    grupo: "Outros",
    rotulo: "Pediu para não receber mensagens",
    tipo: "simnao",
    fontes: ["envios"],
    ler: (_s, d) => d.fora_dos_envios,
  },
} satisfies Record<string, Campo>;

export type ChaveDoCampo = keyof typeof CAMPOS;
export const campoDe = (c: ChaveDoCampo): Campo => CAMPOS[c];

export const OPERADORES: Record<Tipo, ReadonlyArray<readonly [string, string]>> = {
  numero: [
    ["pelo_menos", "pelo menos"],
    ["no_maximo", "no máximo"],
    ["igual", "exatamente"],
  ],
  data: [
    ["ha_mais", "há pelo menos (dias)"],
    ["ha_menos", "nos últimos (dias)"],
    ["alguma", "tem"],
    ["nunca", "não tem / nunca"],
  ],
  futuro: [
    ["proximos", "nos próximos (dias)"],
    ["algum", "tem"],
    ["nenhum", "não tem"],
  ],
  lista: [
    ["um_de", "é um destes"],
    ["nenhum_de", "não é nenhum destes"],
  ],
  simnao: [
    ["sim", "sim"],
    ["nao", "não"],
  ],
  texto: [
    ["contem", "contém"],
    ["nao_contem", "não contém"],
    ["igual", "é igual a"],
    ["preenchido", "está preenchido"],
    ["vazio", "está vazio"],
  ],
};

const chaves = Object.keys(CAMPOS) as [ChaveDoCampo, ...ChaveDoCampo[]];

export const regraSchema = z.strictObject({
  campo: z.enum(chaves),
  op: z.string().max(20),
  numero: z.number().min(0).max(1_000_000_000).nullable().default(null),
  dias: z.number().int().min(1).max(3650).nullable().default(null),
  valores: z.array(z.string().max(200)).max(200).default([]),
  texto: z.string().max(200).default(""),
  chave: z.string().max(80).default(""),
});
export type Regra = z.infer<typeof regraSchema>;

const juncao = z.enum(["todas", "qualquer"]).default("todas");
export const subgrupoSchema = z.strictObject({ juncao, itens: z.array(regraSchema).max(20) });
export const grupoSchema = z.strictObject({
  juncao,
  itens: z.array(z.union([regraSchema, subgrupoSchema])).max(40),
});
export type Subgrupo = z.infer<typeof subgrupoSchema>;
export type Grupo = z.infer<typeof grupoSchema>;

export const ehSubgrupo = (i: Regra | Subgrupo): i is Subgrupo => "itens" in i;

export function novaRegra(campo: ChaveDoCampo): Regra {
  const op = OPERADORES[campoDe(campo).tipo][0]![0];
  return regraSchema.parse({ campo, op });
}

/** A regra já tem o que precisa para valer? As pela metade são ignoradas. */
export function regraCompleta(r: Regra): boolean {
  const c = campoDe(r.campo);
  if (!OPERADORES[c.tipo].some(([op]) => op === r.op)) return false;
  if (r.campo === "campo" && !r.chave) return false;
  if (c.tipo === "numero") return r.numero !== null;
  if (r.op === "ha_mais" || r.op === "ha_menos" || r.op === "proximos") return r.dias !== null;
  if (c.tipo === "lista") return r.valores.length > 0;
  if (r.op === "contem" || r.op === "nao_contem" || r.op === "igual") return r.texto.trim() !== "";
  return true;
}

export const regrasDe = (g: Grupo | undefined): Regra[] =>
  (g?.itens ?? []).flatMap((i) => (ehSubgrupo(i) ? i.itens : [i]));

export const temRegra = (g: Grupo | undefined) => regrasDe(g).some(regraCompleta);

export const fontesDe = (g: Grupo | undefined): Fonte[] =>
  regrasDe(g)
    .filter(regraCompleta)
    .flatMap((r) => campoDe(r.campo).fontes ?? []);

export function passaNaRegra(s: Sujeito, r: Regra, agora: Date): boolean {
  const campo = campoDe(r.campo);
  const d = s.dados ?? DADOS_VAZIOS;
  const ctx: Ctx = { agora, dias: campo.periodo ? r.dias : null, chave: r.chave };
  switch (campo.tipo) {
    case "numero": {
      const v = campo.ler(s, d, ctx);
      const alvo = campo.dinheiro ? Math.round(r.numero! * 100) : r.numero!;
      return r.op === "pelo_menos" ? v >= alvo : r.op === "no_maximo" ? v <= alvo : v === alvo;
    }
    case "data": {
      const v = campo.ler(s, d, ctx);
      if (r.op === "nunca") return !v;
      if (!v) return false;
      if (r.op === "alguma") return true;
      return r.op === "ha_mais" ? haDias(v, agora) >= r.dias! : haDias(v, agora) <= r.dias!;
    }
    case "futuro": {
      const v = campo.ler(s, d, ctx);
      if (r.op === "nenhum") return v.length === 0;
      if (r.op === "algum") return v.length > 0;
      // Dia inteiro: o aniversário de hoje entra em «nos próximos 1 dia».
      return v.some((x) => {
        const faltam = Math.ceil((Date.parse(x) - agora.getTime()) / DIA_MS);
        return faltam >= 0 && faltam <= r.dias!;
      });
    }
    case "lista": {
      const tem = new Set(campo.ler(s, d, ctx));
      const algum = r.valores.some((v) => tem.has(r.campo === "tag" ? v.toLowerCase() : v));
      return r.op === "um_de" ? algum : !algum;
    }
    case "simnao":
      return campo.ler(s, d, ctx) === (r.op === "sim");
    case "texto": {
      const v = campo.ler(s, d, ctx).trim().toLowerCase();
      const alvo = r.texto.trim().toLowerCase();
      if (r.op === "vazio") return !v;
      if (r.op === "preenchido") return !!v;
      if (r.op === "igual") return v === alvo;
      return r.op === "contem" ? v.includes(alvo) : !v.includes(alvo);
    }
  }
}

export function passaNoGrupo(s: Sujeito, g: Grupo | Subgrupo | undefined, agora: Date): boolean {
  const resultados = (g?.itens ?? []).flatMap((i) => {
    if (ehSubgrupo(i)) {
      return i.itens.some(regraCompleta) ? [passaNoGrupo(s, i, agora)] : [];
    }
    return regraCompleta(i) ? [passaNaRegra(s, i, agora)] : [];
  });
  if (resultados.length === 0) return true;
  return g!.juncao === "qualquer" ? resultados.some(Boolean) : resultados.every(Boolean);
}

export function regraEmFrase(r: Regra): string {
  const c = campoDe(r.campo);
  const rotulo = r.campo === "campo" ? r.chave : c.rotulo;
  const dias = `${r.dias} ${r.dias === 1 ? "dia" : "dias"}`;
  if (c.tipo === "numero") {
    const op = OPERADORES.numero.find(([v]) => v === r.op)?.[1] ?? "";
    const periodo = c.periodo && r.dias ? ` nos últimos ${dias}` : "";
    return `${rotulo}: ${op} ${c.dinheiro ? "R$ " : ""}${r.numero}${periodo}`;
  }
  if (r.op === "ha_mais") return `${rotulo}: há ${dias} ou mais`;
  if (r.op === "ha_menos") return `${rotulo}: nos últimos ${dias}`;
  if (r.op === "proximos") return `${rotulo}: nos próximos ${dias}`;
  if (c.tipo === "lista") {
    const nao = r.op === "nenhum_de" ? "não " : "";
    return r.campo === "tag"
      ? `${nao}tem a tag ${r.valores.join(" ou ")}`
      : `${rotulo}: ${nao}um de ${r.valores.length}`;
  }
  if (c.tipo === "simnao") return `${rotulo}: ${r.op === "sim" ? "sim" : "não"}`;
  const op = OPERADORES[c.tipo].find(([v]) => v === r.op)?.[1] ?? "";
  return `${rotulo} ${op}${r.texto && c.tipo === "texto" ? ` «${r.texto}»` : ""}`;
}

export function grupoEmFrase(g: Grupo | undefined): string {
  const partes = (g?.itens ?? []).flatMap((i) => {
    if (!ehSubgrupo(i)) return regraCompleta(i) ? [regraEmFrase(i)] : [];
    const dentro = i.itens.filter(regraCompleta).map(regraEmFrase);
    return dentro.length ? [`(${dentro.join(i.juncao === "qualquer" ? " ou " : " e ")})`] : [];
  });
  return partes.join(g?.juncao === "qualquer" ? " ou " : " · ");
}
