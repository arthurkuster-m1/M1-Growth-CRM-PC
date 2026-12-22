/** Lançamentos recorrentes: contas puras (sem banco, sem tela). Meses "AAAA-MM", datas "AAAA-MM-DD". */
import { diaNoMes, mesSeguinte } from "./formato";

export type Recorrente = {
  id: string;
  descricao: string;
  valor_cents: number;
  tipo: "entrada" | "saida";
  category_id: string | null;
  account_id: string | null;
  dia_do_mes: number;
  ativo: boolean;
  /** primeiro mês em que vale (AAAA-MM) */ inicio_mes: string;
  /** último mês já criado (AAAA-MM), ou null se ainda nenhum */ gerado_ate: string | null;
};

/** Quantos meses à frente (a partir do mês atual, ou do início, o que vier depois) os recorrentes já ficam criados como previstos. */
export const MESES_A_FRENTE = 12;
/** Até onde os recorrentes são criados: 12 meses depois do mês atual (ou depois do mês de início, se ele for mais longe). */
export function limiteDosRecorrentes(mesAtual: string, inicio: string = mesAtual): string {
  let m = inicio > mesAtual ? inicio : mesAtual;
  for (let i = 0; i < MESES_A_FRENTE; i++) m = mesSeguinte(m);
  return m;
}

/** Os meses que faltam criar: do primeiro (ou do seguinte ao último criado) até o limite. */
export function mesesAGerar(
  r: Pick<Recorrente, "ativo" | "inicio_mes" | "gerado_ate">,
  mesAtual: string,
): string[] {
  if (!r.ativo) return [];
  const limite = limiteDosRecorrentes(mesAtual, r.inicio_mes);
  const meses: string[] = [];
  for (
    let m = r.gerado_ate ? mesSeguinte(r.gerado_ate) : r.inicio_mes;
    m <= limite && meses.length < 40;
    m = mesSeguinte(m)
  )
    meses.push(m);
  return meses;
}

/** A data do lançamento num mês: o dia escolhido, ou o último dia nos meses mais curtos (31 em novembro = 30). */
export const dataDoRecorrente = (mes: string, dia: number): string => diaNoMes(mes, dia);
