import type { FechamentoDoDashboard } from "@/components/dashboards/FechamentoDoPeriodo";
import type {
  FaixaDeTempo,
  LinhaDeCanal,
  LinhaDePerda,
  LinhaDeTentativa,
  MotivoDeResgate,
  ResumoComercial,
} from "@/lib/dashboards/comercial";
import type { NumerosDoFollowup } from "@/lib/dashboards/comercial-diagnostico";

export type LinhaDeGrupo = ResumoComercial & {
  id: string;
  nome: string;
  vendasFechadas: number;
  faturado: number;
};

export interface LeadParaResgatar {
  motivo: MotivoDeResgate;
  leadId: string;
  contatoId: string | null;
  nome: string;
  responsavel: string;
  tentativas: number;
  horasParado: number;
  valor: number | null;
}

/** O que a rota `/api/v1/dashboards/comercial` devolve. */
export interface DadosDoComercial {
  de: string;
  ate: string;
  cortado: boolean;
  foraDaOrigem: number;
  valorDaVenda: {
    valor: number | null;
    origem: "escolhido" | "vendas" | "leads" | null;
    podeEditar: boolean;
  };
  atual: ResumoComercial;
  anterior: ResumoComercial;
  dias: Array<{
    data: string;
    leads: number;
    abordados: number;
    responderam: number;
    agendaram: number;
    compareceram: number;
    tentativas: number;
    vendas: number;
    faturado: number;
  }>;
  perdas: LinhaDePerda[];
  faixasDeAbordagem: FaixaDeTempo[];
  faixasDeResposta: FaixaDeTempo[];
  porTentativa: LinhaDeTentativa[];
  porCanal: LinhaDeCanal[];
  porHora: Array<{ hora: number; tentativas: number; responderam: number }>;
  followup: NumerosDoFollowup;
  motivos: Array<{ motivo: string; leads: number; valor: number | null }>;
  equipe: LinhaDeGrupo[];
  campanhas: LinhaDeGrupo[];
  vendas: {
    fechamento: FechamentoDoDashboard;
    anterior: { vendas: number; fechado: number; ticketMedio: number | null };
    cicloMediano: number | null;
    cicloMedio: number | null;
    cicloAnterior: number | null;
  };
  resgate: {
    totais: Array<{ motivo: MotivoDeResgate; leads: number }>;
    lista: LeadParaResgatar[];
  };
  catalogo: {
    campanhas: Array<{ id: string; nome: string }>;
    responsaveis: Array<{ id: string; nome: string }>;
  };
}
