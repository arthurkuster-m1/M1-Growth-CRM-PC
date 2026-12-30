import {
  dentroDoHorario,
  minutosAteResponder,
  type HorarioDeAtendimento,
} from "@/lib/dashboards/atendimento";
import { media, mediana } from "@/lib/dashboards/business";
import { classificarResultado } from "@/lib/dashboards/prospeccao";
import { chaveDoDia, partesNoFuso } from "@/lib/inicio/datas";

/**
 * AS CONTAS DO DASHBOARD COMERCIAL — puras (sem banco). A rota lê o CRM e entrega, para cada lead, os
 * fatos dele; aqui eles viram a JORNADA (chegou → abordado → respondeu → agendou → compareceu →
 * comprou) e os números da gestão.
 *
 * Regras:
 *  - A conta é por SAFRA: os leads que CHEGARAM no período, e até onde cada um foi (até hoje).
 *  - Tentativa = ação registrada (ligação, mensagem, e-mail) ou mensagem/ligação feita pelo CRM. Várias
 *    mensagens no mesmo dia são UMA tentativa, e a mensagem que também foi registrada à mão não conta 2×.
 *  - Quem foi mais longe passou pelas etapas de antes (quem compareceu respondeu). A exceção é o
 *    comparecimento: venda sem reunião não vira reunião.
 *  - PERDIDO = marcado como perdido. PARADO = em aberto, sem nada marcado e sem nenhum movimento há
 *    `DIAS_PARA_PARADO` dias. Os dois somam o dinheiro na mesa. Quem ainda anda fica em "ainda em jogo".
 *  - Desqualificado não é dinheiro perdido: não era cliente.
 */
export const DIAS_PARA_PARADO = 7;
/** Menos tentativas do que isto sem resposta é desistir cedo. */
export const TENTATIVAS_RECOMENDADAS = 5;
/** A mensagem que FEZ o lead nascer é gravada um pouco antes dele. */
export const FOLGA_DA_CHEGADA_MS = 15 * 60_000;

const DIA_MS = 86_400_000;

export type CanalDoToque = "ligacao" | "whatsapp" | "email";
export const ROTULO_DO_CANAL: Record<CanalDoToque, string> = {
  ligacao: "Ligação",
  whatsapp: "WhatsApp / mensagem",
  email: "E-mail",
};

/** Uma vez que a empresa procurou o lead. */
export interface Toque {
  quando: number;
  canal: CanalDoToque;
  /** `acao` = registrada à mão; `sistema` = mensagem ou ligação que saiu pelo CRM. */
  fonte: "acao" | "sistema";
  /** Mandado por automação ou pela IA, e não por uma pessoa. */
  automatico: boolean;
  /** A ação registrada diz que a pessoa atendeu/respondeu. */
  contato: boolean;
}

export type SituacaoDaReuniao = "pending" | "confirmed" | "cancelled" | "completed" | "no_show";
export interface Reuniao {
  inicio: number;
  fim: number;
  status: SituacaoDaReuniao;
}

/** O que a linha do tempo e a mudança de etapa provam, além das mensagens e da agenda. */
export type Prova = "abordado" | "respondeu" | "agendou" | "compareceu" | "faltou";

export interface FatosDoLead {
  id: string;
  contatoId: string | null;
  chegou: number;
  status: "open" | "won" | "lost";
  desqualificado: boolean;
  /** Valor da oportunidade em reais; 0 = não informado. */
  valor: number;
  motivo: string | null;
  responsavelId: string | null;
  campanhaId: string | null;
  proximaAcao: string;
  /** `AAAA-MM-DD`. */
  proximaAcaoEm: string | null;
  toques: Toque[];
  /** Mensagens que o lead mandou. */
  entradas: number[];
  reunioes: Reuniao[];
  provas: Array<{ prova: Prova; quando: number }>;
}

export const PONTOS_DE_PERDA = [
  "sem_abordagem",
  "sem_resposta",
  "sem_agendar",
  "sem_comparecer",
  "sem_comprar",
] as const;
export type PontoDePerda = (typeof PONTOS_DE_PERDA)[number];

