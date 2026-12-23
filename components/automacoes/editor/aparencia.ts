import { gatilhoDoConfig } from "@/lib/automation/catalogo-de-gatilhos";
import { identidadeDoPasso } from "@/lib/automation/catalogo-de-passos";
import { saidasVisiveis, type NoDoEditor } from "@/lib/automation/editor-de-fluxo";
import type { FlowNode } from "@/lib/followup/graph-schema";
import { fraseDaCondicao, type NomesDeValor } from "@/lib/followup/vocabulario";

import type { AparenciaDoNo } from "./Quadro";
import { resumoDoGatilho, resumoDoPasso } from "./resumo";

/** Os nomes que o gatilho traz de nascença: enquanto a pessoa não der outro, vale o nome do acontecimento. */
const NOMES_DE_NASCENCA = new Set(["", "Gatilho", "Início"]);

export const nomeDoGatilho = (label: string, config: unknown): string =>
  NOMES_DE_NASCENCA.has(label) ? (gatilhoDoConfig(config)?.titulo ?? "Escolher gatilho") : label;

/** O nome de cada saída, na ordem de `saidasVisiveis`. */
export const nomesDasSaidas = (no: NoDoEditor, nomes: NomesDeValor): string[] =>
  saidasVisiveis(no as unknown as FlowNode).map(
    (s) =>
      s.label ??
      (s.check ? fraseDaCondicao(s.check.field, s.check.op, s.check.value, nomes) : "Outros"),
  );

export function aparenciaDo(
  no: NoDoEditor,
  /** Só o gatilho usa: a configuração dele mora fora do diagrama. */
  gatilho: Record<string, unknown> | null,
  contexto: {
    etapas: ReadonlyMap<string, string>;
    nomes: NomesDeValor;
    problema?: string | null;
  },
): AparenciaDoNo {
  const problema = contexto.problema ?? null;
  if (no.type === "trigger") {
    const g = gatilhoDoConfig(gatilho);
    return {
      icone: g?.icone ?? "Lightning",
      cor: g?.categoria ?? "outras",
      titulo: gatilho ? nomeDoGatilho(no.label, gatilho) : no.label,
      resumo: g && gatilho ? resumoDoGatilho(gatilho, contexto.etapas) : null,
      problema,
      saidas: [""],
    };
  }
  const id = identidadeDoPasso(no.type, no.config);
  return {
    icone: id.icone,
    cor: id.grupo,
    titulo: no.label || id.titulo,
    resumo: problema ? null : resumoDoPasso(no, contexto.etapas),
    problema,
    saidas: nomesDasSaidas(no, contexto.nomes),
  };
}
