/**
 * O FORMATO ANTIGO das páginas (blocos do BlockNote, cada um com `id`, `type`, `props`, `content`, `children`) convertido para o
 * formato atual (nós do Tiptap). Roda ao LER uma página: a conversão só é gravada se a pessoa editar a página.
 * Nada some: os blocos visuais (destaque, fluxo, matriz, cartões) viram citação, títulos e parágrafos com o mesmo texto.
 */
import type { NoDoDocumento } from "@/lib/anotacoes/documento";

type No = NoDoDocumento;
type Marca = NonNullable<No["marks"]>[number];
interface BlocoLegado { id?: unknown; type?: unknown; props?: Record<string, unknown>; content?: unknown; children?: unknown }

export const ehBlocoLegado = (b: unknown): b is BlocoLegado =>
  typeof b === "object" && b !== null && typeof (b as BlocoLegado).id === "string" && typeof (b as BlocoLegado).type === "string";

const marcas = (estilos: unknown): Marca[] => {
  const e = (typeof estilos === "object" && estilos !== null ? estilos : {}) as Record<string, unknown>;
  const m: Marca[] = [];
  if (e.bold) m.push({ type: "bold" });
  if (e.italic) m.push({ type: "italic" });
  if (e.underline) m.push({ type: "underline" });
  if (e.strike) m.push({ type: "strike" });
  if (e.code) m.push({ type: "code" });
  return m;
};

/** O texto em linha (pedaços com estilo e links). A quebra de linha vira `hardBreak`. */
function emLinha(conteudo: unknown): No[] {
  const saida: No[] = [];
  const texto = (t: string, m: Marca[]) => {
    t.split("\n").forEach((parte, i) => {
      if (i > 0) saida.push({ type: "hardBreak" });
      if (parte) saida.push(m.length ? { type: "text", text: parte, marks: m } : { type: "text", text: parte });
    });
  };
  for (const item of Array.isArray(conteudo) ? conteudo : []) {
    if (typeof item === "string") { texto(item, []); continue; }
    if (typeof item !== "object" || item === null) continue;
    const i = item as { type?: unknown; text?: unknown; styles?: unknown; href?: unknown; content?: unknown };
    if (i.type === "text" && typeof i.text === "string") texto(i.text, marcas(i.styles));
    else if (i.type === "link" && Array.isArray(i.content)) {
      const href = typeof i.href === "string" && /^(https?:|mailto:|tel:)/i.test(i.href) ? i.href : "";
      for (const filho of i.content as { text?: unknown; styles?: unknown }[]) {
        if (typeof filho?.text === "string") texto(filho.text, href ? [...marcas(filho.styles), { type: "link", attrs: { href } }] : marcas(filho.styles));
      }
    }
  }
  return saida;
}

const paragrafo = (conteudo: unknown): No => {
  const c = emLinha(conteudo);
  return c.length ? { type: "paragraph", content: c } : { type: "paragraph" };
};
const textoSimples = (conteudo: unknown): string => emLinha(conteudo).map((n) => (n.type === "hardBreak" ? "\n" : n.text ?? "")).join("");
const comTexto = (tipo: string, t: string): No => (t ? { type: tipo, content: [{ type: "text", text: t }] } : { type: tipo });

function tabela(conteudo: unknown): No[] {
  const c = conteudo as { rows?: unknown; headerRows?: unknown } | null;
  const linhas = Array.isArray(c?.rows) ? (c!.rows as { cells?: unknown }[]) : [];
  const cabecalho = typeof c?.headerRows === "number" ? c.headerRows : 0;
  const nos = linhas.map((l, i): No => ({
    type: "tableRow",
    content: (Array.isArray(l?.cells) ? l.cells : []).map((cel: unknown): No => ({
      type: i < cabecalho ? "tableHeader" : "tableCell",
      content: [paragrafo(Array.isArray(cel) ? cel : (cel as { content?: unknown } | null)?.content)],
    })),
  })).filter((l) => (l.content?.length ?? 0) > 0);
  return nos.length ? [{ type: "table", content: nos }] : [];
}

/** Os itens de dados (JSON em texto) dos blocos visuais antigos, só com título e texto. */
function itensVisuais(dados: unknown): { titulo: string; texto: string }[] {
  try {
    const v: unknown = JSON.parse(typeof dados === "string" ? dados : "[]");
    if (!Array.isArray(v)) return [];
    return v.map((x) => ({ titulo: typeof x?.titulo === "string" ? x.titulo : "", texto: typeof x?.texto === "string" ? x.texto : "" }));
  } catch { return []; }
}

const LISTAS: Record<string, { lista: string; item: string }> = {
  bulletListItem: { lista: "bulletList", item: "listItem" },
  numberedListItem: { lista: "orderedList", item: "listItem" },
  checkListItem: { lista: "taskList", item: "taskItem" },
};

export function blocosParaDocumento(blocos: readonly unknown[]): No[] {
  const lista = blocos.filter(ehBlocoLegado);
  const saida: No[] = [];
  for (let i = 0; i < lista.length;) {
    const b = lista[i]!;
    const tipo = String(b.type);
    const filhos = Array.isArray(b.children) ? b.children : [];
    const modelo = LISTAS[tipo];
    if (modelo) {
      const itens: No[] = [];
      while (i < lista.length && lista[i]!.type === tipo) {
        const li = lista[i]!;
        const aninhados = blocosParaDocumento(Array.isArray(li.children) ? li.children : []);
        itens.push({ type: modelo.item, ...(tipo === "checkListItem" ? { attrs: { checked: li.props?.checked === true } } : {}), content: [paragrafo(li.content), ...aninhados] });
        i++;
      }
      saida.push({ type: modelo.lista, content: itens });
      continue;
    }
    i++;
    switch (tipo) {
      case "heading": saida.push({ ...paragrafo(b.content), type: "heading", attrs: { level: Math.min(3, Math.max(1, Number(b.props?.level) || 1)) } }); break;
      case "quote": case "destaque": saida.push({ type: "blockquote", content: [paragrafo(b.content)] }); break;
      case "codeBlock": saida.push(comTexto("codeBlock", textoSimples(b.content))); break;
      case "toggleListItem": {
        const dentro = blocosParaDocumento(filhos);
        saida.push({ type: "details", content: [{ ...paragrafo(b.content), type: "detailsSummary" }, { type: "detailsContent", content: dentro.length ? dentro : [{ type: "paragraph" }] }] });
        continue; // os filhos já estão dentro do toggle
      }
      case "table": saida.push(...tabela(b.content)); break;
      case "subpagina": if (typeof b.props?.pageId === "string" && b.props.pageId) saida.push({ type: "subpagina", attrs: { pageId: b.props.pageId } }); break;
      case "fluxo": case "cartoes": case "matriz":
        for (const it of itensVisuais(b.props?.dados)) {
          if (it.titulo) saida.push({ type: "heading", attrs: { level: 3 }, content: [{ type: "text", text: it.titulo }] });
          if (it.texto) saida.push(comTexto("paragraph", it.texto));
        }
        break;
      default: saida.push(paragrafo(b.content)); // parágrafo e qualquer bloco que não conhecemos
    }
    if (filhos.length) saida.push(...blocosParaDocumento(filhos)); // filho de bloco comum: vira linha logo abaixo
  }
  return saida;
}