export type Situacao = "ganho" | "perdido" | "desqualificado" | "parado" | "andamento";
export type DesfechoDaReuniao = "compareceu" | "faltou" | "cancelou" | "marcada" | "sem_desfecho";

export interface Jornada {
  id: string;
  contatoId: string | null;
  dia: string;
  chegou: number;
  responsavelId: string | null;
  campanhaId: string | null;
  situacao: Situacao;
  motivo: string | null;
  valor: number;
  abordado: boolean;
  /** Minutos até a 1ª abordagem, pelo relógio do horário de atendimento. */
  minutosAteAbordar: number | null;
  /** O mesmo tempo no relógio corrido (noite e fim de semana contam). */
  minutosCorridosAteAbordar: number | null;
  /** Até a 1ª abordagem feita por uma PESSOA (sem automação nem IA), no horário de atendimento. */
  minutosAtePessoa: number | null;
  respondeu: boolean;
  /** O lead escreveu antes de qualquer abordagem. */
  escreveuPrimeiro: boolean;
  /** Minutos entre chegar e a 1ª resposta do lead (corrido); `null` se nasceu de uma mensagem dele. */
  minutosAteResposta: number | null;
  tentativas: number;
  /** Quantas tentativas levou até responder; `null` se não respondeu ou se escreveu primeiro. */
  tentativasAteResponder: number | null;
  /** As tentativas válidas, em ordem. */
  toques: Toque[];
  respondeuEm: number | null;
  agendou: boolean;
  compareceu: boolean;
  /** Faltou a pelo menos uma reunião (mesmo que depois tenha vindo). */
  faltouAlgumaVez: boolean;
  desfecho: DesfechoDaReuniao | null;
  comprou: boolean;
  /** Onde o lead parou; `null` para quem comprou ou não era cliente. */
  ponto: PontoDePerda | null;
  ultimoMovimento: number;
  /** O lead falou por último e ninguém voltou. */
  esperandoRetorno: boolean;
  semProximoPasso: boolean;
  proximoPassoVencido: boolean;
}

export interface Contexto {
  agora: number;
  hoje: string;
  fuso: string;
  horario: HorarioDeAtendimento;
}

/**
 * As tentativas que valem: em ordem, sem repetir. No mesmo dia e canal, o que saiu pelo CRM conta uma
 * vez só, e não conta se alguém já registrou aquela ação à mão.
 */
export function tentativasValidas(toques: readonly Toque[], fuso: string): Toque[] {
  const ordenados = [...toques].sort((a, b) => a.quando - b.quando);
  const chave = (t: Toque) => `${chaveDoDia(new Date(t.quando), fuso)}|${t.canal}`;
  const registrados = new Set(ordenados.filter((t) => t.fonte === "acao").map(chave));
  const primeiroDoSistema = new Map<string, Toque>();
  for (const t of ordenados) {
    if (t.fonte === "sistema" && !primeiroDoSistema.has(chave(t)))
      primeiroDoSistema.set(chave(t), t);
  }
  const jaAjustados = new Set<string>();
  const saida: Toque[] = [];
  for (const t of ordenados) {
    const k = chave(t);
    if (t.fonte === "acao") {
      // Registrada depois, no mesmo dia: vale a hora em que a mensagem saiu de verdade.
      const real = primeiroDoSistema.get(k);
      const ajustar = !jaAjustados.has(k) && real && real.quando < t.quando;
      jaAjustados.add(k);
      saida.push(ajustar ? { ...t, quando: real.quando, automatico: real.automatico } : t);
    } else if (!registrados.has(k) && primeiroDoSistema.get(k) === t) saida.push(t);
  }
  return saida.sort((a, b) => a.quando - b.quando);
}

const menor = (v: readonly number[]): number | null => (v.length > 0 ? Math.min(...v) : null);

function desfechoDaReuniao(
  f: FatosDoLead,
  compareceu: boolean,
  faltou: boolean,
  agendou: boolean,
  agora: number,
): DesfechoDaReuniao | null {
  if (!agendou) return null;
  if (compareceu) return "compareceu";
  const abertas = f.reunioes.filter((r) => r.status === "pending" || r.status === "confirmed");
  if (abertas.some((r) => r.fim >= agora)) return "marcada";
  if (faltou) return "faltou";
  if (abertas.length > 0) return "sem_desfecho";
  if (f.reunioes.some((r) => r.status === "cancelled")) return "cancelou";
  // Só a etapa do funil diz que agendou: não há data para saber se já passou.
  return f.status === "open" ? "marcada" : "sem_desfecho";
}

