import { ehBlocoDoCrm, NO_DO_CRM } from "@/lib/anotacoes/blocosDoCrm";
import type { NoDoDocumento } from "@/lib/anotacoes/documento";
import type { Bloco } from "@/lib/marketing/blocos";
import { trechosDoTexto } from "@/lib/marketing/texto-rico";

/**
 * Os blocos da ESTRATÉGIA (`lib/marketing/blocos.ts`, com `tipo`) convertidos para os nós do editor
 * de anotações (Tiptap, com `type`). Páginas de anotação gravadas antes da troca do motor estão
 * neste formato: a conversão roda ao LER, e só é gravada quando a pessoa edita a página.
 */
type No = NoDoDocumento;

/** O texto com `**negrito**` e `*itálico*` como nós de linha; quebra de linha vira `hardBreak`. */
function emLinha(texto: string): No[] {
  const saida: No[] = [];
  for (const trecho of trechosDoTexto(texto)) {
    const marks = [
      ...(trecho.negrito ? [{ type: "bold" }] : []),
      ...(trecho.italico ? [{ type: "italic" }] : []),
    ];
    trecho.texto.split("\n").forEach((parte, i) => {
      if (i > 0) saida.push({ type: "hardBreak" });
      if (parte) {
        saida.push(
          marks.length ? { type: "text", text: parte, marks } : { type: "text", text: parte },
        );
      }
    });
  }
  return saida;
}

const comLinha = (type: string, texto: string, attrs?: Record<string, unknown>): No => {
  const content = emLinha(texto);
  return { type, ...(attrs ? { attrs } : {}), ...(content.length ? { content } : {}) };
};

/** Um parágrafo por bloco de texto (a linha em branco separa). Texto vazio dá uma linha vazia. */
function paragrafos(texto: string): No[] {
  const partes = texto.split(/\n{2,}/).filter((p) => p.trim() !== "");
  return partes.length ? partes.map((p) => comLinha("paragraph", p)) : [{ type: "paragraph" }];
}

const visual = (type: string, dados: Record<string, unknown>): No => ({ type, attrs: { dados } });

const LISTAS = {
  marcadores: { lista: "bulletList", item: "listItem" },
  numerada: { lista: "orderedList", item: "listItem" },
  check: { lista: "taskList", item: "taskItem" },
} as const;

const LARGURA_DA_IMAGEM = { pequena: 35, media: 60, grande: 85, total: 100 } as const;
const LADO_DA_IMAGEM = { esquerda: "esq", centro: "centro", direita: "dir" } as const;
const ICONE_DO_TOM = { info: "💡", sucesso: "✅", atencao: "⚠️", anotacao: "📝" } as const;

export function nosDoBloco(b: Bloco): No[] {
  if (ehBlocoDoCrm(b)) {
    // A linha (colunas) é da Estratégia: aqui quem põe lado a lado é o nó `colunas`.
    const { linha: _linha, ...dados } = b;
    return [{ type: NO_DO_CRM, attrs: { dados } }];
  }
  switch (b.tipo) {
    case "titulo":
      return [comLinha("heading", b.texto, { level: b.nivel })];
    case "texto":
      return paragrafos(b.texto);
    case "destaque":
      return [
        {
          type: "callout",
          attrs: { icone: ICONE_DO_TOM[b.tom], ...(b.tom === "anotacao" ? { interna: true } : {}) },
          content: paragrafos(b.texto),
        },
      ];
    case "lista": {
      const { lista, item } = LISTAS[b.estilo];
      const itens = b.itens.length ? b.itens : [""];
      return [
        {
          type: lista,
          content: itens.map((t) => ({
            type: item,
            ...(b.estilo === "check" ? { attrs: { checked: false } } : {}),
            content: [comLinha("paragraph", t)],
          })),
        },
      ];
    }
    case "cards":
      return [visual("cartoes", { itens: b.itens })];
    case "metricas":
      return [visual("numeros", { itens: b.itens })];
    case "links":
      return [visual("links", { itens: b.itens })];
    case "fluxo":
      return [visual("fluxo", { itens: b.itens })];
    case "piramide":
      return [visual("piramide", { forma: b.forma, itens: b.itens })];
    case "matriz":
      return [visual("matriz", { estilo: b.estilo, linhas: 2, colunas: 2, celulas: b.celulas })];
    case "citacao":
      return [
        {
          type: "blockquote",
          content: [
            ...paragrafos(b.texto),
            ...(b.autor ? [comLinha("paragraph", `— ${b.autor}`)] : []),
          ],
        },
      ];
    case "toggle":
      return [
        {
          type: "details",
          attrs: { open: false },
          content: [
            comLinha("detailsSummary", b.titulo),
            { type: "detailsContent", content: paragrafos(b.texto) },
          ],
        },
      ];
    case "imagem":
      return b.arquivo
        ? [
            {
              type: "imagem",
              attrs: {
                path: b.arquivo,
                nome: b.legenda || "imagem",
                legenda: b.legenda,
                alinhar: LADO_DA_IMAGEM[b.alinhamento],
                largura: LARGURA_DA_IMAGEM[b.largura],
              },
            },
          ]
        : [];
    case "tabela": {
      const linha = (celulas: readonly string[], tipo: string): No => ({
        type: "tableRow",
        content: b.colunas.map((_, i) => ({
          type: tipo,
          content: [comLinha("paragraph", celulas[i] ?? "")],
        })),
      });
      return [
        {
          type: "table",
          content: [linha(b.colunas, "tableHeader"), ...b.linhas.map((l) => linha(l, "tableCell"))],
        },
      ];
    }
    case "separador":
      return [{ type: "horizontalRule" }];
    case "canvas": {
      // O desenho livre não existe neste editor: o que estava escrito nele vira uma lista.
      const textos = b.nos.map((n) => n.texto.trim()).filter(Boolean);
      return textos.length
        ? [
            {
              type: "bulletList",
              content: textos.map((t) => ({
                type: "listItem",
                content: [comLinha("paragraph", t)],
              })),
            },
          ]
        : [];
    }
    default:
      return [];
  }
}

/** A lista inteira; blocos seguidos com a mesma `linha` viram colunas (até 5, o limite do editor). */
export function nosDosBlocos(blocos: readonly Bloco[]): No[] {
  const saida: No[] = [];
  for (let i = 0; i < blocos.length;) {
    const linha = blocos[i]!.linha;
    let fim = i + 1;
    if (linha) while (fim < blocos.length && blocos[fim]!.linha === linha && fim - i < 5) fim++;
    const grupo = blocos.slice(i, fim).map(nosDoBloco);
    if (grupo.length > 1) {
      saida.push({
        type: "colunas",
        content: grupo.map((nos) => ({
          type: "coluna",
          content: nos.length ? nos : [{ type: "paragraph" }],
        })),
      });
    } else saida.push(...(grupo[0] ?? []));
    i = fim;
  }
  return saida;
}
