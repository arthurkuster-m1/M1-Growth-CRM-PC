import { NO_DO_CRM } from "@/lib/anotacoes/blocosDoCrm";
import { ehTipoVisual, sanearVisual } from "@/lib/anotacoes/blocosVisuais";
import { ehAnotacaoInterna, type NoDoDocumento } from "@/lib/anotacoes/documento";
import { NOME_DE_IMAGEM, type Bloco } from "@/lib/marketing/blocos";
import { textoDaPagina } from "@/lib/marketing/texto-estruturado";

/**
 * O documento do editor como TEXTO, no formato de `lib/marketing/texto-estruturado.ts`: serve para
 * copiar a página, editar fora e colar de novo, e para o arquivo que vai para a IA.
 */
interface Opcoes {
  /** O arquivo da IA: a anotação leva este rótulo, e imagem ou anexo vira um aviso no lugar dele. */
  rotuloDaAnotacao?: string;
}

const TOM_DO_ICONE: Record<string, string> = { "✅": "sucesso", "⚠️": "atencao" };

/** Negrito e itálico com asteriscos; o link mostra o endereço ao lado. */
function emLinha(nos: readonly NoDoDocumento[] = []): string {
  return nos
    .map((n) => {
      if (n.type === "hardBreak") return "\n";
      if (n.type !== "text") return emLinha(n.content);
      const texto = n.text ?? "";
      const tem = (tipo: string) => n.marks?.find((m) => m.type === tipo);
      const sinal = `${tem("bold") ? "**" : ""}${tem("italic") ? "*" : ""}`;
      const href = (tem("link") ?? tem("botao"))?.attrs?.href;
      // O espaço da ponta fica fora dos asteriscos, senão eles não valem.
      const [, antes = "", meio = "", depois = ""] = /^(\s*)([\s\S]*?)(\s*)$/.exec(texto) ?? [];
      const marcado = meio && sinal ? `${sinal}${meio}${[...sinal].reverse().join("")}` : meio;
      return `${antes}${marcado}${typeof href === "string" && href !== meio ? ` (${href})` : ""}${depois}`;
    })
    .join("");
}

const citado = (texto: string, rotulo: string) =>
  texto
    .split("\n")
    .map((l, i) => `> ${i === 0 ? rotulo : ""}${l}`.trimEnd())
    .join("\n");

