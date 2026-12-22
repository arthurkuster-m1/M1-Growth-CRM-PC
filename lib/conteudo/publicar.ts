/**
 * PARA POSTAR: o que está aprovado e tem data, separado em atrasado, hoje e próximos dias. Uma peça
 * sai da fila quando cada rede dela tem o link do post.
 */
import type { CanalDaPeca, CriativoDaPeca, FormatoDaPeca } from "@/lib/conteudo/pecas";

export const DIAS_DA_FILA = 7;

export interface PecaDaFila {
  id: string;
  numero: number;
  titulo: string;
  status: "aprovado" | "no_ar";
  formato: FormatoDaPeca | null;
  canais: CanalDaPeca[];
  data_prevista: string;
  /** "HH:MM" ou `null`. */
  hora: string | null;
  legenda: string | null;
  criativos: CriativoDaPeca[];
  /** As redes que já têm o link do post. */
  postadas: CanalDaPeca[];
}
export interface FilaDePostagem {
  atrasadas: PecaDaFila[];
  hoje: PecaDaFila[];
  proximas: PecaDaFila[];
}

export const somarDias = (data: string, dias: number): string =>
  new Date(Date.parse(`${data}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);

/** Aprovada entra sempre; no ar, só quando foi postada numa rede e ainda falta outra. */
const falta = (p: PecaDaFila): boolean =>
  p.status === "aprovado" ||
  (p.postadas.length > 0 && p.canais.some((c) => !p.postadas.includes(c)));

export function montarFila(pecas: readonly PecaDaFila[], hoje: string): FilaDePostagem {
  const fim = somarDias(hoje, DIAS_DA_FILA);
  // Sem hora vai depois das que têm hora, no mesmo dia.
  const quando = (p: PecaDaFila) => `${p.data_prevista} ${p.hora ?? "99:99"}`;
  const fila = pecas
    .filter((p) => p.data_prevista <= fim && falta(p))
    .sort((a, b) => quando(a).localeCompare(quando(b)) || a.numero - b.numero);
  return {
    atrasadas: fila.filter((p) => p.data_prevista < hoje),
    hoje: fila.filter((p) => p.data_prevista === hoje),
    proximas: fila.filter((p) => p.data_prevista > hoje),
  };
}
