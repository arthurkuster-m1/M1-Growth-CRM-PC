import type { Documento, NoDoDocumento } from "@/lib/anotacoes/documento";
import { LIMITES } from "@/lib/anotacoes/blocosVisuais";
import { trechosDoTexto } from "@/lib/marketing/texto-rico";
import { partirEmLinks } from "@/lib/tarefas/links";

/**
 * Uma lista SIMPLES de blocos (um tipo, um texto e o que vai dentro) e a conversão dela para o
 * documento do editor. Chega aqui de dois lugares: a descrição das tarefas gravada pelo editor antigo
 * (`lib/tarefas/descricao.ts`) e o texto em markdown que alguém cola no editor.
 */
export type TipoSimples =
  | "texto"
  | "h1"
  | "h2"
  | "h3"
  | "todo"
  | "bullet"
  | "numero"
  | "toggle"
  | "quote"
  | "callout"
  | "prompt"
  | "codigo"
  | "divisor";

export interface BlocoSimples {
  tipo: TipoSimples;
  texto: string;
  marcado?: boolean;
  aberto?: boolean;
  filhos?: BlocoSimples[];
  /** O texto tem `**negrito**` e `*itálico*` para interpretar (veio de markdown). */
  rico?: boolean;
  linguagem?: string;
}

const LISTAS: Partial<Record<TipoSimples, { lista: string; item: string }>> = {
  todo: { lista: "taskList", item: "taskItem" },
  bullet: { lista: "bulletList", item: "listItem" },
  numero: { lista: "orderedList", item: "listItem" },
};

type Marcas = NonNullable<NoDoDocumento["marks"]>;

/** O texto como nós de linha: endereços viram links; a quebra de linha, `hardBreak`. */
function emLinha(texto: string, rico = false): NoDoDocumento[] {
  const saida: NoDoDocumento[] = [];
  const por = (t: string, marks: Marcas) =>
    t.split("\n").forEach((parte, i) => {
      if (i > 0) saida.push({ type: "hardBreak" });
      if (parte) saida.push({ type: "text", text: parte, ...(marks.length ? { marks } : {}) });
    });
  for (const pedaco of partirEmLinks(texto)) {
    if (pedaco.tipo === "link") {
      por(pedaco.valor, [{ type: "link", attrs: { href: pedaco.valor } }]);
    } else if (rico) {
      for (const t of trechosDoTexto(pedaco.valor)) {
        por(t.texto, [
          ...(t.negrito ? [{ type: "bold" }] : []),
          ...(t.italico ? [{ type: "italic" }] : []),
        ]);
      }
    } else por(pedaco.valor, []);
  }
  return saida;
}

function comLinha(type: string, b: BlocoSimples, attrs?: Record<string, unknown>): NoDoDocumento {
  const content = emLinha(b.texto, b.rico);
  return { type, ...(attrs ? { attrs } : {}), ...(content.length ? { content } : {}) };
}

function nosDoBloco(b: BlocoSimples): Documento {
  const dentro = documentoDosBlocosSimples(b.filhos ?? []);
  switch (b.tipo) {
    case "h1":
    case "h2":
    case "h3":
      return [comLinha("heading", b, { level: Number(b.tipo[1]) }), ...dentro];
    case "toggle":
      return [
        {
          type: "details",
          attrs: { open: b.aberto === true },
          content: [
            comLinha("detailsSummary", b),
            { type: "detailsContent", content: dentro.length ? dentro : [{ type: "paragraph" }] },
          ],
        },
      ];
    case "quote":
      return [{ type: "blockquote", content: [comLinha("paragraph", b), ...dentro] }];
    case "callout":
      return [
        {
          type: "callout",
          attrs: { icone: "💡" },
          content: [comLinha("paragraph", b), ...dentro],
        },
      ];
    case "divisor":
      return [{ type: "horizontalRule" }];
    case "prompt":
      if (b.texto.length <= LIMITES.prompt) {
        const dados = { titulo: "", quando: "", texto: b.texto };
        return [{ type: "prompt", attrs: { dados } }, ...dentro];
      }
      return [codigo(b), ...dentro]; // maior do que o bloco de prompt aceita: nada se corta
    case "codigo":
      return [codigo(b), ...dentro];
    default:
      return [comLinha("paragraph", b), ...dentro];
  }
}

const codigo = (b: BlocoSimples): NoDoDocumento => ({
  type: "codeBlock",
  ...(b.linguagem ? { attrs: { language: b.linguagem } } : {}),
  ...(b.texto ? { content: [{ type: "text", text: b.texto }] } : {}),
});

