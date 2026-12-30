import { formatarMinutos } from "@/lib/dashboards/atendimento";
import {
  PONTOS_DE_PERDA,
  TENTATIVAS_RECOMENDADAS,
  type FaixaDeTempo,
  type LinhaDePerda,
  type PontoDePerda,
  type ResumoComercial,
} from "@/lib/dashboards/comercial";

/**
 * O QUE O GESTOR DEVERIA FAZER PRIMEIRO: lê os números do Comercial e devolve frases com o número que as
 * prova, da mais urgente para a menos. Só fala do que tem base (poucos leads não viram conclusão).
 */
export const ROTULO_DO_PONTO: Record<PontoDePerda, string> = {
  sem_abordagem: "Nunca foram abordados",
  sem_resposta: "Abordados que não responderam",
  sem_agendar: "Responderam e não agendaram",
  sem_comparecer: "Agendaram e não compareceram",
  sem_comprar: "Compareceram e não compraram",
};

/** O que costuma destravar cada etapa. */
const O_QUE_FAZER: Record<PontoDePerda, string> = {
  sem_abordagem: "Defina quem recebe cada lead e chame na hora em que ele chega.",
  sem_resposta: `Insista em dias e canais diferentes: o recomendado é chegar a ${TENTATIVAS_RECOMENDADAS} tentativas.`,
  sem_agendar: "Reveja o roteiro: quem respondeu precisa receber um convite claro com dia e hora.",
  sem_comparecer: "Confirme na véspera e uma hora antes, e remarque quem faltou no mesmo dia.",
  sem_comprar: "Combine o próximo contato ainda na reunião e retome as objeções em até 2 dias.",
};

export type AbaDoComercial =
  "geral" | "resgate" | "followup" | "agenda" | "vendas" | "dinheiro" | "equipe" | "campanhas";

export interface Aviso {
  id: string;
  tom: "critico" | "atencao" | "bom";
  titulo: string;
  texto: string;
  /** Onde ver os detalhes. */
  aba: AbaDoComercial;
}

export interface NumerosDoFollowup {
  desistimosCedo: number;
  vencidos: number;
  semProximoPasso: number;
  esperandoRetorno: number;
  foraDoHorario: number;
  escreveramPrimeiro: number;
  semRegistro: number;
}

/** Abaixo disto uma taxa não diz nada. */
const BASE_MINIMA = 5;
const inteiro = (n: number) => Math.round(n).toLocaleString("pt-BR");
const reais = (n: number) =>
  n.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const leads = (n: number) => `${inteiro(n)} ${n === 1 ? "lead" : "leads"}`;

/** A etapa em que mais dinheiro (ou, sem valor, mais gente) ficou pelo caminho. */
export function maiorVazamento(perdas: readonly LinhaDePerda[]): LinhaDePerda | null {
  const comPerda = perdas.filter((p) => p.perdidos + p.parados > 0);
  if (comPerda.length === 0) return null;
  return [...comPerda].sort(
    (a, b) =>
      (b.valorPerdido ?? 0) - (a.valorPerdido ?? 0) ||
      b.perdidos + b.parados - (a.perdidos + a.parados) ||
      PONTOS_DE_PERDA.indexOf(b.ponto) - PONTOS_DE_PERDA.indexOf(a.ponto),
  )[0]!;
}

/** A taxa de resposta de quem foi abordado rápido (até 15 min) e de quem esperou mais. */
export function rapidoContraLento(
  faixas: readonly FaixaDeTempo[],
): { rapido: number; lento: number } | null {
  const taxa = (l: readonly FaixaDeTempo[]) => {
    const n = l.reduce((s, f) => s + f.leads, 0);
    return n < BASE_MINIMA ? null : (l.reduce((s, f) => s + f.responderam, 0) / n) * 100;
  };
  const ehRapida = (f: FaixaDeTempo) => f.id === "5min" || f.id === "15min";
  const rapido = taxa(faixas.filter(ehRapida));
  const lento = taxa(faixas.filter((f) => !ehRapida(f)));
  return rapido === null || lento === null ? null : { rapido, lento };
}

