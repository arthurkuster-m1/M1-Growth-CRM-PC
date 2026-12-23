/** A linha que aparece embaixo do nome de cada passo no diagrama: o que ELE faz, com os valores escolhidos. */
import { camposDaCondicaoEmFrase } from "@/lib/automation/condicao-em-frase";
import type { Condicao } from "@/lib/automation/gatilho-do-fluxo";
import type { NoDoEditor } from "@/lib/automation/editor-de-fluxo";
import { rotuloDoEventoDaMeta } from "@/lib/conversoes/regras-meta";
import type { ConditionCheck } from "@/lib/followup/graph-schema";
import { fraseDaCondicao } from "@/lib/followup/vocabulario";

/** «Oi {{primeiro_nome}}» lido por gente: «Oi [nome]». */
export const semChaves = (texto: string) =>
  texto.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_, chave: string) => {
    if (/^(primeiro_nome|nome|contact\.name)$/.test(chave)) return "[nome]";
    return `[${chave.split(".").at(-1)!.replaceAll("_", " ")}]`;
  });

const plural = (n: number, um: string, muitos: string) => `${n} ${n === 1 ? um : muitos}`;

export function tempoEmFrase(ms: number): string {
  const min = Math.round(ms / 60_000);
  if (min > 0 && min % 1440 === 0) return plural(min / 1440, "dia", "dias");
  if (min > 0 && min % 60 === 0) return plural(min / 60, "hora", "horas");
  return plural(min, "minuto", "minutos");
}

export function resumoDoGatilho(
  config: Record<string, unknown>,
  etapas: ReadonlyMap<string, string>,
): string | null {
  const p = config.params as { conditions?: Condicao[] } | undefined;
  return camposDaCondicaoEmFrase(config, p?.conditions ?? [], etapas);
}

/** A config como está no desenho: pode estar pela metade, então todo campo é opcional. */
interface ConfigSolta {
  mode?: string;
  duration_ms?: number;
  grace_timeout_ms?: number;
  max_count?: number;
  combinator?: string;
  checks?: ConditionCheck[];
  body?: string;
  prompt_hint?: string;
  titulo?: string;
  stage_id?: string;
  tags?: string[];
  action?: { type: string; config: Record<string, unknown> };
}

export function resumoDoPasso(no: NoDoEditor, etapas: ReadonlyMap<string, string>): string | null {
  const c = no.config as ConfigSolta;
  switch (no.type) {
    case "wait":
      return c.mode === "fixed" ? tempoEmFrase(c.duration_ms ?? 0) : "a IA escolhe a hora";
    case "condition":
      return (c.checks ?? [])
        .map((x) =>
          fraseDaCondicao(x.field, x.op, x.value, { etapa: (id) => etapas.get(id) ?? "…" }),
        )
        .join(c.combinator === "or" ? " ou " : " e ");
    case "match_reply":
    case "ai_classify":
      return `espera até ${tempoEmFrase(c.grace_timeout_ms ?? 0)}`;
    case "repeat":
      return `até ${plural(c.max_count ?? 0, "vez", "vezes")}`;
    case "action":
      return (
        (c.mode === "text"
          ? c.body
          : c.mode === "ai_message"
            ? c.prompt_hint
            : "modelo aprovado") ?? null
      );
    case "internal_task":
      return c.titulo ? semChaves(c.titulo) : null;
    case "move_lead":
      return etapas.get(c.stage_id ?? "") ?? null;
    case "edit_lead_tag":
      return (c.tags ?? []).join(", ");
    case "crm_action":
      return c.action ? resumoDaAcao(c.action, etapas) : null;
    default:
      return null;
  }
}

function resumoDaAcao(
  { type, config }: { type: string; config: Record<string, unknown> },
  etapas: ReadonlyMap<string, string>,
): string | null {
  const texto = (v: unknown) => (typeof v === "string" && v ? semChaves(v) : null);
  switch (type) {
    case "send_whatsapp_message": {
      const para = typeof config.para === "string" ? config.para.trim() : "";
      const doLead = para === "" || para === "{{telefone}}";
      return doLead
        ? texto(config.template)
        : `para ${semChaves(para)}: ${texto(config.template) ?? ""}`;
    }
    case "send_ai_message":
      return texto(config.instruction);
    case "add_tag":
      return Array.isArray(config.tags) ? config.tags.join(", ") : null;
    case "create_or_move_lead":
      return etapas.get(String(config.stage_id)) ?? null;
    case "create_task":
      return texto(config.titulo);
    case "call_webhook":
      return texto(config.url);
    case "send_meta_event":
      return config.evento ? rotuloDoEventoDaMeta(String(config.evento)) : null;
    default:
      return null;
  }
}