export function montarJornada(f: FatosDoLead, c: Contexto): Jornada {
  const inicio = f.chegou - FOLGA_DA_CHEGADA_MS;
  const toques = tentativasValidas(
    f.toques.filter((t) => t.quando >= inicio),
    c.fuso,
  );
  const entradas = f.entradas.filter((t) => t >= inicio);
  const provas = f.provas.filter((p) => p.quando >= inicio);
  const provou = (p: Prova) => provas.some((x) => x.prova === p);
  const quandoProvou = (p: Prova) =>
    menor(provas.filter((x) => x.prova === p).map((x) => x.quando));

  const comprou = f.status === "won";
  const compareceu = provou("compareceu") || f.reunioes.some((r) => r.status === "completed");
  const faltou = provou("faltou") || f.reunioes.some((r) => r.status === "no_show");
  const agendou = compareceu || faltou || provou("agendou") || f.reunioes.length > 0;

  // A 1ª resposta com hora conhecida: mensagem do lead ou ação que diz que ele atendeu.
  const primeiraEntrada = menor(entradas);
  // A hora da ação é a do registro (a tentativa pode ter sido ajustada para a hora do envio).
  const primeiroContato = menor([
    ...f.toques.filter((t) => t.contato && t.quando >= inicio).map((t) => t.quando),
    ...entradas,
  ]);
  const respondeuEm = primeiroContato ?? quandoProvou("respondeu");
  const respondeu = respondeuEm !== null || agendou || comprou;

  const primeiroToque = toques[0]?.quando ?? null;
  const abordadoEm = primeiroToque ?? quandoProvou("abordado");
  const abordado = abordadoEm !== null || respondeu;
  const escreveuPrimeiro =
    primeiraEntrada !== null && (primeiroToque === null || primeiraEntrada < primeiroToque);
  const ateHorario = (quando: number | null) =>
    quando === null
      ? null
      : minutosAteResponder(new Date(f.chegou), new Date(quando), c.horario, c.fuso);
  const primeiraPessoa = toques.find((t) => !t.automatico)?.quando ?? null;

  const ultimaSaida = Math.max(0, ...toques.map((t) => t.quando), ...f.toques.map((t) => t.quando));
  const ultimaEntrada = Math.max(0, ...entradas);
  const passadas = [...provas.map((p) => p.quando), ...f.reunioes.map((r) => r.fim)].filter(
    (t) => t <= c.agora,
  );
  const ultimoMovimento = Math.max(f.chegou, ultimaSaida, ultimaEntrada, ...passadas);

  const desfecho = desfechoDaReuniao(f, compareceu, faltou, agendou, c.agora);
  const combinado =
    f.reunioes.some(
      (r) => (r.status === "pending" || r.status === "confirmed") && r.fim >= c.agora,
    ) ||
    (f.proximaAcaoEm !== null && f.proximaAcaoEm >= c.hoje);
  const situacao: Situacao = comprou
    ? "ganho"
    : f.desqualificado
      ? "desqualificado"
      : f.status === "lost"
        ? "perdido"
        : !combinado && c.agora - ultimoMovimento > DIAS_PARA_PARADO * DIA_MS
          ? "parado"
          : "andamento";
  const ponto: PontoDePerda | null =
    situacao === "ganho" || situacao === "desqualificado"
      ? null
      : compareceu
        ? "sem_comprar"
        : agendou
          ? "sem_comparecer"
          : respondeu
            ? "sem_agendar"
            : abordado
              ? "sem_resposta"
              : "sem_abordagem";
  const aberto = f.status === "open" && !f.desqualificado;

  return {
    id: f.id,
    contatoId: f.contatoId,
    dia: chaveDoDia(new Date(f.chegou), c.fuso),
    chegou: f.chegou,
    responsavelId: f.responsavelId,
    campanhaId: f.campanhaId,
    situacao,
    motivo: f.motivo,
    valor: f.valor,
    abordado,
    minutosAteAbordar: ateHorario(primeiroToque),
    minutosCorridosAteAbordar:
      primeiroToque === null ? null : Math.max(0, (primeiroToque - f.chegou) / 60_000),
    minutosAtePessoa: ateHorario(primeiraPessoa),
    respondeu,
    escreveuPrimeiro,
    // Nasceu de uma mensagem dele: não houve cadastro para medir a espera.
    minutosAteResposta:
      primeiroContato === null || primeiroContato <= f.chegou
        ? null
        : (primeiroContato - f.chegou) / 60_000,
    tentativas: toques.length,
    tentativasAteResponder:
      primeiroContato === null || escreveuPrimeiro
        ? null
        : Math.max(1, toques.filter((t) => t.quando <= primeiroContato).length),
    toques,
    respondeuEm: primeiroContato,
    agendou,
    compareceu,
    faltouAlgumaVez: faltou,
    desfecho,
    comprou,
    ponto,
    ultimoMovimento,
    esperandoRetorno: aberto && ultimaEntrada > ultimaSaida,
    semProximoPasso: aberto && f.proximaAcao.trim() === "" && !combinado,
    proximoPassoVencido: aberto && f.proximaAcaoEm !== null && f.proximaAcaoEm < c.hoje,
  };
}

