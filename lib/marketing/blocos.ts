import { z } from "zod";

/**
 * OS BLOCOS de uma página de Marketing — a "linguagem" em que a agência escreve e que o
 * cliente lê. Uma página é uma lista ordenada de blocos; o MESMO conteúdo vira duas telas:
 * a página (rolagem) e a apresentação (slide a slide, ver `slides.ts`).
 *
 * É dado puro, validado aqui (Zod) tanto no servidor (ao gravar) quanto na leitura (a tela
 * ignora o que não entende em vez de quebrar). Os tetos existem para uma página não virar
 * depósito de arquivo: o banco também limita o tamanho do jsonb.
 *
 * ⚠️ A FORMA de `TIPOS_DE_BLOCO` é requisito de instrumento, não estilo (`const X = [...] as const`).
 */
export const TIPOS_DE_BLOCO = [
  "titulo",
  "texto",
  "destaque",
  "lista",
  "cards",
  "metricas",
  "antes-depois",
  "paleta",
  "links",
  "citacao",
  "toggle",
  "imagem",
  "imagem-texto",
  "piramide",
  "fluxo",
  "matriz",
  "ficha",
  "tabela",
  "calculadora",
  "oferta",
  "separador",
  "canvas",
] as const;
export type TipoDeBloco = (typeof TIPOS_DE_BLOCO)[number];

export const MAXIMO_DE_BLOCOS = 150;

/** As formas que um bloco do canvas pode ter (as chaves do dado; o rótulo vem da tela). */
export const FORMAS_DO_CANVAS = [
  "retangulo",
  "arredondado",
  "elipse",
  "losango",
  "nota",
  "texto",
] as const;
export type FormaDoCanvas = (typeof FORMAS_DO_CANVAS)[number];
/** As cores do canvas: nomes (a tela decide o tom, claro e escuro). */
export const CORES_DO_CANVAS = [
  "neutra",
  "verde",
  "azul",
  "amarela",
  "laranja",
  "vermelha",
  "roxa",
] as const;
export type CorDoCanvas = (typeof CORES_DO_CANVAS)[number];
export const MAXIMO_DE_NOS_DO_CANVAS = 200;
export const MAXIMO_DE_LIGACOES_DO_CANVAS = 400;

/** Os dois lados do bloco "antes e depois" (as chaves do dado, não texto de tela). */
export const LADOS_DO_ANTES_DEPOIS = ["antes", "depois"] as const;

/** O tom do destaque. "anotacao" é o recado de produção das peças de conteúdo: não é texto da peça. */
export const TONS_DO_DESTAQUE = ["info", "sucesso", "atencao", "anotacao"] as const;
export type TomDoDestaque = (typeof TONS_DO_DESTAQUE)[number];
export const ehAnotacao = (b: Bloco): boolean => b.tipo === "destaque" && b.tom === "anotacao";

/** Onde o bloco fica na linha (as chaves do dado; o rótulo de tela vem do editor). */
export const ALINHAMENTOS = ["esquerda", "centro", "direita"] as const;
export type Alinhamento = (typeof ALINHAMENTOS)[number];

/** A forma do bloco de níveis: pirâmide (base larga embaixo) ou funil (largo em cima). */
export const FORMAS_DOS_NIVEIS = ["piramide", "funil"] as const;
/** O estilo da matriz 2x2: SWOT clássico (S, W, O, T com cores) ou neutra. */
export const ESTILOS_DA_MATRIZ = ["swot", "neutro"] as const;

/** Onde a oferta está na escada de valor (as chaves do dado; o rótulo vem da tela). */
export const ETAPAS_DA_OFERTA = [
  "isca",
  "entrada",
  "principal",
  "expansao",
  "recorrencia",
] as const;
export type EtapaDaOferta = (typeof ETAPAS_DA_OFERTA)[number];
/** Simples = ficha curta; completa = oferta com promessa, valor empilhado, garantia e objeções. */
export const NIVEIS_DA_OFERTA = ["simples", "completa"] as const;
/** Como o preço é cobrado. */
export const TIPOS_DE_PRECO = [
  "unico",
  "mensal",
  "setup-mensal",
  "sob-consulta",
  "gratuito",
] as const;

