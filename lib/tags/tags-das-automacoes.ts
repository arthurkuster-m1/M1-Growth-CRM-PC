/** As tags que uma automação espera (gatilho) ou grava (passos). Lê o jsonb como dado: o que não reconhece, ignora. */
import { normalizarTags } from "@/lib/contacts/tag-normalizada";

const CAMPO_DE_TAG = /(^|\.)(added_)?tags$/;
const textos = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];

interface NoSolto {
  type?: string;
  config?: {
    tags?: unknown;
    checks?: Array<{ field?: string; value?: unknown }>;
    action?: { type?: string; config?: { tags?: unknown } };
  };
}

export function tagsDasAutomacoes(fluxo: {
  trigger_config?: unknown;
  draft_graph?: unknown;
}): string[] {
  const params = (fluxo.trigger_config as { params?: Record<string, unknown> } | null)?.params;
  const condicoes = Array.isArray(params?.conditions)
    ? (params.conditions as Array<{
        field?: string;
        op?: string;
        value?: string;
        values?: string[];
      }>)
    : [];
  const nos = (fluxo.draft_graph as { nodes?: NoSolto[] } | null)?.nodes ?? [];
  return normalizarTags([
    ...textos(params?.segments),
    ...condicoes
      .filter((c) => CAMPO_DE_TAG.test(c.field ?? "") && c.op !== "neq")
      .flatMap((c) => c.values ?? textos([c.value])),
    ...nos.flatMap((n) => [
      ...(n.type === "edit_lead_tag" ? textos(n.config?.tags) : []),
      ...(n.config?.action?.type === "add_tag" ? textos(n.config.action.config?.tags) : []),
      ...(n.type === "condition"
        ? textos((n.config?.checks ?? []).filter((c) => c.field === "tag").map((c) => c.value))
        : []),
    ]),
  ]);
}