const pct = (n: number, d: number): number | null => (d > 0 ? (n / d) * 100 : null);
const centavos = (v: number) => Math.round(v * 100) / 100;
const contar = <T>(l: readonly T[], f: (x: T) => boolean) =>
  l.reduce((n, x) => (f(x) ? n + 1 : n), 0);
const numeros = (l: ReadonlyArray<number | null>) => l.filter((x): x is number => x !== null);

/** O valor de um lead na conta do dinheiro na mesa: o da oportunidade ou, sem ele, o valor de uma venda. */
export const valorDoLead = (
  j: Pick<Jornada, "valor">,
  valorDaVenda: number | null,
): number | null => (j.valor > 0 ? j.valor : valorDaVenda);

export interface ResumoComercial {
  leads: number;
  abordados: number;
  responderam: number;
  agendaram: number;
  compareceram: number;
  /** Faltaram e ainda não vieram depois. */
  faltaram: number;
  cancelaram: number;
  marcadas: number;
  semDesfecho: number;
  vendas: number;
  vendasComReuniao: number;
  valorVendido: number;
  perdidos: number;
  parados: number;
  andamento: number;
  desqualificados: number;
  tempoAteAbordar: number | null;
  tempoAteAbordarMedio: number | null;
  tempoCorridoAteAbordar: number | null;
  tempoAtePessoa: number | null;
  /** Dos leads com abordagem medida, quantos em até 5 minutos, em %. */
  abordadosEm5min: number | null;
  tempoAteResposta: number | null;
  tempoAteRespostaMedio: number | null;
  tentativas: number;
  tentativasPorLead: number | null;
  taxaDeAbordagem: number | null;
  /** Responderam ÷ abordados. */
  taxaDeResposta: number | null;
  /** Agendaram ÷ responderam. */
  taxaDeAgendamento: number | null;
  /** Agendaram ÷ leads. */
  agendamentoDoTotal: number | null;
  /** Compareceram ÷ (compareceram + faltaram). */
  taxaDeComparecimento: number | null;
  taxaDeNoShow: number | null;
  /** Compraram depois da reunião ÷ compareceram. */
  taxaDeFechamento: number | null;
  /** Vendas ÷ leads. */
  taxaDeVenda: number | null;
  /** Valor de quem foi perdido ou está parado; `null` quando não há valor para usar. */
  dinheiroNaMesa: number | null;
}

