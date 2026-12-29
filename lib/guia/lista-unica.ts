/**
 * A LISTA ÚNICA DO GUIA: as ações das três fases (`trilha.ts`) e as tarefas que o Caminho calculou para
 * esta empresa (`caminho.ts`), numa lista só, por fase e área. Funções PURAS.
 *
 * As duas falam às vezes da mesma coisa ("Scripts de vendas" e "Escrever o roteiro de venda"). Aí aparece
 * UMA linha: a do Caminho, que tem o porquê e a quantidade, no lugar da ação (que empresta a fase, a área,
 * as configurações e os botões). Se a ação já está feita ou já virou tarefa, é ela que fica.
 */
import { type Caminho, type Fonte, type GrupoDaTarefa, type TarefaDoCaminho } from "./caminho";
import { motivoForaDaLista } from "./fora-da-lista";
import { contextoDasRespostas, respondida, type RespostasDaFase0 } from "./onboarding";
import { naOrdem } from "./ordem";
import { ehMinhaTarefa } from "./plano-editado";
import { etapaDoPreparo, lugarNoPreparo } from "./preparo";
import {
  ACOES,
  AREAS_DA_FASE,
  type AcaoDaTrilha,
  type AreaDaTrilha,
  type FaseDaTrilha,
  type MotorId,
} from "./trilha";
import {
  acaoVale,
  comMotoresLigados,
  estadoDaAcao,
  proximasAcoes,
  type ContextoDaTrilha,
  type EstadoDaAcao,
} from "./trilha-calculos";

/** A tarefa do Caminho → a ação da trilha que diz a mesma coisa. */
export const MESMA_COISA: Readonly<Record<string, string>> = {
  "F2.CA.01": "F1.PO.06",
  "F2.CA.04": "F1.PO.09",
  "F2.CA.06": "F1.VE.06",
  "F2.CA.08": "F1.VE.03",
  "F2.CA.10": "F2.VE.06",
  "F2.CA.11": "F1.VE.05",
  "F2.CA.13": "F1.ON.06",
  "F2.CA.16": "F2.CS.07",
  "F2.CA.27": "F1.PO.05",
  "F2.CA.28": "F1.VE.04",
  "F2.CA.31": "F2.MO.14",
  "F2.CA.32": "F2.MO.11",
  "F2.CA.33": "F2.MO.13",
  "F2.CA.34": "F2.MO.15",
  "F2.CA.35": "F2.MO.16",
  "F2.CA.37": "F2.MO.41",
  "F2.CA.39": "F2.MO.33",
  "F2.CA.40": "F2.MO.31",
  "F2.CA.42": "F2.MO.21",
  "F2.CA.43": "F2.MO.22",
  "F2.CA.44": "F2.MO.23",
  "F2.CA.46": "F1.FI.01",
};

/** Onde mora a tarefa do Caminho que não tem ação parecida. */
const CASA_DO_GRUPO: Record<GrupoDaTarefa, readonly [FaseDaTrilha, AreaDaTrilha]> = {
  base: [1, "marketing"],
  oferta: [1, "produto"],
  anuncios: [2, "motores"],
  conhecidos: [2, "motores"],
  conteudo: [2, "motores"],
  fria: [2, "motores"],
  vendas: [1, "vendas"],
  parado: [2, "vendas"],
  clientes: [2, "cs"],
  medir: [1, "financeiro"],
  minha: [2, "vendas"],
};
const CASA_PROPRIA: Readonly<Record<string, readonly [FaseDaTrilha, AreaDaTrilha]>> = {
  "F2.CA.07": [2, "vendas"],
  "F2.CA.29": [1, "onboarding"],
  "F2.CA.47": [1, "onboarding"],
};

/** A tarefa da pessoa mora na fase da etapa em que ela a colocou. */
const CASA_DA_ETAPA: Readonly<Record<string, readonly [FaseDaTrilha, AreaDaTrilha]>> = {
  onboarding: [1, "onboarding"],
  estudos: [1, "produto"],
  "criar-oferta": [1, "produto"],
  oferta: [1, "produto"],
};

/** As calculadas para a empresa e as que a pessoa escreveu: nascem pela rota do Caminho. */
export const ehDoCaminho = (id: string): boolean => id.startsWith("F2.CA.") || ehMinhaTarefa(id);

const MOTOR_DA_FONTE: Record<Fonte["id"], MotorId> = {
  anuncios: "pago",
  conhecidos: "quente",
  conteudo: "organico",
  fria: "fria",
};

/**
 * O contexto da trilha pelas respostas. Os motores são os que a agência ligou; sem nenhum, os que o
 * Caminho mandou ligar ou manter: assim as tarefas da Aquisição acompanham o plano, e quem não tem verba
 * não vê tarefa de anúncio.
 */