/** O quanto da largura uma imagem ocupa. */
export const LARGURAS_DA_IMAGEM = ["pequena", "media", "grande", "total"] as const;
export type LarguraDaImagem = (typeof LARGURAS_DA_IMAGEM)[number];

/** De que lado fica a imagem no bloco "imagem + texto". */
export const LADOS_DA_IMAGEM = ["esquerda", "direita"] as const;

/**
 * A imagem de um bloco é só o NOME do arquivo (`<uuid>.<png|jpg>`) — a empresa dona vem da
 * sessão (ou do link), nunca do conteúdo. Assim uma página não consegue apontar para a imagem
 * de outra empresa. Vazio = ainda sem imagem (o rascunho em construção).
 */
export const NOME_DE_IMAGEM =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(?:png|jpg)$/;
const arquivoDeImagem = z.string().refine((a) => a === "" || NOME_DE_IMAGEM.test(a), {
  message: "Imagem inválida.",
});
const alinhamento = z.enum(ALINHAMENTOS).optional();

const id = z.string().min(1).max(40);
/** Blocos seguidos com a mesma `linha` ficam lado a lado (colunas); sem `linha`, ocupam a largura toda. */
const linha = id.optional();
export const MAXIMO_DE_COLUNAS = 4;
const curto = z.string().trim().max(200);
const longo = z.string().max(5000);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
/** Vazio é aceito (o rascunho ainda sendo escrito); preenchido, só http(s) — nunca `javascript:`. */
const enderecoWeb = z
  .string()
  .trim()
  .max(500)
  .refine((u) => u === "" || /^https?:\/\/[^\s]+$/i.test(u), { message: "Use um link http(s)." });