export function resumirComercial(
  lista: readonly Jornada[],
  valorDaVenda: number | null,
): ResumoComercial {
  const leads = lista.length;
  const abordados = contar(lista, (j) => j.abordado);
  const responderam = contar(lista, (j) => j.respondeu);
  const agendaram = contar(lista, (j) => j.agendou);
  const compareceram = contar(lista, (j) => j.compareceu);
  const faltaram = contar(lista, (j) => j.desfecho === "faltou");
  const vendas = lista.filter((j) => j.comprou);
  const vendasComReuniao = contar(vendas, (j) => j.compareceu);
  const abordar = numeros(lista.map((j) => j.minutosAteAbordar));
  const resposta = numeros(lista.map((j) => j.minutosAteResposta));
  const tentativas = lista.reduce((s, j) => s + j.tentativas, 0);
  const comTentativa = contar(lista, (j) => j.tentativas > 0);
  const foraDaMesa = lista.filter((j) => j.situacao === "perdido" || j.situacao === "parado");
  return {
    leads,
    abordados,
    responderam,
    agendaram,
    compareceram,
    faltaram,
    cancelaram: contar(lista, (j) => j.desfecho === "cancelou"),
    marcadas: contar(lista, (j) => j.desfecho === "marcada"),
    semDesfecho: contar(lista, (j) => j.desfecho === "sem_desfecho"),
    vendas: vendas.length,
    vendasComReuniao,
    valorVendido: centavos(vendas.reduce((s, j) => s + j.valor, 0)),
    perdidos: contar(lista, (j) => j.situacao === "perdido"),
    parados: contar(lista, (j) => j.situacao === "parado"),
    andamento: contar(lista, (j) => j.situacao === "andamento"),
    desqualificados: contar(lista, (j) => j.situacao === "desqualificado"),
    tempoAteAbordar: mediana(abordar),
    tempoAteAbordarMedio: media(abordar),
    tempoCorridoAteAbordar: mediana(numeros(lista.map((j) => j.minutosCorridosAteAbordar))),
    tempoAtePessoa: mediana(numeros(lista.map((j) => j.minutosAtePessoa))),
    abordadosEm5min: pct(
      contar(abordar, (m) => m <= 5),
      abordar.length,
    ),
    tempoAteResposta: mediana(resposta),
    tempoAteRespostaMedio: media(resposta),
    tentativas,
    tentativasPorLead: comTentativa > 0 ? tentativas / comTentativa : null,
    taxaDeAbordagem: pct(abordados, leads),
    taxaDeResposta: pct(responderam, abordados),
    taxaDeAgendamento: pct(agendaram, responderam),
    agendamentoDoTotal: pct(agendaram, leads),
    taxaDeComparecimento: pct(compareceram, compareceram + faltaram),
    taxaDeNoShow: pct(faltaram, compareceram + faltaram),
    taxaDeFechamento: pct(vendasComReuniao, compareceram),
    taxaDeVenda: pct(vendas.length, leads),
    dinheiroNaMesa: somarValores(foraDaMesa, valorDaVenda),
  };
}

/** Soma o valor dos leads; `null` só quando há leads e nenhum tem valor conhecido. */
function somarValores(lista: readonly Jornada[], valorDaVenda: number | null): number | null {
  if (lista.length === 0) return 0;
  const valores = numeros(lista.map((j) => valorDoLead(j, valorDaVenda)));
  return valores.length === 0 ? null : centavos(valores.reduce((s, v) => s + v, 0));
}

export interface LinhaDePerda {
  ponto: PontoDePerda;
  perdidos: number;
  parados: number;
  emJogo: number;
  /** Perdidos + parados, em reais. */
  valorPerdido: number | null;
  valorEmJogo: number | null;
  /**
   * Quanto disso viraria venda se estes leads passassem da etapa e comprassem na mesma proporção dos que
   * passaram. `null` sem venda para medir.
   */
  estimativa: number | null;
  /** A proporção usada na estimativa, em %. */
  chance: number | null;
}

