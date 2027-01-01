import { z } from "zod";

import { ordemDasColunas } from "@/lib/marketing/colunas-de-resultado";
import type { PreferenciasDaTabela } from "@/lib/motor/layout";

/**
 * OS PADRÕES DE COLUNAS do Dia a dia: quais colunas aparecem e em que ordem.
 *
 * Dois vêm de fábrica e não se apagam: **Simples** (as colunas essenciais) e **Completo** (todas,
 * na ordem do funil, com as que falam da mesma coisa juntas). Os outros são criados na tela e
 * ficam em `crm_saved_views`, uma lista por empresa e por canal.
 *
 * Mexer nas colunas nunca altera o padrão: vira um RASCUNHO, guardado neste navegador, até a
 * pessoa salvar ou desfazer.
 */
export const PADRAO_SIMPLES = "simples";
export const PADRAO_COMPLETO = "completo";

export interface EscolhaDeColunas {
  /** As que aparecem. */
  visiveis: string[];
  /** A ordem de todas, inclusive as escondidas. */
  ordem: string[];
}

/** As etapas do funil, da verba ao lucro, e as colunas de cada uma (o número, depois o custo dele). */
export const ETAPAS_DO_FUNIL: readonly { id: string; colunas: readonly string[] }[] = [
  { id: "verba", colunas: ["investido"] },
  { id: "impressoes", colunas: ["impressoes", "cpm", "alcance", "frequencia"] },
  { id: "cliques", colunas: ["cliques", "ctr", "cpc"] },
  { id: "visitas", colunas: ["visitas", "conexao_lp", "cpv"] },
  // As métricas próprias do canal (prospecção, indicação...) entram aqui: ver `etapaDaColuna`.
  { id: "canal", colunas: [] },
  { id: "leads", colunas: ["leads", "conversao_lp", "cpl"] },
  {
    id: "agendamentos",
    colunas: ["agendamentos", "custo_agendamento", "x:reunioes_agendadas"],
  },
  {
    id: "reunioes",
    colunas: ["reunioes", "comparecimento", "x:reunioes_feitas", "x:reunioes", "x:propostas"],
  },
  { id: "vendas", colunas: ["vendas", "cac", "x:recompensa_paga"] },
  { id: "dinheiro", colunas: ["faturamento", "ticket", "recebido", "a_receber"] },
  { id: "retorno", colunas: ["lucro", "roas"] },
];

/** A etapa do funil de uma coluna. A que não está na lista é do canal. */
export function etapaDaColuna(id: string): string {
  return ETAPAS_DO_FUNIL.find((e) => e.colunas.includes(id))?.id ?? "canal";
}

/** As colunas pedidas na ordem do funil; dentro da etapa, na ordem declarada acima. */
export function ordemDoFunil(ids: readonly string[]): string[] {
  return ETAPAS_DO_FUNIL.flatMap((e) =>
    e.id === "canal"
      ? ids.filter((id) => etapaDaColuna(id) === "canal")
      : e.colunas.filter((id) => ids.includes(id)),
  );
}

export function escolhaDeFabrica(
  id: typeof PADRAO_SIMPLES | typeof PADRAO_COMPLETO,
  disponiveis: readonly { id: string; padrao: boolean }[],
): EscolhaDeColunas {
  const ids = disponiveis.map((c) => c.id);
  return id === PADRAO_COMPLETO
    ? { visiveis: ids, ordem: ordemDoFunil(ids) }
    : { visiveis: disponiveis.filter((c) => c.padrao).map((c) => c.id), ordem: ids };
}

/** Tira o que não existe mais e põe no fim o que foi criado depois. */
export function ajustarEscolha(e: EscolhaDeColunas, ids: readonly string[]): EscolhaDeColunas {
  return {
    visiveis: e.visiveis.filter((id) => ids.includes(id)),
    ordem: ordemDasColunas(e.ordem, ids),
  };
}

export function mesmaEscolha(a: EscolhaDeColunas, b: EscolhaDeColunas): boolean {
  return (
    a.ordem.join() === b.ordem.join() &&
    a.visiveis.length === b.visiveis.length &&
    a.visiveis.every((id) => b.visiveis.includes(id))
  );
}

/** As colunas que aparecem, na ordem em que aparecem. */
export function colunasNaTela(e: EscolhaDeColunas): string[] {
  return e.ordem.filter((id) => e.visiveis.includes(id));
}

/** A escolha na forma das visualizações salvas, e a volta. */
export function configDaEscolha(e: EscolhaDeColunas): PreferenciasDaTabela {
  return {
    ordem: e.ordem,
    visiveis: Object.fromEntries(e.ordem.map((id) => [id, e.visiveis.includes(id)])),
  };
}

export function escolhaDaConfig(c: PreferenciasDaTabela): EscolhaDeColunas {
  return {
    ordem: c.ordem ?? [],
    visiveis: Object.entries(c.visiveis ?? {})
      .filter(([, visivel]) => visivel)
      .map(([id]) => id),
  };
}

const escolhaSchema = z.object({ visiveis: z.array(z.string()), ordem: z.array(z.string()) });
const guardadoSchema = z.object({
  ativo: z.string(),
  rascunhos: z.record(z.string(), escolhaSchema),
});
/** O que este navegador lembra: o padrão aberto e as mudanças ainda não salvas de cada um. */
export type PadroesGuardados = z.infer<typeof guardadoSchema>;

export const NADA_GUARDADO: PadroesGuardados = { ativo: PADRAO_SIMPLES, rascunhos: {} };

function lerJson(bruto: string | null): unknown {
  if (!bruto) return null;
  try {
    return JSON.parse(bruto);
  } catch {
    return null;
  }
}

/**
 * Lê o que o navegador guardou. `antigo` é a escolha única de antes dos padrões (v1): vira
 * mudança não salva do Simples, para ninguém perder a tabela que já tinha arrumado.
 */
export function lerGuardado(
  atual: string | null,
  antigo: string | null,
  simples: EscolhaDeColunas,
): PadroesGuardados {
  const lido = guardadoSchema.safeParse(lerJson(atual));
  if (lido.success) return lido.data;
  const v1 = z
    .object({ visiveis: z.array(z.string()).nullable(), ordem: z.array(z.string()) })
    .safeParse(lerJson(antigo));
  if (!v1.success) return NADA_GUARDADO;
  const escolha = ajustarEscolha(
    { visiveis: v1.data.visiveis ?? simples.visiveis, ordem: v1.data.ordem },
    simples.ordem,
  );
  return colunasNaTela(escolha).join() === colunasNaTela(simples).join()
    ? NADA_GUARDADO
    : { ativo: PADRAO_SIMPLES, rascunhos: { [PADRAO_SIMPLES]: escolha } };
}
