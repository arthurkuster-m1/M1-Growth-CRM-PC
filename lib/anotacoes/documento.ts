/**
 * O DOCUMENTO de uma página de anotação: a lista de nós do editor (Tiptap, o `content` do documento), guardada como veio.
 * É o formato do app Família Kuster, mais os blocos que só o CRM tem (`blocosDoCrm.ts`).
 * Páginas gravadas nos formatos antigos (blocos do BlockNote, com `type`; blocos da Estratégia, com `tipo`) são convertidas
 * ao ler (`legado.ts` e `converter-blocos.ts`).
 * Ao ler, o que o editor não conhece é aberto (some a caixa, fica o texto) em vez de quebrar a tela; o banco limita o tamanho.
 */
import { z } from "zod";

import { lerBlocoDoCrm, NO_DO_CRM } from "@/lib/anotacoes/blocosDoCrm";
import {
  ehCorDeBloco,
  ehTipoVisual,
  sanearVisual,
  TIPOS_VISUAIS,
} from "@/lib/anotacoes/blocosVisuais";
import { nosDosBlocos } from "@/lib/anotacoes/converter-blocos";
import { blocosParaDocumento, ehBlocoLegado } from "@/lib/anotacoes/legado";
import { blocoSchema, type Bloco } from "@/lib/marketing/blocos";

export const MAXIMO_DE_BLOCOS_NA_RAIZ = 3000;