/** ONDE O DINHEIRO FICA: em que ponto cada lead parou e quanto ele valia. */
export function perdasPorEtapa(
  lista: readonly Jornada[],
  valorDaVenda: number | null,
): LinhaDePerda[] {
  const passou: Record<PontoDePerda, (j: Jornada) => boolean> = {
    sem_abordagem: (j) => j.abordado,
    sem_resposta: (j) => j.respondeu,
    sem_agendar: (j) => j.agendou,
    sem_comparecer: (j) => j.compareceu,
    sem_comprar: (j) => j.compareceu,
  };
  return PONTOS_DE_PERDA.map((ponto) => {
    const aqui = lista.filter((j) => j.ponto === ponto);
    const fora = aqui.filter((j) => j.situacao !== "andamento");
    const valorPerdido = somarValores(fora, valorDaVenda);
    const passaram = lista.filter(passou[ponto]);
    const compraram = contar(passaram, (j) => j.comprou);
    const chance = compraram > 0 ? pct(compraram, passaram.length) : null;
    return {
      ponto,
      perdidos: contar(aqui, (j) => j.situacao === "perdido"),
      parados: contar(aqui, (j) => j.situacao === "parado"),
      emJogo: contar(aqui, (j) => j.situacao === "andamento"),
      valorPerdido,
      valorEmJogo: somarValores(
        aqui.filter((j) => j.situacao === "andamento"),
        valorDaVenda,
      ),
      estimativa:
        chance === null || valorPerdido === null ? null : centavos((valorPerdido * chance) / 100),
      chance,
    };
  });
}

export interface FaixaDeTempo {
  id: string;
  rotulo: string;
  leads: number;
  responderam: number;
  agendaram: number;
  vendas: number;
}

const FAIXAS_DE_ABORDAGEM: ReadonlyArray<{ id: string; rotulo: string; ate: number }> = [
  { id: "5min", rotulo: "Até 5 min", ate: 5 },
  { id: "15min", rotulo: "5 a 15 min", ate: 15 },
  { id: "1h", rotulo: "15 min a 1 h", ate: 60 },
  { id: "4h", rotulo: "1 a 4 h", ate: 240 },
  { id: "24h", rotulo: "4 a 24 h", ate: 1440 },
  { id: "mais", rotulo: "Mais de 24 h", ate: Infinity },
];

const FAIXAS_DE_RESPOSTA: ReadonlyArray<{ id: string; rotulo: string; ate: number }> = [
  { id: "15min", rotulo: "Até 15 min", ate: 15 },
  { id: "1h", rotulo: "15 min a 1 h", ate: 60 },
  { id: "6h", rotulo: "1 a 6 h", ate: 360 },
  { id: "24h", rotulo: "6 a 24 h", ate: 1440 },
  { id: "3d", rotulo: "1 a 3 dias", ate: 4320 },
  { id: "mais", rotulo: "Mais de 3 dias", ate: Infinity },
];

function repartir(
  lista: readonly Jornada[],
  faixas: typeof FAIXAS_DE_ABORDAGEM,
  minutos: (j: Jornada) => number | null,
): FaixaDeTempo[] {
  return faixas.map((f, i) => {
    const desde = i === 0 ? -1 : faixas[i - 1]!.ate;
    const da = lista.filter((j) => {
      const m = minutos(j);
      return m !== null && m > desde && m <= f.ate;
    });
    return {
      id: f.id,
      rotulo: f.rotulo,
      leads: da.length,
      responderam: contar(da, (j) => j.respondeu),
      agendaram: contar(da, (j) => j.agendou),
      vendas: contar(da, (j) => j.comprou),
    };
  });
}

/** A velocidade da 1ª abordagem e o que ela rende: quem escreveu primeiro não entra (já ia responder). */
export const faixasDeAbordagem = (lista: readonly Jornada[]): FaixaDeTempo[] =>
  repartir(
    lista.filter((j) => !j.escreveuPrimeiro),
    FAIXAS_DE_ABORDAGEM,
    (j) => j.minutosAteAbordar,
  );
export const faixasDeResposta = (lista: readonly Jornada[]): FaixaDeTempo[] =>
  repartir(lista, FAIXAS_DE_RESPOSTA, (j) => j.minutosAteResposta);

export interface LinhaDeTentativa {
  /** 1, 2, 3… A última junta "ou mais". */
  numero: number;
  ouMais: boolean;
  /** Leads que receberam pelo menos esta tentativa ainda sem ter respondido. */
  receberam: number;
  /** Responderam logo depois desta tentativa. */
  responderam: number;
  /** Não responderam e não receberam a próxima. */
  pararam: number;
}

