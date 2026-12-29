/**
 * O QUE SAI DA LISTA PRINCIPAL DO GUIA, sem apagar nada: a conta que o app já faz sozinho, a ação que repete
 * outra e a que só faz sentido mais tarde. Funções PURAS. Fica recolhida no fim da fase, com o motivo, e não
 * atrasa o progresso. Ação já feita, em andamento ou que virou tarefa nunca se esconde.
 */
import type { AcaoDaTrilha } from "./trilha";

const DA_CONTA = "O app já calcula na conta da meta";
const REPETE = (id: string, titulo: string) => ({ id, motivo: `Repete "${titulo}"` });
const METAS = REPETE("F1.FI.05", "Metas SMART no Cronograma");

/** A ação → por que sai. Com `id`, só sai se a outra, que diz a mesma coisa, estiver na lista. */
const FORA: Readonly<Record<string, { id?: string; motivo: string }>> = {
  "F1.FI.01": { motivo: DA_CONTA },
  "F1.FI.02": { motivo: DA_CONTA },
  "F1.FI.03": { motivo: DA_CONTA },
  "F2.FI.01": { motivo: DA_CONTA },
  "F2.FI.04": { motivo: DA_CONTA },
  "F2.FI.05": { motivo: DA_CONTA },
  "F3.FI.03": { motivo: DA_CONTA },
  "F2.FI.09": METAS,
  "F3.FI.01": METAS,
  "F2.MO.02": REPETE("F2.PO.01", "Teste A/B de ofertas e iscas"),
  "F3.PO.02": REPETE("F2.PO.01", "Teste A/B de ofertas e iscas"),
  "F3.MO.01": REPETE("F2.MO.16", "Acompanhar e otimizar as campanhas"),
  "F3.VE.01": REPETE("F2.VE.01", "Acompanhar o time comercial"),
  "F3.VE.02": REPETE("F2.VE.03", "Sessões de quebra de objeções"),
  "F3.VE.03": REPETE("F2.VE.04", "Analisar métricas de vendas"),
  "F2.MO.32": { motivo: "Só depois que a abordagem manual der resultado" },
  "F2.MO.35": { motivo: "Só depois que a abordagem manual der resultado" },
  "F3.MO.07": { motivo: "Só depois que o primeiro motor der lucro" },
};
export const IDS_FORA_DA_LISTA: readonly string[] = Object.keys(FORA);
export const GEMEAS_DA_LISTA: readonly string[] = Object.values(FORA).flatMap((x) => x.id ?? []);

/** Por que a ação sai da lista principal; `null` = fica. */
export function motivoForaDaLista(
  acao: Pick<AcaoDaTrilha, "id">,
  valem: { has: (id: string) => boolean },
): string | null {
  const x = FORA[acao.id];
  return x && (!x.id || valem.has(x.id)) ? x.motivo : null;
}

/** As ações da trilha que se resolvem num dia: configurar, conectar, conferir. */
const CURTAS: ReadonlySet<string> = new Set([
  "F1.ON.01",
  "F1.ON.02",
  "F1.ON.06",
  "F1.ON.07",
  "F1.ON.08",
  "F1.MK.04",
  "F1.MK.05",
  "F1.MK.06",
  "F1.MK.08",
  "F1.VE.02",
  "F1.VE.04",
  "F1.VE.06",
  "F1.FI.04",
  "F1.FI.05",
  "F1.PO.05",
  "F2.MO.01",
  "F2.MO.33",
  "F2.MO.34",
  "F2.MO.40",
  "F2.MO.41",
  "F2.CS.05",
]);
export const IDS_CURTOS: readonly string[] = [...CURTAS];
export const acaoCurta = (id: string): boolean => CURTAS.has(id);
