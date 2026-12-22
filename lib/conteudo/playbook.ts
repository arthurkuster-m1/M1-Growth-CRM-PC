/**
 * O PLAYBOOK EM CADASTROS (migration 0726): linhas editoriais, banco de ganchos, formatos e metas.
 * Campos fixos, em tabelas; a página de texto antiga só serve para trazer o que já estava escrito nela.
 * A grade da semana mora no calendário (`planejamento.ts`); aqui ela só é lida de um texto colado.
 */
import { z } from "zod";

import {
  CANAIS,
  FORMATOS,
  linkSeguro,
  OPCOES_DE_CANAL,
  OPCOES_DE_FORMATO,
  type CanalDaPeca,
  type FormatoDaPeca,
} from "@/lib/conteudo/pecas";
import type { Documento } from "@/lib/anotacoes/documento";
import { documentoEmTexto } from "@/lib/anotacoes/documento-em-texto";
import type { CorDaOpcao } from "@/lib/tarefas/opcoes-de-status";

export const OBJETIVOS = ["atrair", "aquecer", "vender"] as const;
export type ObjetivoDaLinha = (typeof OBJETIVOS)[number];
export const TIPOS_DE_GANCHO = [
  "pergunta",
  "erro",
  "numero",
  "historia",
  "contraste",
  "curiosidade",
  "prova",
  "passo_a_passo",
] as const;
export type TipoDeGancho = (typeof TIPOS_DE_GANCHO)[number];
export const SITUACOES_DO_GANCHO = ["para_testar", "venceu", "aposentado"] as const;
export type SituacaoDoGancho = (typeof SITUACOES_DO_GANCHO)[number];
export const INDICADORES = ["alcance", "salvamentos", "engajamento"] as const;
export type Indicador = (typeof INDICADORES)[number];

type Opcoes<T extends string> = readonly { id: T; rotulo: string; cor: CorDaOpcao }[];
export const OPCOES_DE_OBJETIVO: Opcoes<ObjetivoDaLinha> = [
  { id: "atrair", rotulo: "Atrair", cor: "blue" },
  { id: "aquecer", rotulo: "Aquecer", cor: "orange" },
  { id: "vender", rotulo: "Vender", cor: "green" },
];
export const OPCOES_DE_TIPO: Opcoes<TipoDeGancho> = [
  { id: "pergunta", rotulo: "Pergunta", cor: "blue" },
  { id: "erro", rotulo: "Erro comum", cor: "red" },
  { id: "numero", rotulo: "Número", cor: "purple" },
  { id: "historia", rotulo: "História", cor: "orange" },
  { id: "contraste", rotulo: "Contraste", cor: "pink" },
  { id: "curiosidade", rotulo: "Curiosidade", cor: "yellow" },
  { id: "prova", rotulo: "Prova", cor: "green" },
  { id: "passo_a_passo", rotulo: "Passo a passo", cor: "brown" },
];
export const OPCOES_DE_SITUACAO: Opcoes<SituacaoDoGancho> = [
  { id: "para_testar", rotulo: "Para testar", cor: "yellow" },
  { id: "venceu", rotulo: "Venceu", cor: "green" },
  { id: "aposentado", rotulo: "Aposentado", cor: "gray" },
];
export const ROTULO_DO_INDICADOR: Record<Indicador, string> = {
  alcance: "Alcance",
  salvamentos: "Salvamentos",
  engajamento: "Engajamento (%)",
};
const DIAS_DA_SEMANA = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
] as const;

// ── Validação ───────────────────────────────────────────────────────────────────────────────────

/** Texto que pode ficar vazio: vazio é `null`. */
const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => v || null);
const link = z.union([z.literal("").transform(() => null), linkSeguro]).nullable();
const position = z.number().finite();
const naoVazio = (o: object) => Object.keys(o).length > 0;

const camposDaLinha = {
  nome: z.string().trim().min(1).max(120),
  atributo: opcional(500),
  objetivo: z.enum(OBJETIVOS).nullable(),
  formatos: z.array(z.enum(FORMATOS)).max(FORMATOS.length),
  observacao: opcional(2000),
};
export const novaLinhaSchema = z
  .object(camposDaLinha)
  .partial()
  .extend({ nome: camposDaLinha.nome })
  .strict();
export const edicaoDaLinhaSchema = z
  .object({ ...camposDaLinha, position })
  .partial()
  .strict()
  .refine(naoVazio);

