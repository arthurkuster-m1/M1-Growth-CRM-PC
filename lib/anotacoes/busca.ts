import { NO_DO_CRM } from "@/lib/anotacoes/blocosDoCrm";
import { ehTipoVisual, textoDoVisual } from "@/lib/anotacoes/blocosVisuais";

/**
 * A BUSCA das anotações: o texto do documento do editor, achatado e sem acento, para o banco
 * procurar com `ilike`. O mesmo "sem acento" vale na gravação (aqui) e na consulta (aqui), e é o
 * mesmo mapa da migration 0687 — por isso é uma tabela explícita e não `normalize("NFD")`.
 */
const COM_ACENTO = "áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ";
const SEM_ACENTO = "aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn";

const MAPA = new Map([...COM_ACENTO].map((c, i) => [c, SEM_ACENTO[i]!]));

/** Minúsculas e sem acento, com o mesmo comprimento do texto original (para achar o trecho certo). */
export function dobrar(texto: string): string {
  let saida = "";
  for (const c of texto) saida += MAPA.get(c) ?? c;
  return saida.toLowerCase();
}

/** O texto que a pessoa digitou na busca, pronto para ir ao `ilike` (sem os caracteres que quebram o filtro). */
export function termoDeBusca(bruto: string): string {
  return dobrar(bruto)
    .replace(/[%_\\,()*"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

export const TETO_DO_TEXTO_DE_BUSCA = 200_000;

/** Campos dos blocos do CRM (formato da Estratégia) que não são texto de leitura. */
const CAMPOS_QUE_NAO_SAO_TEXTO = new Set([
  "id",
  "tipo",
  "linha",
  "nivel",
  "estilo",
  "tom",
  "forma",
  "alinhamento",
  "arquivo",
  "imagem",
  "imagens",
  "hex",
  "cor",
  "lado",
  "largura",
  "altura",
  "x",
  "y",
  "url",
  "de",
  "para",
]);

/** Todo texto de leitura de um bloco no formato da Estratégia (ele e o que estiver dentro dele). */
function textoDoBlocoDoCrm(valor: unknown, saida: string[]): void {
  if (typeof valor === "string") {
    if (valor.trim() !== "") saida.push(valor);
  } else if (Array.isArray(valor)) {
    for (const v of valor) textoDoBlocoDoCrm(v, saida);
  } else if (typeof valor === "object" && valor !== null) {
    for (const [chave, v] of Object.entries(valor)) {
      if (!CAMPOS_QUE_NAO_SAO_TEXTO.has(chave)) textoDoBlocoDoCrm(v, saida);
    }
  }
}

interface NoDeTexto {
  type?: string;
  text?: string;
  content?: NoDeTexto[];
  attrs?: { dados?: unknown; nome?: unknown; legenda?: unknown; titulo?: unknown };
}

const emLinha = (no: NoDeTexto): string =>
  typeof no.text === "string"
    ? no.text
    : no.type === "hardBreak"
      ? " "
      : (no.content ?? []).map(emLinha).join("");

/**
 * O texto corrido do documento, uma linha por parágrafo, título, item, linha de código, célula de
 * tabela ou bloco visual (o texto de dentro de um fluxo, de uma oferta ou de um prompt também se acha).
 */
export function textoDoDocumento(documento: readonly unknown[]): string {
  const linhas: string[] = [];
  const por = (texto: string) => {
    const t = texto.trim();
    if (t) linhas.push(t);
  };
  const anda = (nos: readonly unknown[]) => {
    for (const n of nos) {
      if (typeof n !== "object" || n === null) continue;
      const no = n as NoDeTexto;
      if (
        no.type === "paragraph" ||
        no.type === "heading" ||
        no.type === "codeBlock" ||
        no.type === "detailsSummary"
      ) {
        por(emLinha(no));
      } else if (ehTipoVisual(no.type)) {
        por(textoDoVisual(no.type, no.attrs?.dados));
      } else if (no.type === NO_DO_CRM) {
        const partes: string[] = [];
        textoDoBlocoDoCrm(no.attrs?.dados, partes);
        por(partes.join(" "));
      } else if (no.type === "imagem" || no.type === "arquivo" || no.type === "cartaoLink") {
        const { nome, legenda, titulo } = no.attrs ?? {};
        por(
          [titulo, legenda, no.type === "arquivo" ? nome : ""]
            .filter((x) => typeof x === "string")
            .join(" "),
        );
      } else if (Array.isArray(no.content)) anda(no.content);
    }
  };
  anda(documento);
  return linhas.join("\n").slice(0, TETO_DO_TEXTO_DE_BUSCA);
}

/** Os três campos de busca de uma página, a partir do título e do documento. */
export function camposDeBusca(titulo: string, documento: readonly unknown[]) {
  const texto = textoDoDocumento(documento);
  return {
    search_text: texto,
    search_fold: dobrar(texto),
    title_fold: dobrar(titulo).slice(0, 400),
  };
}

/** Um trecho do texto em volta do primeiro lugar onde o termo aparece. */
export function trechoDaBusca(texto: string, termo: string, raio = 60): string {
  const i = dobrar(texto).indexOf(termo);
  if (i < 0)
    return texto
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, raio * 2);
  const inicio = Math.max(0, i - raio);
  const fim = Math.min(texto.length, i + termo.length + raio);
  const corte = texto.slice(inicio, fim).replace(/\s+/g, " ").trim();
  return `${inicio > 0 ? "…" : ""}${corte}${fim < texto.length ? "…" : ""}`;
}