/** Em qual tentativa o lead responde, e em qual a equipe para de tentar. */
export function porTentativa(lista: readonly Jornada[], maximo = 6): LinhaDeTentativa[] {
  const medidos = lista.filter(
    (j) => j.tentativas > 0 && !j.escreveuPrimeiro && (j.tentativasAteResponder || !j.respondeu),
  );
  return Array.from({ length: maximo }, (_, i) => {
    const n = i + 1;
    const ouMais = n === maximo;
    const bate = (x: number) => (ouMais ? x >= n : x === n);
    return {
      numero: n,
      ouMais,
      receberam: contar(medidos, (j) => (j.tentativasAteResponder ?? j.tentativas) >= n),
      responderam: contar(
        medidos,
        (j) => j.tentativasAteResponder !== null && bate(j.tentativasAteResponder),
      ),
      pararam: contar(medidos, (j) => j.tentativasAteResponder === null && bate(j.tentativas)),
    };
  });
}

export interface LinhaDeCanal {
  canal: CanalDoToque;
  tentativas: number;
  leads: number;
  /** Leads cuja 1ª resposta veio logo depois de uma tentativa neste canal. */
  responderam: number;
}

/** A tentativa que gerou a 1ª resposta: a última antes dela (ou a própria ação que diz "atendeu"). */
const queGerouResposta = (j: Jornada): Toque | null =>
  j.respondeuEm === null || j.escreveuPrimeiro
    ? null
    : (j.toques.filter((t) => t.quando <= j.respondeuEm!).at(-1) ?? null);

/** Só o que veio ANTES da resposta é tentativa de conseguir contato; depois é conversa. */
const antesDaResposta = (j: Jornada): Toque[] =>
  j.escreveuPrimeiro
    ? []
    : j.toques.filter((t) => j.respondeuEm === null || t.quando <= j.respondeuEm);

export function porCanal(lista: readonly Jornada[]): LinhaDeCanal[] {
  return (Object.keys(ROTULO_DO_CANAL) as CanalDoToque[]).map((canal) => {
    let tentativas = 0;
    let leads = 0;
    let responderam = 0;
    for (const j of lista) {
      const n = contar(antesDaResposta(j), (t) => t.canal === canal);
      tentativas += n;
      if (n > 0) leads += 1;
      if (queGerouResposta(j)?.canal === canal) responderam += 1;
    }
    return { canal, tentativas, leads, responderam };
  });
}

/** Em que hora do dia a tentativa consegue resposta (hora da empresa). */
export function porHora(
  lista: readonly Jornada[],
  fuso: string,
): Array<{ hora: number; tentativas: number; responderam: number }> {
  const horas = Array.from({ length: 24 }, (_, hora) => ({ hora, tentativas: 0, responderam: 0 }));
  for (const j of lista) {
    for (const t of antesDaResposta(j)) {
      horas[partesNoFuso(new Date(t.quando), fuso).hora]!.tentativas += 1;
    }
    const gerou = queGerouResposta(j);
    if (gerou) horas[partesNoFuso(new Date(gerou.quando), fuso).hora]!.responderam += 1;
  }
  return horas;
}

export function chegadasForaDoHorario(lista: readonly Jornada[], c: Contexto): number {
  return contar(lista, (j) => !dentroDoHorario(new Date(j.chegou), c.horario, c.fuso));
}

/** Sem resposta, já largados, com menos tentativas do que o recomendado. */
export const desistimosCedo = (lista: readonly Jornada[]): number =>
  contar(
    lista,
    (j) =>
      j.ponto === "sem_resposta" &&
      j.situacao !== "andamento" &&
      j.tentativas < TENTATIVAS_RECOMENDADAS,
  );

export const MOTIVOS_DE_RESGATE = [
  "sem_abordagem",
  "esperando_retorno",
  "faltou",
  "sem_fechar",
  "sem_resposta",
] as const;
export type MotivoDeResgate = (typeof MOTIVOS_DE_RESGATE)[number];

/**
 * Quem precisa de uma ação AGORA, e por quê (`null` = ninguém precisa mexer hoje). A ordem é a da
 * urgência: quem nunca foi chamado, quem está esperando resposta, quem faltou, quem veio e não comprou, e
 * quem ainda merece outra tentativa.
 */