const camposDoGancho = {
  texto: z.string().trim().min(1).max(255),
  tipo: z.enum(TIPOS_DE_GANCHO).nullable(),
  situacao: z.enum(SITUACOES_DO_GANCHO),
  linha_id: z.string().uuid().nullable(),
  resultado: opcional(500),
  link,
  observacao: opcional(2000),
};
export const novoGanchoSchema = z
  .object(camposDoGancho)
  .partial()
  .extend({ texto: camposDoGancho.texto })
  .strict();
export const edicaoDoGanchoSchema = z
  .object({ ...camposDoGancho, position })
  .partial()
  .strict()
  .refine(naoVazio);

const canais = z.array(z.enum(CANAIS)).max(CANAIS.length);
const regraDoFormato = z.object({ quando: z.string().trim().max(500), canais }).strict();
const itemDaGrade = z
  .object({
    linha: z.string().max(120),
    /** 1 = segunda … 7 = domingo. */
    dia: z.number().int().min(1).max(7),
    formato: z.enum(FORMATOS).nullable(),
    canais,
  })
  .strict();
const meta = z.number().min(0).max(2_000_000_000).nullable();
const metaDoIndicador = z.object({ h24: meta, d7: meta }).strict();
const MAXIMO_NA_GRADE = 60;

const formatosSchema = z.partialRecord(z.enum(FORMATOS), regraDoFormato);
const metasSchema = z.partialRecord(z.enum(INDICADORES), metaDoIndicador);

export const edicaoDoPlaybookSchema = z
  .object({
    visivel: z.boolean(),
    formatos: formatosSchema,
    metas: metasSchema,
  })
  .partial()
  .strict()
  .refine(naoVazio);

export type RegraDoFormato = z.infer<typeof regraDoFormato>;
export type MetaDoIndicador = z.infer<typeof metaDoIndicador>;
export interface Playbook {
  visivel: boolean;
  formatos: Partial<Record<FormatoDaPeca, RegraDoFormato>>;
  metas: Partial<Record<Indicador, MetaDoIndicador>>;
}

export interface LinhaEditorial {
  id: string;
  nome: string;
  atributo: string | null;
  objetivo: ObjetivoDaLinha | null;
  formatos: FormatoDaPeca[];
  observacao: string | null;
  position: number;
}
export interface Gancho {
  id: string;
  texto: string;
  tipo: TipoDeGancho | null;
  situacao: SituacaoDoGancho;
  linha_id: string | null;
  resultado: string | null;
  link: string | null;
  observacao: string | null;
  position: number;
}
export const COLUNAS_DA_LINHA = "id, nome, atributo, objetivo, formatos, observacao, position";
export const COLUNAS_DO_GANCHO =
  "id, texto, tipo, situacao, linha_id, resultado, link, observacao, position";

export function lerPlaybook(l: Record<string, unknown> | null): Playbook {
  const formatos = formatosSchema.safeParse(l?.formatos);
  const metas = metasSchema.safeParse(l?.metas);
  return {
    visivel: l?.visivel === true,
    formatos: formatos.success ? formatos.data : {},
    metas: metas.success ? metas.data : {},
  };
}

// ── Trazer de um texto ou da página antiga ──────────────────────────────────────────────────────

/** O que se encontrou num texto. As linhas vão pelo NOME: os ids nascem ao gravar. */
export const importacaoSchema = z
  .object({
    linhas: z.array(novaLinhaSchema).max(100),
    ganchos: z
      .array(novoGanchoSchema.omit({ linha_id: true }).extend({ linha: z.string().max(120) }))
      .max(300),
    formatos: formatosSchema,
    grade: z.array(itemDaGrade).max(MAXIMO_NA_GRADE),
    metas: metasSchema,
  })
  .strict();
export type Importacao = z.input<typeof importacaoSchema>;

export interface TabelaLida {
  colunas: string[];
  linhas: string[][];
}