export const blocoSchema = z.discriminatedUnion("tipo", [
  z.object({
    id,
    linha,
    tipo: z.literal("titulo"),
    nivel: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    texto: curto,
    alinhamento,
  }),
  z.object({ id, linha, tipo: z.literal("texto"), texto: longo, alinhamento }),
  z.object({
    id,
    linha,
    tipo: z.literal("destaque"),
    tom: z.enum(TONS_DO_DESTAQUE),
    texto: longo,
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("lista"),
    estilo: z.enum(["marcadores", "numerada", "check"]),
    itens: z.array(curto).max(40),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("cards"),
    itens: z.array(z.object({ titulo: curto, texto: longo.max(1200) })).max(12),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("metricas"),
    itens: z
      .array(z.object({ rotulo: curto, valor: z.string().trim().max(40), detalhe: curto }))
      .max(8),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("antes-depois"),
    antes: z.object({ titulo: curto, texto: longo.max(1500), imagem: arquivoDeImagem.optional() }),
    depois: z.object({ titulo: curto, texto: longo.max(1500), imagem: arquivoDeImagem.optional() }),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("paleta"),
    cores: z.array(z.object({ nome: curto.max(40), hex })).max(16),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("links"),
    itens: z.array(z.object({ rotulo: curto, url: enderecoWeb })).max(30),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("toggle"),
    /** A linha que fica sempre à vista; o texto aparece ao abrir. */
    titulo: curto,
    texto: longo,
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("citacao"),
    texto: longo.max(1000),
    autor: curto,
    alinhamento,
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("imagem"),
    arquivo: arquivoDeImagem,
    legenda: curto,
    largura: z.enum(LARGURAS_DA_IMAGEM),
    alinhamento: z.enum(ALINHAMENTOS),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("imagem-texto"),
    arquivo: arquivoDeImagem,
    titulo: curto,
    texto: longo.max(2500),
    lado: z.enum(LADOS_DA_IMAGEM),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("piramide"),
    forma: z.enum(FORMAS_DOS_NIVEIS),
    /** Do TOPO para a base (pirâmide) ou do topo largo para a ponta (funil). */
    itens: z.array(z.object({ titulo: curto, texto: longo.max(600) })).max(8),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("fluxo"),
    itens: z.array(z.object({ titulo: curto, texto: curto })).max(24),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("matriz"),
    estilo: z.enum(ESTILOS_DA_MATRIZ),
    /** Na ordem: alto-esquerda, alto-direita, baixo-esquerda, baixo-direita. */
    celulas: z.array(z.object({ titulo: curto, texto: longo.max(1500) })).max(4),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("ficha"),
    /** Uma pequena introdução (quem é, o que faz). */
    intro: longo.max(1500),
    /** Links da ficha; os "em destaque" viram botões grandes (ex.: abrir o site, abrir a LP). */
    links: z
      .array(z.object({ rotulo: curto.max(60), url: enderecoWeb, destaque: z.boolean() }))
      .max(12),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("tabela"),
    colunas: z.array(curto.max(60)).min(1).max(8),
    /** Cada linha tem uma célula por coluna (a tela completa o que faltar). */
    linhas: z.array(z.array(z.string().max(300)).max(8)).max(40),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("calculadora"),
    /** Números digitados como a pessoa escreve ("R$ 8.000", "12%"); vazio = ainda não definido. */
    meta: z.string().max(24),
    ticket: z.string().max(24),
    conversao: z.string().max(24),
    cpl: z.string().max(24),
    margem: z.string().max(24),
    retencao: z.string().max(24),
  }),
  z.object({
    id,
    linha,
    tipo: z.literal("oferta"),
    nivel: z.enum(NIVEIS_DA_OFERTA),
    etapa: z.enum(ETAPAS_DA_OFERTA),
    /** O produto-carro-chefe que a agência quer empurrar primeiro. */
    carroChefe: z.boolean(),
    resumo: longo.max(800),
    paraQuem: longo.max(600),
    naoEParaQuem: longo.max(600),
    inclui: z.array(curto).max(14),
    naoInclui: z.array(curto).max(8),
    prazo: curto,
    /** Imagens do produto (até 4): a IA as envia junto com a resposta. Sem imagem, vai só texto. */
    imagens: z
      .array(z.string().regex(NOME_DE_IMAGEM, { message: "Imagem inválida." }))
      .max(4)
      .optional(),
    /** Gera e envia também um cartão-resumo da oferta (promessa, o que inclui, preço, garantia). */
    cartaoResumo: z.boolean().optional(),
    preco: z.object({
      tipo: z.enum(TIPOS_DE_PRECO),
      valor: z.string().trim().max(24),
      setup: z.string().trim().max(24),
      condicoes: longo.max(400),
    }),
    faq: z.array(z.object({ pergunta: curto, resposta: longo.max(600) })).max(10),
    /** O que a IA e o time NUNCA devem prometer sobre esta oferta. */
    nuncaPrometer: z.array(curto).max(8),
    // ── só na oferta completa ───────────────────────────────────────────────
    promessa: longo.max(500),
    entregaveis: z
      .array(z.object({ nome: curto, descricao: longo.max(400), valor: z.string().trim().max(24) }))
      .max(10),
    bonus: z
      .array(z.object({ nome: curto, descricao: longo.max(400), valor: z.string().trim().max(24) }))
      .max(6),
    custoDaInacao: longo.max(500),
    garantia: longo.max(900),
    escassez: longo.max(600),
    objecoes: z.array(z.object({ objecao: curto, resposta: longo.max(600) })).max(10),
  }),
  z.object({ id, linha, tipo: z.literal("separador") }),
  z.object({
    id,
    linha,
    tipo: z.literal("canvas"),
    /** Os blocos e formas do desenho (posição em pixels do espaço do canvas). */
    nos: z
      .array(
        z.object({
          id,
          x: z.number().finite().min(-100000).max(100000),
          y: z.number().finite().min(-100000).max(100000),
          forma: z.enum(FORMAS_DO_CANVAS),
          cor: z.enum(CORES_DO_CANVAS),
          texto: z.string().max(400),
          largura: z.number().finite().min(40).max(1200).optional(),
          altura: z.number().finite().min(30).max(1200).optional(),
        }),
      )
      .max(MAXIMO_DE_NOS_DO_CANVAS),
    /** As setas entre os blocos (do `de` para o `para`). */
    ligacoes: z
      .array(z.object({ id, de: id, para: id, rotulo: z.string().max(120).optional() }))
      .max(MAXIMO_DE_LIGACOES_DO_CANVAS),
    /** A altura do desenho dentro da página, em pixels. */
    altura: z.number().int().min(160).max(1200),
  }),
]);

export type Bloco = z.infer<typeof blocoSchema>;

export const blocosSchema = z.array(blocoSchema).max(MAXIMO_DE_BLOCOS);

