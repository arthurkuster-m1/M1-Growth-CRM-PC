/** A situação de um cliente, como `GET /api/v1/agencia/resumo` a devolve. */
export interface CampanhaNoResumo {
  id: string;
  nome: string;
  investido: number;
  leads: number;
  de: string | null;
  ate: string | null;
}

export interface ClienteNoResumo {
  id: string;
  moeda: string;
  campanhas: CampanhaNoResumo[];
  avisos: number;
  automacoes: { pausadas: boolean; modoDeTeste: boolean };
}

export interface TotalDeCampanhas {
  ativas: number;
  investido: number;
  leads: number;
  /** `null` sem lead: custo por lead de zero leads não existe. */
  cpl: number | null;
}

export function totalDeCampanhas(campanhas: readonly CampanhaNoResumo[]): TotalDeCampanhas {
  const investido = campanhas.reduce((s, c) => s + c.investido, 0);
  const leads = campanhas.reduce((s, c) => s + c.leads, 0);
  return { ativas: campanhas.length, investido, leads, cpl: leads > 0 ? investido / leads : null };
}