export function diagnosticar(d: {
  atual: ResumoComercial;
  perdas: readonly LinhaDePerda[];
  faixasDeAbordagem: readonly FaixaDeTempo[];
  followup: NumerosDoFollowup;
}): Aviso[] {
  const { atual: a, followup: f } = d;
  if (a.leads === 0) return [];
  const avisos: Aviso[] = [];
  const por = (n: number, um: string, varios: string) => (n === 1 ? um : varios);

  const vazamento = maiorVazamento(d.perdas);
  if (vazamento) {
    const n = vazamento.perdidos + vazamento.parados;
    avisos.push({
      id: "vazamento",
      tom: "critico",
      titulo: `Maior vazamento: ${ROTULO_DO_PONTO[vazamento.ponto].toLowerCase()}`,
      texto: `${leads(n)} ${por(n, "parou", "pararam")} aqui${
        vazamento.valorPerdido ? `, somando ${reais(vazamento.valorPerdido)}` : ""
      }. ${O_QUE_FAZER[vazamento.ponto]}`,
      aba: "dinheiro",
    });
  }
  if (f.esperandoRetorno > 0) {
    avisos.push({
      id: "esperando",
      tom: "critico",
      titulo: `${leads(f.esperandoRetorno)} esperando a sua resposta`,
      texto: `${por(f.esperandoRetorno, "Ele falou", "Eles falaram")} por último e ninguém voltou. É o resgate mais fácil: comece por aqui.`,
      aba: "resgate",
    });
  }
  const semAbordagem = a.leads - a.abordados;
  if (semAbordagem > 0 && vazamento?.ponto !== "sem_abordagem") {
    avisos.push({
      id: "sem_abordagem",
      tom: "critico",
      titulo: `${leads(semAbordagem)} sem nenhuma abordagem`,
      texto: `${por(semAbordagem, "Chegou e não recebeu", "Chegaram e não receberam")} ligação nem mensagem registrada no CRM.`,
      aba: "resgate",
    });
  }
  if (a.tempoAteAbordar !== null) {
    const v = rapidoContraLento(d.faixasDeAbordagem);
    const prova =
      v && v.rapido > v.lento
        ? ` Quem foi abordado em até 15 minutos respondeu ${inteiro(v.rapido)}% das vezes; quem esperou mais, ${inteiro(v.lento)}%.`
        : "";
    if (a.tempoAteAbordar > 5) {
      avisos.push({
        id: "velocidade",
        tom: a.tempoAteAbordar > 60 ? "critico" : "atencao",
        titulo: `A primeira abordagem leva ${formatarMinutos(a.tempoAteAbordar)}`,
        texto: `O ideal é até 5 minutos, enquanto o lead ainda está com o celular na mão.${prova}`,
        aba: "followup",
      });
    } else if (a.abordados >= BASE_MINIMA) {
      avisos.push({
        id: "velocidade",
        tom: "bom",
        titulo: `Abordagem rápida: ${formatarMinutos(a.tempoAteAbordar)}`,
        texto: `A equipe chama o lead dentro dos 5 minutos ideais.${prova}`,
        aba: "followup",
      });
    }
  }
  if (f.desistimosCedo > 0) {
    avisos.push({
      id: "desistimos",
      tom: "atencao",
      titulo: `Desistimos cedo de ${leads(f.desistimosCedo)}`,
      texto: `Não ${por(f.desistimosCedo, "respondeu e recebeu", "responderam e receberam")} menos de ${TENTATIVAS_RECOMENDADAS} tentativas de contato.`,
      aba: "followup",
    });
  }
  if (
    a.taxaDeNoShow !== null &&
    a.compareceram + a.faltaram >= BASE_MINIMA &&
    a.taxaDeNoShow >= 25
  ) {
    avisos.push({
      id: "no_show",
      tom: a.taxaDeNoShow >= 40 ? "critico" : "atencao",
      titulo: `No-show de ${inteiro(a.taxaDeNoShow)}%`,
      texto: `${leads(a.faltaram)} ${por(a.faltaram, "faltou", "faltaram")} à reunião. Lembrete na véspera e uma hora antes costuma derrubar esse número.`,
      aba: "agenda",
    });
  }
  if (a.semDesfecho > 0) {
    avisos.push({
      id: "sem_desfecho",
      tom: "atencao",
      titulo: `${inteiro(a.semDesfecho)} ${por(a.semDesfecho, "reunião passou", "reuniões passaram")} sem ninguém dizer o resultado`,
      texto:
        "Marque na Agenda se a pessoa veio ou faltou. Sem isso, comparecimento e no-show ficam incompletos.",
      aba: "agenda",
    });
  }
  if (f.vencidos + f.semProximoPasso > 0) {
    const partes = [
      f.vencidos > 0 ? `${leads(f.vencidos)} com o próximo passo atrasado` : "",
      f.semProximoPasso > 0 ? `${leads(f.semProximoPasso)} sem próximo passo definido` : "",
    ].filter(Boolean);
    avisos.push({
      id: "proximo_passo",
      tom: "atencao",
      titulo: "Leads abertos sem acompanhamento em dia",
      texto: `${partes.join(" e ")}. Lead sem próximo passo é lead esquecido.`,
      aba: "followup",
    });
  }
  const peso = { critico: 0, atencao: 1, bom: 2 } as const;
  return avisos.sort((x, y) => peso[x.tom] - peso[y.tom]);
}
