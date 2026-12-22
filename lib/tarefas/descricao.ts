import {
  documentoDosBlocosSimples,
  type BlocoSimples,
  type TipoSimples,
} from "@/lib/anotacoes/blocos-simples";
import { textoDoDocumento } from "@/lib/anotacoes/busca";
import { emBranco, lerDocumento, type Documento } from "@/lib/anotacoes/documento";

/**
 * O texto escrito no editor de anotações que mora numa coluna de TEXTO: a descrição da tarefa
 * (`crm_tasks.description`), as notas e o diário da campanha (`demand_campaigns.description` e
 * `demand_campaign_notes.body`). Três formatos convivem na coluna, e quem lê aceita os três:
 *   - `{"v":2,"d":[…]}`: o documento do editor (o que se grava hoje);
 *   - `{"v":1,"b":[…]}`: os blocos do editor antigo;
 *   - texto puro: o que o Guia, os modelos de tarefa e as automações gravam.
 */

/** O teto na API da tarefa. A coluna é `text`, sem teto: colar documentos grandes é uso normal. */
export const LIMITE_DA_DESCRICAO = 500_000;
/** O teto das notas e do diário da campanha (também está no banco, migration 0731). */
export const LIMITE_DAS_NOTAS_DA_CAMPANHA = 200_000;

const NOVO = '{"v":2';
const ANTIGO = '{"v":1';

const TIPOS_ANTIGOS: readonly TipoSimples[] = [
  "texto",
  "h1",
  "h2",
  "h3",
  "todo",
  "bullet",
  "numero",
  "toggle",
  "quote",
  "callout",
  "prompt",
];

function blocosAntigos(entrada: unknown, nivel = 0): BlocoSimples[] {
  if (!Array.isArray(entrada) || nivel > 6) return [];
  return entrada.flatMap((b): BlocoSimples[] => {
    if (!b || typeof b !== "object") return [];
    const o = b as Record<string, unknown>;
    return [
      {
        tipo: TIPOS_ANTIGOS.find((t) => t === o.tipo) ?? "texto",
        texto: typeof o.texto === "string" ? o.texto : "",
        marcado: o.marcado === true,
        aberto: o.aberto === true,
        filhos: blocosAntigos(o.filhos, nivel + 1),
      },
    ];
  });
}

/** O que está gravado → o documento do editor. Nunca lança: o que não se entende vira texto. */
export function lerDescricao(gravado: string | null | undefined): Documento {
  const bruto = gravado ?? "";
  if (bruto.startsWith(NOVO) || bruto.startsWith(ANTIGO)) {
    try {
      const { d, b } = JSON.parse(bruto) as { d?: unknown; b?: unknown };
      return Array.isArray(d) ? lerDocumento(d) : documentoDosBlocosSimples(blocosAntigos(b));
    } catch {
      // cai no texto puro
    }
  }
  if (!bruto.trim()) return [];
  return documentoDosBlocosSimples(
    bruto.split(/\r\n?|\n/).map((texto) => ({ tipo: "texto", texto })),
  );
}

/** O documento → o que vai para o banco (`null` quando não há nada escrito). */
export function escreverDescricao(documento: Documento): string | null {
  return emBranco(documento) ? null : JSON.stringify({ v: 2, d: documento });
}

/** O texto corrido, para a busca e para a coluna da tabela. */
export function textoDaDescricao(gravado: string | null | undefined): string {
  if (!gravado) return "";
  if (!gravado.startsWith(NOVO) && !gravado.startsWith(ANTIGO)) return gravado;
  return textoDoDocumento(lerDescricao(gravado)).replaceAll("\n", " · ");
}
