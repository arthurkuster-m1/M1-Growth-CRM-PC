/**
 * O NEGÓCIO ATUAL de um cliente: na lista única cada pessoa é uma linha só, e a linha mostra a
 * etapa, o valor e a próxima ação de UM negócio. A regra:
 *  1. o que combina com o filtro de campanha ou de funil, quando há filtro;
 *  2. entre os abertos, o da próxima ação mais próxima; sem data marcada, o que entrou por último;
 *  3. sem nenhum aberto, o último negócio que a pessoa teve.
 */
export interface NegocioParaEscolher {
  lead_id: string;
  status: "open" | "won" | "lost";
  criado_em: string;
  proxima_acao_em: string | null;
}

function compararNegocios(a: NegocioParaEscolher, b: NegocioParaEscolher): number {
  const aberto = Number(b.status === "open") - Number(a.status === "open");
  if (aberto !== 0) return aberto;
  if (a.status === "open") {
    const x = a.proxima_acao_em?.slice(0, 10) ?? "9999-12-31";
    const y = b.proxima_acao_em?.slice(0, 10) ?? "9999-12-31";
    if (x !== y) return x < y ? -1 : 1;
  }
  return b.criado_em.localeCompare(a.criado_em);
}

/** Todos os negócios da pessoa, do atual ao mais antigo (a ordem do "+1"). */
export function negociosEmOrdem<T extends NegocioParaEscolher>(
  negocios: readonly T[],
  preferir?: (n: T) => boolean,
): T[] {
  return [...negocios].sort(
    (a, b) => (preferir ? Number(preferir(b)) - Number(preferir(a)) : 0) || compararNegocios(a, b),
  );
}

export function negocioAtual<T extends NegocioParaEscolher>(
  negocios: readonly T[],
  preferir?: (n: T) => boolean,
): T | null {
  return negociosEmOrdem(negocios, preferir)[0] ?? null;
}

/** Os ids que um filtro "é uma destas" pede para um campo (campanha, funil); vazio = não pede. */
export function idsPedidosPeloFiltro(
  filtros: ReadonlyArray<{ campo: string; operador: string; valor?: unknown }> | undefined,
  campo: string,
): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const f of filtros ?? []) {
    if (f.campo !== campo || f.operador !== "contem") continue;
    for (const v of Array.isArray(f.valor) ? f.valor : [f.valor]) {
      if (typeof v === "string" && v) ids.add(v);
    }
  }
  return ids;
}