export function contextoDoGuia(
  respostas: RespostasDaFase0,
  ligados: readonly MotorId[],
  caminho: Pick<Caminho, "fontes"> | null,
): ContextoDaTrilha {
  const base = contextoDasRespostas(respostas);
  if (ligados.length > 0) return comMotoresLigados(base, ligados);
  if (respondida(respostas.D9) || !caminho) return base;
  return comMotoresLigados(
    base,
    caminho.fontes.filter((f) => f.situacao !== "espera").map((f) => MOTOR_DA_FONTE[f.id]),
  );
}

export interface ItemDoGuia {
  /** O id da tarefa do Caminho ou da ação: é a chave da tarefa ligada e da ordem. */
  id: string;
  fase: FaseDaTrilha;
  area: AreaDaTrilha;
  titulo: string;
  estado: EstadoDaAcao;
  /** A tarefa calculada para esta empresa, com o porquê. */
  caminho: TarefaDoCaminho | null;
  /** A ação da trilha: ela mesma ou, numa linha do Caminho, a que diz a mesma coisa. */
  acao: AcaoDaTrilha | null;
  /** O contrato não cobre (só as do Caminho dizem isso). */
  fora: boolean;
  /** Por que saiu da lista principal (repetida, o app já faz a conta ou a pessoa tirou); `null` = está nela. */
  recolhida: string | null;
}

type Vinculos = Readonly<Record<string, { taskId: string | null; status: string | null }>>;

export interface PedidoDaLista {
  caminho: Pick<Caminho, "tarefas"> | null;
  /** Já com a situação das tarefas ligadas (`comTarefasLigadas`). */
  ctx: ContextoDaTrilha;
  feitas: ReadonlySet<string>;
  passosFeitos: ReadonlySet<string>;
  tarefas: Vinculos;
  ordem?: Readonly<Record<string, number>>;
  /** As que a pessoa tirou do plano. */
  tiradas?: readonly string[];
}

export const TIRADA = "Você tirou do plano";

const estadoDaTarefa = (v: Vinculos[string] | undefined): EstadoDaAcao =>
  !v?.taskId
    ? "nao_iniciada"
    : v.status === "done"
      ? "concluida"
      : v.status === "in_progress"
        ? "em_andamento"
        : "nao_iniciada";
const temTarefa = (v: Vinculos[string] | undefined) => !!v?.taskId && v.status !== "cancelled";

/** Tudo o que vale para a empresa, sem repetição, na ordem em que se lê. */
export function listaUnica(p: PedidoDaLista): ItemDoGuia[] {
  const { ctx, feitas, passosFeitos, tarefas } = p;
  // Tirar uma vale para a gêmea dela: a mesma coisa não volta com o outro nome.
  const tiradas = new Set(p.tiradas);
  for (const [ca, acao] of Object.entries(MESMA_COISA))
    if (tiradas.has(ca) || tiradas.has(acao)) tiradas.add(ca).add(acao);
  const estadoDa = (x: AcaoDaTrilha) => estadoDaAcao(x, ctx, feitas, passosFeitos);
  const acoes = new Map(ACOES.filter((x) => acaoVale(x, ctx)).map((x) => [x.id, x]));

  // A ação cuja tarefa gêmea do Caminho já foi concluída está feita, mesmo que o foco tenha mudado.
  const feitaPeloCaminho = new Set(
    Object.entries(MESMA_COISA).flatMap(([ca, acao]) =>
      tarefas[ca]?.taskId && tarefas[ca]?.status === "done" ? [acao] : [],
    ),
  );
  const noLugar = new Map<string, TarefaDoCaminho>();
  const soltas: TarefaDoCaminho[] = [];
  for (const t of p.caminho?.tarefas ?? []) {
    const acao = acoes.get(MESMA_COISA[t.id] ?? "");
    if (!acao) soltas.push(t);
    else if (temTarefa(tarefas[t.id])) {
      // As duas já viraram tarefa: são duas de verdade, e nenhuma some.
      if (temTarefa(tarefas[acao.id])) soltas.push(t);
      else noLugar.set(acao.id, t);
    } else if (!temTarefa(tarefas[acao.id]) && estadoDa(acao) !== "concluida")
      noLugar.set(acao.id, t);
  }

  const doCaminho = (t: TarefaDoCaminho, acao: AcaoDaTrilha | null): ItemDoGuia => {
    const [fase, area] = acao
      ? ([acao.fase, acao.area] as const)
      : (CASA_PROPRIA[t.id] ?? CASA_DA_ETAPA[t.etapaDoPlano ?? ""] ?? CASA_DO_GRUPO[t.grupo]);
    return {
      id: t.id,
      fase,
      area,
      titulo: t.titulo,
      estado: estadoDaTarefa(tarefas[t.id]),
      caminho: t,
      acao,
      fora: !t.contratada,
      recolhida: tiradas.has(t.id) ? TIRADA : null,
    };
  };
  const itens = [
    ...soltas.map((t) => doCaminho(t, null)),
    ...[...acoes.values()].map((x): ItemDoGuia => {
      const t = noLugar.get(x.id);
      if (t) return doCaminho(t, x);
      const estado = feitaPeloCaminho.has(x.id) ? "concluida" : estadoDa(x);
      return {
        id: x.id,
        fase: x.fase,
        area: x.area,
        titulo: x.titulo,
        estado,
        caminho: null,
        acao: x,
        fora: false,
        recolhida: tiradas.has(x.id)
          ? TIRADA
          : estado === "nao_iniciada" && !temTarefa(tarefas[x.id]) && !feitas.has(x.id)
            ? motivoForaDaLista(x, acoes)
            : null,
      };
    }),
  ];
  return naOrdem(itens, p.ordem);
}