export function documentoEmTexto(
  documento: readonly NoDoDocumento[],
  { rotuloDaAnotacao }: Opcoes = {},
): { texto: string; ignorados: number } {
  let ignorados = 0;
  const bloco = (dados: Record<string, unknown>): string => {
    const r = textoDaPagina([{ id: "x", ...dados } as unknown as Bloco]);
    ignorados += r.ignorados;
    return r.texto.trim();
  };
  const juntar = (nos: readonly NoDoDocumento[] = [], entre = "\n\n"): string =>
    nos.map(emTexto).filter(Boolean).join(entre);
  /** Um arquivo não cabe em texto: para a IA fica o aviso de onde ele entra. */
  const deFora = (aviso: string): string => {
    if (rotuloDaAnotacao)
      return citado(`${aviso} (envie o arquivo junto).`, `${rotuloDaAnotacao} `);
    ignorados++;
    return "";
  };
  const itens = (lista: NoDoDocumento, recuo: string): string =>
    (lista.content ?? [])
      .map((item, i) => {
        const marca =
          lista.type === "orderedList"
            ? `${i + 1}. `
            : lista.type === "taskList"
              ? `[${item.attrs?.checked ? "x" : " "}] `
              : "- ";
        const [linha, ...resto] = item.content ?? [];
        const texto = emLinha(linha?.content).replace(/\n+/g, " ").trim();
        const dentro = resto.map((n) =>
          /List$/.test(n.type)
            ? itens(n, `${recuo}  `)
            : emTexto(n)
                .split("\n")
                .map((l) => `${recuo}  ${l}`)
                .join("\n"),
        );
        return [`${recuo}${marca}${texto}`, ...dentro].filter((l) => l.trim()).join("\n");
      })
      .join("\n");

  function visual(n: NoDoDocumento): string {
    if (!ehTipoVisual(n.type)) return "";
    const dados = n.attrs?.dados;
    switch (n.type) {
      case "fluxo":
        return bloco({ tipo: "fluxo", ...sanearVisual("fluxo", dados) });
      case "cartoes":
        return bloco({ tipo: "cards", ...sanearVisual("cartoes", dados) });
      case "numeros":
        return bloco({ tipo: "metricas", ...sanearVisual("numeros", dados) });
      case "links":
        return bloco({ tipo: "links", ...sanearVisual("links", dados) });
      case "piramide":
        return bloco({ tipo: "piramide", ...sanearVisual("piramide", dados) });
      case "matriz": {
        const m = sanearVisual("matriz", dados);
        // O formato em texto só conhece a de 2 por 2; as maiores saem como cartões.
        return m.linhas === 2 && m.colunas === 2
          ? bloco({ tipo: "matriz", ...m })
          : bloco({ tipo: "cards", itens: m.celulas });
      }
      case "contas": {
        const usadas = sanearVisual("contas", dados).celulas.filter((l) => l.some((c) => c.trim()));
        const [colunas, ...linhas] = usadas;
        return colunas ? bloco({ tipo: "tabela", colunas, linhas }) : "";
      }
      case "prompt": {
        const p = sanearVisual("prompt", dados);
        return [p.titulo, p.quando, p.texto]
          .filter((t) => t.trim())
          .map((texto) => bloco({ tipo: "texto", texto }))
          .join("\n\n");
      }
    }
  }

  function emTexto(n: NoDoDocumento): string {
    const a = n.attrs ?? {};
    switch (n.type) {
      case "paragraph": {
        const texto = emLinha(n.content);
        return texto.trim() ? bloco({ tipo: "texto", texto }) : "";
      }
      case "heading": {
        const texto = emLinha(n.content).replace(/\n+/g, " ").trim();
        return texto ? bloco({ tipo: "titulo", nivel: a.level ?? 1, texto }) : "";
      }
      case "bulletList":
      case "orderedList":
      case "taskList":
        return itens(n, "");
      case "callout": {
        const texto = juntar(n.content, "\n");
        if (!texto) return "";
        if (ehAnotacaoInterna(n)) return citado(texto, `${rotuloDaAnotacao ?? "anotacao:"} `);
        return citado(
          texto,
          rotuloDaAnotacao ? "" : `${TOM_DO_ICONE[String(a.icone)] ?? "info"}: `,
        );
      }
      case "blockquote":
        return bloco({ tipo: "citacao", texto: juntar(n.content, " "), autor: "" });
      case "codeBlock":
        return bloco({ tipo: "texto", texto: emLinha(n.content) });
      case "horizontalRule":
        return "---";
      case "details": {
        const [resumo, conteudo] = n.content ?? [];
        return [`### ${emLinha(resumo?.content).trim()}`, juntar(conteudo?.content)]
          .filter((l) => l.replace(/^#+/, "").trim())
          .join("\n\n");
      }
      case "table": {
        const [colunas, ...linhas] = (n.content ?? []).map((linha) =>
          (linha.content ?? []).map((celula) => juntar(celula.content, " ")),
        );
        return colunas ? bloco({ tipo: "tabela", colunas, linhas }) : "";
      }
      case "imagem": {
        if (!rotuloDaAnotacao && NOME_DE_IMAGEM.test(String(a.path))) {
          return bloco({
            tipo: "imagem",
            legenda: String(a.legenda ?? ""),
            largura: "total",
            alinhamento: "centro",
            arquivo: a.path,
          });
        }
        if (a.url)
          return bloco({ tipo: "links", itens: [{ rotulo: a.legenda || "Imagem", url: a.url }] });
        return deFora(`Aqui entra uma imagem${a.legenda ? `: ${String(a.legenda)}` : ""}`);
      }
      case "arquivo":
        return deFora(`Aqui entra o arquivo "${String(a.nome ?? "")}"`);
      case "cartaoLink":
        return bloco({ tipo: "links", itens: [{ rotulo: a.titulo || a.url, url: a.url }] });
      case NO_DO_CRM:
        return bloco(a.dados as Record<string, unknown>);
      default:
        return ehTipoVisual(n.type) ? visual(n) : juntar(n.content);
    }
  }
  const texto = juntar(documento);
  return { texto: texto ? `${texto}\n` : "", ignorados };
}