/**
 * Lê uma lista de blocos vinda do banco SEM nunca quebrar a tela: o bloco inválido (um tipo
 * que mudou de forma, um dado antigo) é descartado, e os demais seguem.
 */
export function lerBlocos(bruto: unknown): Bloco[] {
  if (!Array.isArray(bruto)) return [];
  const saida: Bloco[] = [];
  for (const candidato of bruto.slice(0, MAXIMO_DE_BLOCOS)) {
    const lido = blocoSchema.safeParse(candidato);
    if (lido.success) saida.push(lido.data);
  }
  return saida;
}

/** Um bloco novo, em branco, do tipo pedido (o que o "+ Adicionar bloco" cria). */
export function blocoEmBranco(tipo: TipoDeBloco, novoId: string): Bloco {
  switch (tipo) {
    case "titulo":
      return { id: novoId, tipo, nivel: 1, texto: "" };
    case "texto":
      return { id: novoId, tipo, texto: "" };
    case "destaque":
      return { id: novoId, tipo, tom: "info", texto: "" };
    case "lista":
      return { id: novoId, tipo, estilo: "marcadores", itens: [""] };
    case "cards":
      return {
        id: novoId,
        tipo,
        itens: [
          { titulo: "", texto: "" },
          { titulo: "", texto: "" },
        ],
      };
    case "metricas":
      return { id: novoId, tipo, itens: [{ rotulo: "", valor: "", detalhe: "" }] };
    case "antes-depois":
      return {
        id: novoId,
        tipo,
        antes: { titulo: "", texto: "" },
        depois: { titulo: "", texto: "" },
      };
    case "paleta":
      return { id: novoId, tipo, cores: [{ nome: "", hex: "#366D6F" }] };
    case "links":
      return { id: novoId, tipo, itens: [{ rotulo: "", url: "" }] };
    case "citacao":
      return { id: novoId, tipo, texto: "", autor: "" };
    case "toggle":
      return { id: novoId, tipo, titulo: "", texto: "" };
    case "imagem":
      return {
        id: novoId,
        tipo,
        arquivo: "",
        legenda: "",
        largura: "grande",
        alinhamento: "centro",
      };
    case "imagem-texto":
      return { id: novoId, tipo, arquivo: "", titulo: "", texto: "", lado: "esquerda" };
    case "piramide":
      return {
        id: novoId,
        tipo,
        forma: "piramide",
        itens: [
          { titulo: "", texto: "" },
          { titulo: "", texto: "" },
          { titulo: "", texto: "" },
        ],
      };
    case "fluxo":
      return {
        id: novoId,
        tipo,
        itens: [
          { titulo: "", texto: "" },
          { titulo: "", texto: "" },
          { titulo: "", texto: "" },
        ],
      };
    case "ficha":
      return { id: novoId, tipo, intro: "", links: [] };
    case "tabela":
      return {
        id: novoId,
        tipo,
        colunas: ["Item", "Valor"],
        linhas: [
          ["", ""],
          ["", ""],
        ],
      };
    case "oferta":
      return {
        id: novoId,
        tipo,
        nivel: "simples",
        etapa: "principal",
        carroChefe: false,
        resumo: "",
        paraQuem: "",
        naoEParaQuem: "",
        inclui: [""],
        naoInclui: [],
        prazo: "",
        preco: { tipo: "unico", valor: "", setup: "", condicoes: "" },
        faq: [],
        nuncaPrometer: [],
        promessa: "",
        entregaveis: [],
        bonus: [],
        custoDaInacao: "",
        garantia: "",
        escassez: "",
        objecoes: [],
      };
    case "calculadora":
      return {
        id: novoId,
        tipo,
        meta: "",
        ticket: "",
        conversao: "",
        cpl: "",
        margem: "",
        retencao: "",
      };
    case "matriz":
      return {
        id: novoId,
        tipo,
        estilo: "swot",
        celulas: [
          { titulo: "Forças", texto: "" },
          { titulo: "Fraquezas", texto: "" },
          { titulo: "Oportunidades", texto: "" },
          { titulo: "Ameaças", texto: "" },
        ],
      };
    case "separador":
      return { id: novoId, tipo };
    case "canvas":
      return { id: novoId, tipo, nos: [], ligacoes: [], altura: 360 };
  }
}
