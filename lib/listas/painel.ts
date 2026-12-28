/** Os números da lista de leads de uma campanha. Puro. */

export interface Abordagem {
  abordado_em: string | null;
  respondeu_em: string | null;
}

export interface PainelDaLista {
  total: number;
  abordados: number;
  faltam: number;
  responderam: number;
  hoje: number;
  /** Média dos dias, entre os últimos 7, em que houve abordagem. */
  por_dia: number;
}

/** O dia (AAAA-MM-DD) no horário de Brasília. */
const dia = (iso: string | number) =>
  new Date(new Date(iso).getTime() - 3 * 3_600_000).toISOString().slice(0, 10);

export function painelDaLista(leads: readonly Abordagem[], agora: Date): PainelDaLista {
  const hoje = dia(agora.getTime());
  const desde = dia(agora.getTime() - 6 * 86_400_000);
  const porDia = new Map<string, number>();
  let abordados = 0;
  let responderam = 0;
  for (const l of leads) {
    if (l.respondeu_em) responderam += 1;
    if (!l.abordado_em) continue;
    abordados += 1;
    const d = dia(l.abordado_em);
    if (d >= desde) porDia.set(d, (porDia.get(d) ?? 0) + 1);
  }
  const semana = [...porDia.values()].reduce((a, b) => a + b, 0);
  return {
    total: leads.length,
    abordados,
    faltam: leads.length - abordados,
    responderam,
    hoje: porDia.get(hoje) ?? 0,
    por_dia: porDia.size ? Math.round(semana / porDia.size) : 0,
  };
}
