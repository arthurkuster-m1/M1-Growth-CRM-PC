import { somarDias } from "@/lib/inicio/datas";
import {
  diaMes,
  domingoDaSemana,
  type ConfigDoCronograma,
  type ItemDoCronograma,
} from "@/lib/marketing/cronograma";

/** As datas de uma ação em palavras: "03/01 a 09/01", ou a semana quando não há data de início. */
export function periodoEmPalavras(
  i: Pick<ItemDoCronograma, "semana_inicio" | "semana_fim">,
  config: Pick<ConfigDoCronograma, "data_inicio">,
): string {
  if (!config.data_inicio)
    return i.semana_fim > i.semana_inicio
      ? `Semanas ${i.semana_inicio} a ${i.semana_fim}`
      : `Semana ${i.semana_inicio}`;
  const de = domingoDaSemana(config.data_inicio, i.semana_inicio);
  const ate = somarDias(domingoDaSemana(config.data_inicio, i.semana_fim), 6);
  return `${diaMes(de)} a ${diaMes(ate)}`;
}