/** Itens de lista seguidos, do mesmo tipo, formam uma lista só. */
export function documentoDosBlocosSimples(blocos: readonly BlocoSimples[]): Documento {
  const saida: Documento = [];
  for (let i = 0; i < blocos.length;) {
    const { tipo } = blocos[i]!;
    const modelo = LISTAS[tipo];
    if (!modelo) {
      saida.push(...nosDoBloco(blocos[i++]!));
      continue;
    }
    const itens: Documento = [];
    for (; i < blocos.length && blocos[i]!.tipo === tipo; i++) {
      const b = blocos[i]!;
      itens.push({
        type: modelo.item,
        ...(tipo === "todo" ? { attrs: { checked: b.marcado === true } } : {}),
        content: [comLinha("paragraph", b), ...documentoDosBlocosSimples(b.filhos ?? [])],
      });
    }
    saida.push({ type: modelo.lista, content: itens });
  }
  return saida;
}

const LINHAS: { regra: RegExp; tipo: TipoSimples }[] = [
  { regra: /^#{3,6}\s+(.*)$/, tipo: "h3" },
  { regra: /^##\s+(.*)$/, tipo: "h2" },
  { regra: /^#\s+(.*)$/, tipo: "h1" },
  { regra: /^(?:[-*]\s+)?\[([ xX]?)\]\s+(.*)$/, tipo: "todo" },
  { regra: /^(?:-{3,}|\*{3,}|_{3,})$/, tipo: "divisor" },
  { regra: /^[-*•]\s+(.*)$/, tipo: "bullet" },
  { regra: /^\d+[.)]\s+(.*)$/, tipo: "numero" },
  { regra: /^>\s?(.*)$/, tipo: "quote" },
];
const CERCA = /^\s*```\s*([\w+-]*)\s*$/;

function blocoDaLinha(linha: string): BlocoSimples {
  const limpa = linha.trim();
  for (const { regra, tipo } of LINHAS) {
    const m = limpa.match(regra);
    if (!m) continue;
    return {
      tipo,
      texto: m.length > 1 ? (m[m.length - 1] ?? "") : "",
      rico: true,
      ...(tipo === "todo" && /x/i.test(m[1] ?? "") ? { marcado: true } : {}),
    };
  }
  return { tipo: "texto", texto: limpa, rico: true };
}

/** Várias linhas, e ao menos uma delas é título, lista, tarefa, citação ou cerca de código. */
export function pareceMarkdown(texto: string): boolean {
  const linhas = texto.split(/\r\n?|\n/).filter((l) => l.trim() !== "");
  return linhas.length > 1 && linhas.some((l) => CERCA.test(l) || blocoDaLinha(l).tipo !== "texto");
}

/**
 * Texto em markdown (de um chat, de um documento) → documento: `#` vira título; `-`, `1.` e `[ ]`,
 * listas (o recuo põe um item dentro do outro); `>`, citação; e o que está entre cercas ```, um
 * bloco de código com as linhas intactas.
 */
export function documentoDoMarkdown(texto: string): Documento {
  const linhas = texto.replace(/\r\n?/g, "\n").split("\n");
  const saida: BlocoSimples[] = [];
  let abertos: { recuo: number; bloco: BlocoSimples }[] = [];
  for (let i = 0; i < linhas.length; i++) {
    const linha = linhas[i]!;
    const cerca = linha.match(CERCA);
    if (cerca) {
      const dentro: string[] = [];
      while (++i < linhas.length && !/^\s*```\s*$/.test(linhas[i]!)) dentro.push(linhas[i]!);
      saida.push({ tipo: "codigo", texto: dentro.join("\n"), linguagem: cerca[1] || undefined });
      abertos = [];
      continue;
    }
    if (linha.trim() === "") continue;
    const bloco = blocoDaLinha(linha);
    if (!LISTAS[bloco.tipo]) {
      saida.push(bloco);
      abertos = [];
      continue;
    }
    const recuo = linha.replace(/\t/g, "    ").search(/\S/);
    abertos = abertos.filter((a) => a.recuo < recuo);
    const mae = abertos.at(-1)?.bloco;
    if (mae) (mae.filhos ??= []).push(bloco);
    else saida.push(bloco);
    abertos.push({ recuo, bloco });
  }
  return documentoDosBlocosSimples(saida);
}