export interface NoDoDocumento {
  type: string;
  attrs?: Record<string, unknown>;
  content?: NoDoDocumento[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}
export type Documento = NoDoDocumento[];

/** Os tipos de nó que o editor tem. */
const TIPOS = new Set([
  "text", "hardBreak", "paragraph", "heading", "bulletList", "orderedList", "listItem", "taskList", "taskItem", "blockquote", "codeBlock", "horizontalRule",
  "details", "detailsSummary", "detailsContent", "table", "tableRow", "tableHeader", "tableCell", "subpagina", "galeria", "callout", "indice", "mencao", "colunas", "coluna", "imagem", "arquivo", "cartaoLink", NO_DO_CRM,
  ...TIPOS_VISUAIS,   // fluxo, matriz, pirâmide, números, cartões, links, contas e prompt (dados limpos por `sanearVisual`)
]);
const MARCAS = new Set(["bold", "italic", "underline", "strike", "code", "link", "botao", "corDoTexto"]);

const ehNo = (n: unknown): n is NoDoDocumento => typeof n === "object" && n !== null && typeof (n as NoDoDocumento).type === "string" && (n as NoDoDocumento).type.length > 0 && (n as NoDoDocumento).type.length <= 40;

/** Deixa só o que o editor entende: tipo desconhecido é aberto (fica o conteúdo), marca desconhecida some, título só de 1 a 3. */
export function sanear(nos: readonly unknown[], profundidade = 0): Documento {
  if (profundidade > 40) return [];
  return nos.filter(ehNo).flatMap((n): NoDoDocumento[] => {
    const filhos = Array.isArray(n.content) ? sanear(n.content, profundidade + 1) : undefined;
    if (!TIPOS.has(n.type)) return filhos ?? [];
    if (n.type === "text") {
      if (typeof n.text !== "string" || n.text === "") return [];
      const marks = (n.marks ?? []).filter((m) => typeof m?.type === "string" && MARCAS.has(m.type) && ((m.type !== "link" && m.type !== "botao") || /^(https?:|mailto:|tel:)/i.test(String(m.attrs?.href ?? ""))));
      return [marks.length ? { type: "text", text: n.text, marks } : { type: "text", text: n.text }];
    }
    if (n.type === NO_DO_CRM) {   // bloco do CRM: o dado é validado inteiro; o que não se entende sai
      const dados = lerBlocoDoCrm(n.attrs?.dados);
      return dados ? [{ type: n.type, attrs: { ...n.attrs, dados } }] : [];
    }
    const saida: NoDoDocumento = { type: n.type };
    if (ehTipoVisual(n.type) && !(n.attrs && typeof n.attrs === "object")) saida.attrs = { dados: sanearVisual(n.type, null) };
    if (n.attrs && typeof n.attrs === "object") {
      saida.attrs = { ...n.attrs };
      if (n.type === "imagem" && saida.attrs.url !== undefined && !(typeof saida.attrs.url === "string" && /^(https?:\/\/\S+)?$/i.test(saida.attrs.url))) saida.attrs.url = "";   // só endereço http(s) vira imagem de fora
      if (n.type === "cartaoLink") {   // só endereço http(s); textos curtos
        const a = saida.attrs, http = (v: unknown) => (typeof v === "string" && /^https?:\/\/\S+$/i.test(v) && v.length <= 2000 ? v : "");
        saida.attrs = { ...a, url: http(a.url), miniatura: http(a.miniatura), titulo: typeof a.titulo === "string" ? a.titulo.slice(0, 300) : "", autor: typeof a.autor === "string" ? a.autor.slice(0, 120) : "" };
      }
      if (ehTipoVisual(n.type)) saida.attrs.dados = sanearVisual(n.type, saida.attrs.dados);   // formato conhecido e tamanhos dentro do limite; lixo vira o bloco em branco
      if (n.type === "details") {   // ícone e cor da borda do tópico: só valores válidos
        const ic = saida.attrs.icone;
        if (ic !== undefined && ic !== null && !(typeof ic === "string" && ic.trim() !== "" && ic.length <= 8 && !/["'\\<>]/.test(ic))) delete saida.attrs.icone;
        if (saida.attrs.borda !== undefined && saida.attrs.borda !== null && !ehCorDeBloco(saida.attrs.borda)) delete saida.attrs.borda;
      }
      if (n.type === "heading") saida.attrs.level = Math.min(3, Math.max(1, Number(n.attrs.level) || 1));
    }
    if (filhos) saida.content = filhos;
    return [saida];
  });
}

/** O que veio do banco, pronto para o editor. */
export function lerDocumento(valor: unknown): Documento {
  if (!Array.isArray(valor)) return [];
  const bruto: unknown[] = valor.slice(0, MAXIMO_DE_BLOCOS_NA_RAIZ);
  if (bruto.some(ehBlocoDaEstrategia)) return sanear(daEstrategia(bruto));
  return sanear(bruto.some(ehBlocoLegado) ? blocosParaDocumento(bruto) : bruto);
}

/** O bloco do formato da Estratégia: tem `tipo` no lugar de `type`. */
const ehBlocoDaEstrategia = (b: unknown): boolean =>
  typeof b === "object" && b !== null && typeof (b as { tipo?: unknown }).tipo === "string";

/** Uma página com blocos da Estratégia (as mais velhas podem ter, no meio, blocos do BlockNote). */
function daEstrategia(bruto: readonly unknown[]): unknown[] {
  const saida: unknown[] = [];
  let seguidos: Bloco[] = [];
  const despejar = () => {
    saida.push(...nosDosBlocos(seguidos));
    seguidos = [];
  };
  for (const b of bruto) {
    if (ehBlocoDaEstrategia(b)) {
      const r = blocoSchema.safeParse(b);
      if (r.success) seguidos.push(r.data);
      continue;
    }
    despejar();
    saida.push(...(ehBlocoLegado(b) ? blocosParaDocumento([b]) : [b]));
  }
  despejar();
  return saida;
}

/** O que a rota aceita gravar: uma lista de nós, já limpa (o que o editor não conhece é aberto). */
export const documentoSchema = z
  .array(z.unknown())
  .max(MAXIMO_DE_BLOCOS_NA_RAIZ)
  .transform((nos): Documento => sanear(nos));

/** O mesmo, aceitando também os formatos antigos (o de blocos da Estratégia chega de quem importa ou copia texto). */
export const documentoOuBlocosSchema = z
  .array(z.unknown())
  .max(MAXIMO_DE_BLOCOS_NA_RAIZ)
  .transform((nos): Documento => lerDocumento(nos));

/** Os ids das subpáginas citadas no documento, na ordem em que aparecem (em qualquer nível). */
export function cartoesDoDocumento(documento: readonly unknown[]): string[] {
  const ids: string[] = [];
  const anda = (nos: readonly unknown[]) => {
    for (const n of nos) {
      if (typeof n !== "object" || n === null) continue;
      const no = n as NoDoDocumento;
      if (no.type === "subpagina" && typeof no.attrs?.pageId === "string") ids.push(no.attrs.pageId);
      if (Array.isArray(no.content)) anda(no.content);
    }
  };
  anda(documento);
  return ids;
}

/**
 * Ajusta as subpáginas do documento ao que existe na árvore: tira cartão de página que não é mais filha daqui
 * (movida, apagada) e cartão repetido, e acrescenta no fim um cartão para cada filha que ainda não tem.
 * `filhas` já vem na ordem da árvore.
 */
export function ajustarCartoes(documento: Documento, filhas: readonly string[]): Documento {
  const validas = new Set(filhas);
  const vistos = new Set<string>();
  const limpa = (nos: readonly NoDoDocumento[]): NoDoDocumento[] =>
    nos.flatMap((n) => {
      if (n.type === "subpagina") {
        const pageId = n.attrs?.pageId;
        if (typeof pageId !== "string" || !validas.has(pageId) || vistos.has(pageId)) return [];
        vistos.add(pageId);
        return [n];
      }
      if (!Array.isArray(n.content)) return [n];
      const dentro = limpa(n.content);
      // Um bloco que só tinha o cartão não pode ficar vazio (o editor exige ao menos uma linha dentro). A galeria pode: fica sem cards.
      return [{ ...n, content: dentro.length === 0 && n.content.length > 0 && n.type !== "galeria" ? [{ type: "paragraph" }] : dentro }];
    });
  const base = limpa(documento);
  const novos = filhas.filter((id) => !vistos.has(id)).map((pageId): NoDoDocumento => ({ type: "subpagina", attrs: { pageId } }));
  return [...base, ...novos];
}

/** O destaque que é recado da agência (nas peças de conteúdo): o cliente nunca o recebe. */
export const ehAnotacaoInterna = (n: NoDoDocumento): boolean =>
  n.type === "callout" && Boolean(n.attrs?.interna);

/** O documento sem as anotações internas, em qualquer nível. É o que sai do servidor para o cliente. */
export function semAnotacoes(documento: Documento): Documento {
  return documento.flatMap((n): NoDoDocumento[] => {
    if (ehAnotacaoInterna(n)) return [];
    if (!Array.isArray(n.content)) return [n];
    const dentro = semAnotacoes(n.content);
    // Uma coluna que só tinha a anotação não pode ficar vazia: o editor exige ao menos uma linha.
    return [{ ...n, content: dentro.length === 0 && n.content.length > 0 ? [{ type: "paragraph" }] : dentro }];
  });
}

/** Só linhas vazias (o editor sempre deixa uma): é o mesmo que não ter nada escrito. */
export const emBranco = (documento: readonly NoDoDocumento[]): boolean => semLinhasVaziasNoFim(documento).length === 0;

/** O documento sem as linhas vazias do fim: o editor sempre deixa uma ao abrir, e ela não é "mudança" (serve para comparar). */
export function semLinhasVaziasNoFim(documento: readonly NoDoDocumento[]): NoDoDocumento[] {
  let fim = documento.length;
  while (fim > 0 && documento[fim - 1]!.type === "paragraph" && !(documento[fim - 1]!.content?.length)) fim--;
  return documento.slice(0, fim);
}
/** O banco devolve os campos de cada nó em outra ordem: aqui eles saem sempre na mesma. */
const emOrdem = (_: string, v: unknown): unknown => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v);
/** Os dois documentos dizem a mesma coisa? (ignora as linhas vazias do fim e a ordem dos campos) */
export const mesmoDocumento = (a: readonly NoDoDocumento[], b: readonly NoDoDocumento[]): boolean => JSON.stringify(semLinhasVaziasNoFim(a), emOrdem) === JSON.stringify(semLinhasVaziasNoFim(b), emOrdem);
