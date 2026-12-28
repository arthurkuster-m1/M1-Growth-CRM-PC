/** O gatilho na forma que a tela edita: ler, montar de volta e dizer o que falta. Puro. */
import { CAMPOS_POR_GATILHO } from "@/lib/automation/campos-por-gatilho";
import {
  GATILHO_DE_DATA_DO_FUNIL,
  configDoGatilhoDeData,
} from "@/lib/automation/gatilho-de-data-do-funil";
import {
  GATILHO_ETAPA_PARADA,
  GATILHO_SILENCIO,
  configDaEtapaParada,
  configDoSilencio,
} from "@/lib/automation/gatilhos-de-tempo";
import type { EventoDeGatilho } from "@/lib/automation/catalogo-de-gatilhos";
import { erroDaRotina, type Rotina } from "@/lib/automation/rotina";
import { triggerConfigSchema } from "@/lib/followup/api-schemas";
import { GATILHO_DA_LISTA, GATILHO_SUMIDO, lerGatilhoDeClientes } from "@/lib/listas/filtro";

export type Condicao = { field: string; op: "eq" | "neq" | "contains"; value: string; values?: string[] };

export interface GatilhoDeEvento {
  evento: EventoDeGatilho;
  condicoes: Condicao[];
  config: Record<string, unknown>;
  /** Quanto depois do acontecimento começar; ausente = na hora. */
  atrasoMinutos?: number;
}

/** A rotina gravada (`kind: "rotina"`), ou `null`. */
export function lerRotina(triggerConfig: unknown): Rotina | null {
  const c = triggerConfig as { kind?: unknown; params?: unknown } | null;
  if (c?.kind !== "rotina") return null;
  const p = (c.params ?? {}) as Partial<Rotina>;
  return { ...p, frequencia: p.frequencia ?? "dias", conditions: p.conditions ?? [] };
}

/** O gatilho por evento do CRM; `null` quando é de outro tipo ou não foi escolhido. */
export function lerGatilhoDeEvento(triggerConfig: unknown): GatilhoDeEvento | null {
  const lido = triggerConfigSchema.safeParse(triggerConfig);
  if (!lido.success || lido.data.kind !== "event") return null;
  const { event_type, conditions, config } = lido.data.params;
  return {
    evento: event_type,
    condicoes: conditions as Condicao[],
    config: config ?? {},
    ...(lido.data.atraso_minutos ? { atrasoMinutos: lido.data.atraso_minutos } : {}),
  };
}

export function gravarGatilhoDeEvento(g: GatilhoDeEvento): Record<string, unknown> {
  return {
    kind: "event",
    params: {
      event_type: g.evento,
      conditions: g.condicoes,
      ...(Object.keys(g.config).length > 0 ? { config: g.config } : {}),
    },
    ...(g.atrasoMinutos ? { atraso_minutos: g.atrasoMinutos } : {}),
  };
}

/** O que impede a automação de ligar com este gatilho; `null` = pronto. */
export function erroDoGatilho(triggerConfig: unknown): string | null {
  const kind = (triggerConfig as { kind?: unknown } | null)?.kind;
  if (kind === undefined || kind === "manual") return "Escolha o que dispara esta automação.";
  const rotina = lerRotina(triggerConfig);
  if (rotina) {
    const falta = erroDaRotina(rotina);
    if (falta) return falta;
    if (rotina.conditions.some((c) => c.value.trim() === ""))
      return "Preencha ou remova a condição sem valor.";
  }
  const lido = triggerConfigSchema.safeParse(triggerConfig);
  if (!lido.success) return "Complete a configuração do gatilho.";
  const g = lerGatilhoDeEvento(triggerConfig);
  if (!g) return null;
  // Condição pela metade não é ignorada: ignorar faria a automação valer para todo mundo.
  if (g.condicoes.some((c) => c.value.trim() === ""))
    return "Preencha ou remova a condição sem valor.";
  if (g.evento === GATILHO_SILENCIO && !configDoSilencio(g.config))
    return "Informe um tempo válido.";
  if (g.evento === GATILHO_ETAPA_PARADA && !configDaEtapaParada(g.config)) {
    return "Informe quantos dias parado.";
  }
  if (g.evento === GATILHO_SUMIDO && !lerGatilhoDeClientes(g.evento, g.config)) {
    return "Informe há quantos dias o cliente está sumido.";
  }
  if (g.evento === GATILHO_DA_LISTA && !lerGatilhoDeClientes(g.evento, g.config)) {
    return "Escolha a lista ou preencha ao menos um filtro.";
  }
  if (g.evento === GATILHO_DE_DATA_DO_FUNIL && !configDoGatilhoDeData(g.config)) {
    return "Escolha o funil, o campo de data e os dias.";
  }
  return null;
}

/** Aviso (não impede) quando o gatilho vale para muito mais casos do que o nome sugere. */
export function avisoDoGatilho(triggerConfig: unknown): string | null {
  const rotina = lerRotina(triggerConfig);
  if (rotina && rotina.conditions.length === 0) {
    return "Sem condição, começa em todos os leads em aberto (até 500 por vez).";
  }
  const g = lerGatilhoDeEvento(triggerConfig);
  if (!g) return null;
  const tem = (campo: string) => g.condicoes.some((c) => c.field === campo);
  if (g.evento === "lead.stage_changed" && !tem("event.to_stage_id")) {
    return "Sem escolher a etapa, dispara em toda mudança de etapa.";
  }
  if (
    (g.evento === "lead.tag_added" || g.evento === "contact.tag_added") &&
    !tem("event.added_tags")
  ) {
    return "Sem escolher a tag, dispara com qualquer tag.";
  }
  if (g.evento === "message.received" && g.condicoes.length === 0) {
    return "Sem condição, dispara a cada mensagem que chegar.";
  }
  return null;
}

/** O gatilho recém-escolhido já traz a condição que ele quase sempre pede (qual etapa, qual tag). */
export function condicaoSugerida(evento: EventoDeGatilho): Condicao[] {
  const campo = {
    "lead.stage_changed": "event.to_stage_id",
    "lead.tag_added": "event.added_tags",
    "contact.tag_added": "event.added_tags",
  }[evento as string];
  const c = campo ? CAMPOS_POR_GATILHO[evento].find((x) => x.value === campo) : undefined;
  return c ? [{ field: c.value, op: c.op, value: "" }] : [];
}
