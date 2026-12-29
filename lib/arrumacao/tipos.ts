/** Como a empresa arruma automações e listas: pastas, ordem, categorias e campanha. Puro. */
import { z } from "zod";

export const TIPOS_ARRUMAVEIS = ["automacao", "lista"] as const;
export type TipoArrumavel = (typeof TIPOS_ARRUMAVEIS)[number];

export interface Pasta {
  id: string;
  nome: string;
  pai_id: string | null;
  posicao: number;
}
export interface Categoria {
  id: string;
  nome: string;
}
export interface ItemArrumado {
  item_id: string;
  pasta_id: string | null;
  posicao: number | null;
  categoria_id: string | null;
  campanha_id: string | null;
}
export interface Arrumacao {
  pastas: Pasta[];
  categorias: Categoria[];
  itens: ItemArrumado[];
}

const id = z.string().uuid();
const tipo = z.enum(TIPOS_ARRUMAVEIS);
const nomeDaPasta = z.string().trim().min(1).max(80);

export const acaoSchema = z.discriminatedUnion("acao", [
  z.object({ acao: z.literal("criar_pasta"), tipo, nome: nomeDaPasta, pai_id: id.nullable() }),
  z.object({ acao: z.literal("renomear_pasta"), id, nome: nomeDaPasta }),
  z.object({ acao: z.literal("excluir_pasta"), id }),
  z.object({
    acao: z.literal("ordenar"),
    tipo,
    de: z.enum(["pastas", "itens"]),
    ids: z.array(id).min(1).max(1000),
  }),
  z.object({
    acao: z.literal("organizar"),
    tipo,
    item_id: id,
    pasta_id: id.nullable().optional(),
    categoria_id: id.nullable().optional(),
    campanha_id: id.nullable().optional(),
  }),
  z.object({ acao: z.literal("criar_categoria"), nome: z.string().trim().min(1).max(40) }),
  z.object({ acao: z.literal("excluir_categoria"), id }),
]);
export type Acao = z.infer<typeof acaoSchema>;

/**
 * Os itens de uma pasta (`null` = fora de pastas), na ordem escolhida. Quem nunca foi arrastado
 * (os novos) vem primeiro, na ordem em que chegou. Pasta que sumiu conta como fora de pastas.
 */
export function itensDaPasta<T extends { id: string }>(
  itens: readonly T[],
  arrumacao: Arrumacao | undefined,
  pasta: string | null,
): T[] {
  const porId = new Map((arrumacao?.itens ?? []).map((i) => [i.item_id, i]));
  const existe = new Set((arrumacao?.pastas ?? []).map((p) => p.id));
  const posicao = (i: T) => porId.get(i.id)?.posicao ?? -1;
  return itens
    .filter((i) => {
      const p = porId.get(i.id)?.pasta_id ?? null;
      return (p && existe.has(p) ? p : null) === pasta;
    })
    .sort((a, b) => posicao(a) - posicao(b));
}

/** Do topo até a pasta atual. */
export function caminhoDaPasta(pastas: readonly Pasta[], atual: string | null): Pasta[] {
  const caminho: Pasta[] = [];
  let id = atual;
  while (id && caminho.length < 20) {
    const p = pastas.find((x) => x.id === id);
    if (!p) break;
    caminho.unshift(p);
    id = p.pai_id;
  }
  return caminho;
}
