import type { Recorrente } from "./recorrentes";
import type { Categoria, Conta, GrupoCategoria } from "./tipos";

/** Linhas do banco (`fin_*`) → o formato que o cálculo da família consome. Puro: só renomeia e completa. */
type LinhaDeConta = Omit<Conta, "rendimento_pct"> & { rendimento_pct: number | string | null };
type LinhaDeCategoria = Omit<Categoria, "grupo" | "orcamento_anual_cents">;

export function mapearContas(linhas: readonly LinhaDeConta[]): Conta[] {
  return linhas.map((c) => ({
    ...c,
    // numeric(7,4) chega como texto em alguns clientes
    rendimento_pct: c.rendimento_pct === null ? null : Number(c.rendimento_pct),
  }));
}

/** `grupo` é o NOME do grupo (o cálculo exclui o grupo "Sistema" pelo nome); o orçamento anual não existe aqui (zero). */
export function mapearCategorias(
  linhas: readonly LinhaDeCategoria[],
  grupos: readonly GrupoCategoria[],
): Categoria[] {
  const nomeDe = new Map(grupos.map((g) => [g.id, g.nome]));
  return linhas.map((c) => ({
    ...c,
    orcamento_mensal_cents: Number(c.orcamento_mensal_cents),
    orcamento_anual_cents: 0,
    grupo: c.group_id ? (nomeDe.get(c.group_id) ?? null) : null,
  }));
}

/** Uma linha de `fin_recurring` no formato do cálculo: meses "AAAA-MM" em vez do dia 1. */
export function mapearRecorrente(x: Record<string, unknown>): Recorrente {
  return {
    id: String(x.id),
    descricao: String(x.descricao),
    valor_cents: Number(x.valor_cents),
    tipo: x.tipo === "entrada" ? "entrada" : "saida",
    category_id: (x.category_id as string | null) ?? null,
    account_id: (x.account_id as string | null) ?? null,
    dia_do_mes: Number(x.dia_do_mes),
    ativo: x.ativo === true,
    inicio_mes: String(x.inicio_mes).slice(0, 7),
    gerado_ate: x.gerado_ate ? String(x.gerado_ate).slice(0, 7) : null,
  };
}