export function motivoDeResgate(j: Jornada, c: Contexto): MotivoDeResgate | null {
  if (j.situacao !== "andamento" && j.situacao !== "parado") return null;
  if (j.desfecho === "marcada" && !j.esperandoRetorno) return null;
  const horasParado = (c.agora - j.ultimoMovimento) / 3_600_000;
  if (j.ponto === "sem_abordagem") return "sem_abordagem";
  if (j.esperandoRetorno) return "esperando_retorno";
  if (j.desfecho === "faltou" || j.desfecho === "cancelou") return "faltou";
  if (j.compareceu && horasParado >= 48) return "sem_fechar";
  if (j.ponto === "sem_resposta" && j.tentativas < TENTATIVAS_RECOMENDADAS && horasParado >= 24) {
    return "sem_resposta";
  }
  return null;
}

/** O que uma etapa do funil prova pelo NOME dela, para quem move o card à mão sem usar a agenda. */
export function provaDaEtapa(nome: string): Prova | null {
  const n = nome
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
  if (/no.?show|faltou|nao compareceu/.test(n)) return "faltou";
  if (
    /compareceu/.test(n) ||
    /(reuniao|call|visita|consulta|demonstracao).*(realizada|feita)/.test(n)
  )
    return "compareceu";
  if (/agendad|reuniao marcada|agendamento/.test(n)) return "agendou";
  if (/negocia|decisor|propost/.test(n) || n === "contato" || n === "respondeu") return "respondeu";
  if (/^abordag|abordado|em contato|tentativa/.test(n)) return "abordado";
  return null;
}

/** Uma atividade da linha do tempo → tentativa e/ou prova. */
export function lerAtividade(a: {
  type: string;
  payload: Record<string, unknown> | null;
  quando: number;
}): { toque: Toque | null; prova: Prova | null } {
  const nada = { toque: null, prova: null };
  const toque = (
    canal: CanalDoToque,
    fonte: Toque["fonte"],
    contato: boolean,
    automatico = false,
  ) => ({ toque: { quando: a.quando, canal, fonte, contato, automatico }, prova: null });
  if (a.type === "appointment_scheduled") return { toque: null, prova: "agendou" };
  if (a.type === "appointment_completed") return { toque: null, prova: "compareceu" };
  if (a.type === "appointment_no_show") return { toque: null, prova: "faltou" };
  if (a.type === "voice_call") return toque("ligacao", "sistema", true);
  if (a.type === "voice_call_unanswered") return toque("ligacao", "sistema", false);
  if (a.type !== "note") return nada;
  const acao = typeof a.payload?.acao === "string" ? a.payload.acao : "";
  const resultado = typeof a.payload?.resultado === "string" ? a.payload.resultado : "";
  const { contato } = classificarResultado(resultado);
  if (acao === "ligacao" || acao === "nao_atendeu") return toque("ligacao", "acao", contato);
  if (acao === "mensagem") return toque("whatsapp", "acao", contato);
  if (acao === "email") return toque("email", "acao", contato);
  if (acao === "disparo_enviado") return toque("whatsapp", "sistema", false, true);
  if (acao === "reuniao") return { toque: null, prova: "compareceu" };
  if (acao === "no_show") return { toque: null, prova: "faltou" };
  if (acao === "remarcou") return { toque: null, prova: "agendou" };
  if (acao === "proposta") return { toque: null, prova: "respondeu" };
  return nada;
}

/** A média de uma venda, para dar valor a quem não tem: a escolhida pela empresa, as vendas ou os leads. */
export function valorDeReferencia(
  escolhido: number | null,
  vendas: readonly number[],
  leads: readonly number[],
): { valor: number | null; origem: "escolhido" | "vendas" | "leads" | null } {
  if (escolhido !== null && escolhido > 0) return { valor: escolhido, origem: "escolhido" };
  const daVenda = media(vendas.filter((v) => v > 0));
  if (daVenda !== null) return { valor: centavos(daVenda), origem: "vendas" };
  const doLead = media(leads.filter((v) => v > 0));
  if (doLead !== null) return { valor: centavos(doLead), origem: "leads" };
  return { valor: null, origem: null };
}

/** `organizations.settings.dashboards.valor_da_venda_cents` → reais. Nunca lança. */
export function lerValorEscolhido(settings: unknown): number | null {
  const v = (settings as { dashboards?: { valor_da_venda_cents?: unknown } } | null)?.dashboards
    ?.valor_da_venda_cents;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v / 100 : null;
}