/** Sem acento, sem maiúscula: para comparar o que a pessoa (ou a IA) escreveu com as opções. */
export const limpo = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const semMarcas = (s: string) => s.replace(/\*\*|__|`/g, "").trim();

/** As tabelas escritas com barras (a | b | c), com ou sem as bordas do Markdown. */
export function tabelasDoTexto(texto: string): TabelaLida[] {
  const tabelas: TabelaLida[] = [];
  let atual: string[][] = [];
  const fechar = () => {
    const [colunas, ...linhas] = atual;
    if (colunas) tabelas.push({ colunas, linhas });
    atual = [];
  };
  for (const bruta of texto.split(/\r?\n/)) {
    const l = bruta.trim();
    if (!l.includes("|")) {
      fechar();
      continue;
    }
    if (/^[|\s:-]+$/.test(l) && l.includes("-")) continue;
    atual.push(l.replace(/^\|/, "").replace(/\|$/, "").split("|").map(semMarcas));
  }
  fechar();
  return tabelas;
}

/** As tabelas de uma página do editor: a primeira linha dá os nomes das colunas. */
export const tabelasDoDocumento = (documento: Documento): TabelaLida[] =>
  documento.flatMap((n) => {
    if (n.type !== "table") return n.content ? tabelasDoDocumento(n.content) : [];
    const [colunas = [], ...linhas] = (n.content ?? []).map((linha) =>
      (linha.content ?? []).map((celula) => documentoEmTexto(celula.content ?? []).texto.trim()),
    );
    return [{ colunas, linhas }];
  });

/** Quais opções o texto cita: "Reels não" → nada; "Vídeo curto, carrossel" → as duas. */
function citadas<T extends string>(opcoes: readonly { id: T; rotulo: string }[], texto: string) {
  const partes = limpo(texto)
    .split(/[,;/+]|\se\s/)
    .map((p) => p.trim());
  return opcoes.filter((o) => partes.includes(limpo(o.rotulo))).map((o) => o.id);
}
export const canaisDe = (texto: string): CanalDaPeca[] => citadas(OPCOES_DE_CANAL, texto);
export const formatosDe = (texto: string): FormatoDaPeca[] => citadas(OPCOES_DE_FORMATO, texto);

/** "1.200", "3,5%", "12 mil" → número; o que não é número fica de fora. */
export function numeroDoTexto(texto: string): number | null {
  const m = limpo(texto).match(/^(\d{1,3}(?:\.\d{3})+|\d+)(,\d+)?\s*(mil)?\s*%?$/);
  if (!m) return null;
  return Number(m[1]!.replace(/\./g, "") + (m[2] ?? "").replace(",", ".")) * (m[3] ? 1000 : 1);
}

const vazia = (): Importacao => ({ linhas: [], ganchos: [], formatos: {}, grade: [], metas: {} });
export const totalDaImportacao = (i: Importacao) =>
  i.linhas.length +
  i.ganchos.length +
  i.grade.length +
  Object.keys(i.formatos).length +
  Object.keys(i.metas).length;

/** Reconhece cada tabela pelos nomes das colunas. O que não couber num campo vira observação. */
export function importarDasTabelas(tabelas: readonly TabelaLida[]): Importacao {
  const saida = vazia();
  const temLinha = (nome: string) => saida.linhas.some((l) => limpo(l.nome) === limpo(nome));
  const temGancho = (texto: string) => saida.ganchos.some((g) => limpo(g.texto) === limpo(texto));
  for (const t of tabelas) {
    const coluna = (r: RegExp) => t.colunas.findIndex((c) => r.test(limpo(c)));
    const i = {
      gancho: coluna(/^ganchos?$/),
      dia: coluna(/^dias?( da semana)?$/),
      indicador: coluna(/^(indicador|metrica|numero)(es|s)?$/),
      linha: coluna(/^linhas?( editoria(l|is))?$/),
      formato: coluna(/^formatos?$/),
      quando: coluna(/quando/),
      redes: coluna(/^(redes?|canais|canal)$/),
      atributo: coluna(/atributo|prova/),
      objetivo: coluna(/objetivo/),
      tipo: coluna(/^tipo/),
      resultado: coluna(/resultado/),
      link: coluna(/link/),
      h24: coluna(/24/),
      d7: coluna(/\b7\b/),
      nota: coluna(/observac|nota/),
    };
    for (const celulas of t.linhas) {
      const v = (k: keyof typeof i) => (i[k] < 0 ? "" : (celulas[i[k]] ?? "").trim());
      if (i.gancho >= 0) {
        const texto = v("gancho").replace(/^["“]|["”]$/g, "");
        if (!texto || temGancho(texto)) continue;
        const url = linkSeguro.safeParse(v("link"));
        const sobras = [
          texto.length > 255 ? texto : "",
          v("link") && !url.success ? `Link: ${v("link")}` : "",
          v("nota"),
        ];
        const tipo = OPCOES_DE_TIPO.find((o) => limpo(o.rotulo) === limpo(v("tipo")));
        saida.ganchos.push({
          texto: texto.slice(0, 255),
          tipo: tipo?.id ?? null,
          situacao: v("resultado") || v("link") ? "venceu" : "para_testar",
          linha: v("linha").slice(0, 120),
          resultado: v("resultado").slice(0, 500),
          link: url.success ? url.data : null,
          observacao: sobras.filter(Boolean).join("\n").slice(0, 2000),
        });
      } else if (i.dia >= 0) {
        const dia = DIAS_DA_SEMANA.findIndex((d) => limpo(v("dia")).startsWith(limpo(d))) + 1;
        const item = {
          linha: v("linha").slice(0, 120),
          formato: formatosDe(v("formato"))[0] ?? null,
          canais: canaisDe(v("redes")),
        };
        if (dia > 0 && (item.linha || item.formato || item.canais.length > 0)) {
          saida.grade.push({ dia, ...item });
        }
      } else if (i.indicador >= 0) {
        const qual = INDICADORES.find((k) => limpo(v("indicador")).startsWith(k));
        const h24 = numeroDoTexto(v("h24"));
        const d7 = numeroDoTexto(v("d7"));
        if (qual && (h24 !== null || d7 !== null)) saida.metas[qual] = { h24, d7 };
      } else if (i.quando >= 0 && i.formato >= 0) {
        const f = formatosDe(v("formato"))[0];
        const regra = { quando: v("quando").slice(0, 500), canais: canaisDe(v("redes")) };
        if (f && (regra.quando || regra.canais.length > 0)) saida.formatos[f] = regra;
      } else if (i.linha >= 0) {
        const nome = v("linha").slice(0, 120);
        // "Linha 1", "Linha 2"… são os nomes de exemplo do modelo antigo.
        if (!nome || /^linha \d+$/i.test(nome) || temLinha(nome)) continue;
        const objetivo = OPCOES_DE_OBJETIVO.filter((o) =>
          limpo(v("objetivo")).includes(limpo(o.rotulo)),
        );
        const sobras = [
          v("objetivo") && objetivo.length !== 1 ? `Objetivo: ${v("objetivo")}` : "",
          v("formato") && formatosDe(v("formato")).length === 0 ? `Formatos: ${v("formato")}` : "",
          v("nota"),
        ];
        saida.linhas.push({
          nome,
          atributo: v("atributo").slice(0, 500),
          objetivo: objetivo.length === 1 ? objetivo[0]!.id : null,
          formatos: formatosDe(v("formato")),
          observacao: sobras.filter(Boolean).join("\n").slice(0, 2000),
        });
      }
    }
  }
  saida.linhas = saida.linhas.slice(0, 100);
  saida.ganchos = saida.ganchos.slice(0, 300);
  saida.grade = saida.grade.slice(0, MAXIMO_NA_GRADE);
  return saida;
}

/** O texto colado: as tabelas dele ou, sem nenhuma, um gancho por linha. */
export function importarDoTexto(texto: string): Importacao {
  const tabelas = tabelasDoTexto(texto);
  if (tabelas.length > 0) return importarDasTabelas(tabelas);
  const ganchos = texto
    .split(/\r?\n/)
    .map((l) =>
      semMarcas(l)
        .replace(/^([-*•]|\d+[.)])\s+/, "")
        .trim(),
    )
    .filter((l) => l && !l.startsWith("#"));
  return importarDasTabelas([{ colunas: ["Gancho"], linhas: ganchos.map((g) => [g]) }]);
}

const rotulos = (opcoes: readonly { rotulo: string }[]) => opcoes.map((o) => o.rotulo).join(", ");

/** O pedido para a IA montar o Playbook em tabelas que o "Colar de uma vez" reconhece. */
export function pedidoDoPlaybook(): string {
  return `Monte o playbook de conteúdo das redes sociais de [marca], que vende [o quê] para [público].
Se você tiver a minha marca e o meu playbook de conteúdo (no cofre), siga o que está lá.

Responda dentro de um bloco de código, com estas tabelas em Markdown, separadas por um título:

### Linhas editoriais
| Linha editorial | Atributo da marca que prova | Objetivo | Formatos | Observação |
|---|---|---|---|---|

### Ganchos
| Gancho | Tipo | Linha editorial | Observação |
|---|---|---|---|

### Formatos
| Formato | Quando usar | Redes |
|---|---|---|

### Grade da semana
| Dia da semana | Linha editorial | Formato | Redes |
|---|---|---|---|

Regras:
- Objetivo: um destes: ${rotulos(OPCOES_DE_OBJETIVO)}.
- Tipo do gancho: um destes: ${rotulos(OPCOES_DE_TIPO)}.
- Formatos: um destes, ou vários separados por vírgula: ${rotulos(OPCOES_DE_FORMATO)}.
- Redes: ${rotulos(OPCOES_DE_CANAL)}.
- Dia da semana: ${DIAS_DA_SEMANA.join(", ")}.
- Nos ganchos e na grade, escreva o nome da linha editorial igual ao da primeira tabela.
- Gancho: a frase completa, até 255 caracteres.
- Não use o caractere | dentro das células. Não invente resultados nem números.`;
}
