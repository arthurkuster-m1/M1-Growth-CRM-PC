/** As condições e o tempo de um gatilho na frase curta que a lista e o diagrama mostram. Puro. */
import { DIRECOES_EM_FRASE } from "@/lib/automation/gatilhos-de-tempo-em-frase";
import { CAMPOS_DAS_CONDICOES, OPERADORES_DAS_CONDICOES } from "@/lib/automation/passos-da-regra";
import { rotinaEmFrase, type Rotina } from "@/lib/automation/rotina";
import { GATILHO_CHEGANDO, lerGatilhoChegando } from "@/lib/agenda/horario-chegando";
import {
  GATILHO_DA_LISTA,
  GATILHO_SUMIDO,
  filtroEmFrase,
  lerGatilhoDeClientes,
} from "@/lib/listas/filtro";

type Condicao = { field: string; op: "eq" | "neq" | "contains"; value: string; values?: string[] };

const plural = (n: number, um: string, muitos: string) => `${n} ${n === 1 ? um : muitos}`;

function duracao(minutos: number): string {
  if (minutos % 1440 === 0) return plural(minutos / 1440, "dia", "dias");
  if (minutos % 60 === 0) return plural(minutos / 60, "hora", "horas");
  return plural(minutos, "minuto", "minutos");
}

function tempo(config: unknown): string | null {
  const c = config as {
    kind?: string;
    atraso_minutos?: number;
    params?: { event_type?: string; threshold_minutes?: number; config?: Record<string, unknown> };
  } | null;
  if (c?.kind === "rotina") return rotinaEmFrase(c.params as Partial<Rotina>);
  if (typeof c?.params?.threshold_minutes === "number")
    return `depois de ${duracao(c.params.threshold_minutes)}`;
  const p = c?.params?.config;
  const evento = c?.params?.event_type;
  if (evento === GATILHO_CHEGANDO) {
    const g = lerGatilhoChegando(p);
    const antes = `${plural(g.horas, "hora", "horas")} antes`;
    return g.soSemConfirmacao ? `${antes}, só quem não confirmou` : antes;
  }
  if (evento === GATILHO_SUMIDO || evento === GATILHO_DA_LISTA) {
    const g = lerGatilhoDeClientes(evento, p);
    if (!g) return null;
    const quem = g.lista_id ? "de uma lista" : filtroEmFrase(g.filtro);
    return g.repetir_dias ? `${quem}, repete a cada ${plural(g.repetir_dias, "dia", "dias")}` : quem;
  }
  if (!p || typeof p.dias !== "number") return null;
  if (c?.params?.event_type === "lead.date_field_due") {
    if (p.dias === 0) return "no dia";
    return p.dias > 0
      ? `${plural(p.dias, "dia", "dias")} antes`
      : `${plural(-p.dias, "dia", "dias")} depois`;
  }
  const quanto =
    p.unidade === "horas" ? plural(p.dias, "hora", "horas") : plural(p.dias, "dia", "dias");
  const quem = typeof p.direcao === "string" ? DIRECOES_EM_FRASE[p.direcao] : undefined;
  return quem ? `${quanto}, ${quem}` : quanto;
}

export function camposDaCondicaoEmFrase(
  config: unknown,
  condicoes: readonly Condicao[],
  etapas: ReadonlyMap<string, string>,
): string | null {
  const atraso = (config as { atraso_minutos?: unknown } | null)?.atraso_minutos;
  const partes = [
    tempo(config),
    ...condicoes.map((c) => {
      const campo = CAMPOS_DAS_CONDICOES[c.field] ?? c.field;
      const valor = c.values?.length ? c.values.join("” ou “") : (etapas.get(c.value) ?? c.value);
      return `${campo} ${OPERADORES_DAS_CONDICOES[c.op]} “${valor}”`;
    }),
    typeof atraso === "number" ? `começa ${duracao(atraso)} depois` : null,
  ].filter((x): x is string => !!x);
  return partes.length > 0 ? partes.join(" · ") : null;
}