export interface Progresso {
  total: number;
  concluidas: number;
  pct: number;
}

/** O que o contrato não cobre e o que saiu da lista principal não atrasam a fase. */
const conta = (i: ItemDoGuia) => !i.fora && i.recolhida === null;

export function progressoDe(itens: readonly ItemDoGuia[]): Progresso {
  const contam = itens.filter(conta);
  const concluidas = contam.filter((i) => i.estado === "concluida").length;
  return {
    total: contam.length,
    concluidas,
    pct: contam.length === 0 ? 0 : Math.round((100 * concluidas) / contam.length),
  };
}

/** A primeira fase que ainda tem o que fazer. */
export function faseEmCurso(itens: readonly ItemDoGuia[]): FaseDaTrilha {
  return (
    ([1, 2, 3] as const).find((f) =>
      itens.some((i) => i.fase === f && conta(i) && i.estado !== "concluida"),
    ) ?? 3
  );
}

/** Quantas ações das fases entram em "Fazer agora", além das que o Caminho calculou. */
const PROXIMAS = 5;

/**
 * FAZER AGORA: o preparo (onboarding, estudos e oferta), as tarefas que o Caminho calculou, o que já está em
 * andamento e os próximos passos da fase em curso. É um recorte da mesma lista, e não outra lista.
 */
export function fazerAgora(
  itens: readonly ItemDoGuia[],
  p: Pick<PedidoDaLista, "caminho" | "ctx" | "feitas" | "passosFeitos" | "ordem">,
): ItemDoGuia[] {
  const abertas = new Set(
    itens
      .filter(
        (i) =>
          !i.caminho &&
          i.recolhida === null &&
          i.estado === "nao_iniciada" &&
          etapaDoPreparo(i.id) === null,
      )
      .map((i) => i.id),
  );
  const proximas = new Set(
    proximasAcoes(faseEmCurso(itens), p.ctx, p.feitas, p.passosFeitos, Infinity)
      .filter((x) => abertas.has(x.id))
      .slice(0, PROXIMAS)
      .map((x) => x.id),
  );
  // O preparo vem primeiro; depois as do Caminho, na ordem das semanas. A ordem da pessoa vale por cima.
  const semana = new Map(p.caminho?.tarefas.map((t, i) => [t.id, i]));
  const peso = (i: ItemDoGuia) =>
    etapaDoPreparo(i.id) ? lugarNoPreparo(i.id) : 1_000 + (semana.get(i.id) ?? Infinity);
  const daVez = itens.filter(
    (i) =>
      i.recolhida === null &&
      (i.caminho || i.estado === "em_andamento" || etapaDoPreparo(i.id) || proximas.has(i.id)),
  );
  return naOrdem(
    daVez.sort((a, b) => (peso(a) === peso(b) ? 0 : peso(a) - peso(b))),
    p.ordem,
  );
}

/** Em "Fazer agora" as fases se misturam: a ordem é a do trabalho, da casa arrumada ao time. */
const AREAS_DE_AGORA: readonly AreaDaTrilha[] = [
  "onboarding",
  "produto",
  "marketing",
  "motores",
  "vendas",
  "cs",
  "financeiro",
  "gestao",
];

/** As áreas que têm alguma linha, na ordem da fase (ou na de "Fazer agora"). */
export function porArea(
  itens: readonly ItemDoGuia[],
  fase: FaseDaTrilha | null = null,
): Array<{ area: AreaDaTrilha; itens: ItemDoGuia[] }> {
  return (fase ? AREAS_DA_FASE[fase] : AREAS_DE_AGORA).flatMap((area) => {
    const daArea = itens.filter((i) => i.area === area);
    return daArea.length > 0 ? [{ area, itens: daArea }] : [];
  });
}
