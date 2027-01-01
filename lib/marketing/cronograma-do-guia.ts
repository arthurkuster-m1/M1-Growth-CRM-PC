/**
 * O CRONOGRAMA LIGADO AO GUIA E ÀS TAREFAS (0754) — funções PURAS, sem o catálogo do Guia, para a tela e
 * o servidor. A linha do cronograma com tarefa não tem título, situação nem datas próprias: lê os da
 * tarefa. As metas do Guia seguem as respostas de lá até alguém trocar o valor à mão.
 */
import { chaveDoDia, somarDias } from "@/lib/inicio/datas";
import {
  FUSO_DO_CRONOGRAMA,
  MAXIMO_DE_SEMANAS,
  domingoDaSemana,
  semanaDaData,
  type ConfigDoCronograma,
  type DadosDaMeta,
  type ItemDoCronograma,
  type MetaDoCronograma,
  type StatusDoItem,
} from "@/lib/marketing/cronograma";

// ─── a linha e a tarefa dela ─────────────────────────────────────────────────────────────────

const MARCA = /Guia (F[123]\.[A-Z]{2}\.\d{2})/;
/** As notas que o rascunho antigo escrevia sozinho ("Quem: agência. No app: … Guia F1.ON.01"). */
const NOTA_AUTOMATICA = /^Quem: .*Guia F[123]\.[A-Z]{2}\.\d{2}\.?$/s;

/** De qual ação do Guia a linha veio (antes da 0754, só as notas diziam). */
export const acaoDoGuia = (i: { guia_acao_id?: string | null; notas: string }): string | null =>
  i.guia_acao_id ?? MARCA.exec(i.notas)?.[1] ?? null;

export const ehNotaAutomatica = (notas: string): boolean => NOTA_AUTOMATICA.test(notas.trim());
/** As notas que uma pessoa escreveu; as automáticas não contam. */
export const notasDaPessoa = (notas: string): string =>
  ehNotaAutomatica(notas) ? "" : notas.trim();

export interface TarefaDaLinha {
  id: string;
  title: string;
  status: string;
  due_date: string | null;
  start_date: string | null;
}

const SITUACAO_DA_TAREFA: Record<string, StatusDoItem> = {
  pending: "planejado",
  in_progress: "andamento",
  done: "concluido",
};
export const TAREFA_DA_SITUACAO: Record<StatusDoItem, "pending" | "in_progress" | "done"> = {
  planejado: "pending",
  andamento: "in_progress",
  concluido: "done",
};

const diaDe = (instante: string) => chaveDoDia(new Date(instante), FUSO_DO_CRONOGRAMA);

/** A linha como a tarefa está agora. Tarefa cancelada não conta: a linha volta a valer por si. */
export function comATarefa(
  item: ItemDoCronograma,
  tarefa: TarefaDaLinha | undefined,
  config: Pick<ConfigDoCronograma, "data_inicio">,
): ItemDoCronograma {
  if (!tarefa || tarefa.status === "cancelled") return { ...item, task_id: null };
  const fim = tarefa.due_date ? semanaDaData(config, diaDe(tarefa.due_date)) : null;
  const inicio = tarefa.start_date ? semanaDaData(config, diaDe(tarefa.start_date)) : null;
  const semana_fim = fim ?? Math.max(item.semana_fim, inicio ?? 1);
  return {
    ...item,
    task_id: tarefa.id,
    acao: tarefa.title,
    status: SITUACAO_DA_TAREFA[tarefa.status] ?? item.status,
    semana_fim,
    semana_inicio: Math.min(semana_fim, inicio ?? (fim === null ? item.semana_inicio : fim)),
  };
}

const MEIO_DIA = (dia: string) => `${dia}T12:00:00-03:00`;

/** As datas da tarefa de uma linha que ocupa estas semanas: de segunda a sexta. */
export function datasDasSemanas(
  dataInicio: string,
  semanaInicio: number,
  semanaFim: number,
): { start_date: string; due_date: string } {
  return {
    start_date: MEIO_DIA(somarDias(domingoDaSemana(dataInicio, semanaInicio), 1)),
    due_date: MEIO_DIA(somarDias(domingoDaSemana(dataInicio, semanaFim), 5)),
  };
}

/** A barra mudou de semanas: cada data da tarefa anda as mesmas semanas e guarda o dia da semana. */
export function datasDepoisDeMover(
  tarefa: Pick<TarefaDaLinha, "start_date" | "due_date">,
  antes: Pick<ItemDoCronograma, "semana_inicio" | "semana_fim">,
  depois: Pick<ItemDoCronograma, "semana_inicio" | "semana_fim">,
  dataInicio: string,
): { start_date: string; due_date: string } {
  const novas = datasDasSemanas(dataInicio, depois.semana_inicio, depois.semana_fim);
  const andar = (instante: string | null, semanas: number, senao: string) =>
    instante ? new Date(Date.parse(instante) + semanas * 7 * 86_400_000).toISOString() : senao;
  const due_date = andar(tarefa.due_date, depois.semana_fim - antes.semana_fim, novas.due_date);
  const start_date = andar(
    tarefa.start_date,
    depois.semana_inicio - antes.semana_inicio,
    novas.start_date,
  );
  return { start_date: start_date > due_date ? due_date : start_date, due_date };
}

// ─── as metas que vêm do Guia ────────────────────────────────────────────────────────────────

export const METAS_DO_GUIA = ["faturamento", "vendas", "leads", "investido", "cpl"] as const;
export type MetaDoGuia = (typeof METAS_DO_GUIA)[number];

export interface ValorDoGuia extends DadosDaMeta {
  guia_meta: MetaDoGuia;
}

export const PREFIXO_DA_META_DO_GUIA = "guia:";
/** `guia:vendas` → `vendas`: a meta que ainda não foi guardada no cronograma. */
export const metaDoId = (id: string): MetaDoGuia | null => {
  const chave = id.startsWith(PREFIXO_DA_META_DO_GUIA)
    ? id.slice(PREFIXO_DA_META_DO_GUIA.length)
    : "";
  return METAS_DO_GUIA.find((m) => m === chave) ?? null;
};

/** Uma meta guardada que mede a mesma coisa que esta do Guia, no mesmo mês. */
export const mesmaMeta = (m: MetaDoCronograma, g: ValorDoGuia): boolean =>
  !m.guia_meta &&
  m.fonte === g.fonte &&
  m.periodo === g.periodo &&
  (m.calculo === g.calculo || m.fonte === "cpl");

/**
 * As metas da tela. As guardadas que vêm do Guia leem o valor de lá (a não ser que alguém o tenha
 * trocado); com `comNovas`, as que o Guia já sabe e ninguém guardou entram também, só para a agência.
 * As tiradas da tela vêm com `oculta`: quem chama separa.
 */
export function juntarMetas(
  guardadas: readonly MetaDoCronograma[],
  doGuia: readonly ValorDoGuia[],
  comNovas: boolean,
): MetaDoCronograma[] {
  const porChave = new Map(doGuia.map((g) => [g.guia_meta, g]));
  const atuais = guardadas.map((m): MetaDoCronograma => {
    const g = m.guia_meta ? porChave.get(m.guia_meta) : doGuia.find((x) => mesmaMeta(m, x));
    if (!g) return m;
    return {
      ...m,
      valor_do_guia: g.valor_alvo,
      valor_alvo: m.guia_meta && !m.alvo_manual ? g.valor_alvo : m.valor_alvo,
    };
  });
  const novas = comNovas
    ? doGuia
        .filter((g) => !guardadas.some((m) => m.guia_meta === g.guia_meta || mesmaMeta(m, g)))
        .map((g): MetaDoCronograma => ({
          ...g,
          id: `${PREFIXO_DA_META_DO_GUIA}${g.guia_meta}`,
          ordem: METAS_DO_GUIA.indexOf(g.guia_meta),
          valor_do_guia: g.valor_alvo,
          alvo_manual: false,
          oculta: false,
          so_agencia: true,
        }))
    : [];
  return [...novas, ...atuais];
}

// ─── o que mudou no Guia ─────────────────────────────────────────────────────────────────────

export interface LinhaDoPlano {
  acaoId: string;
  /** A outra forma de dizer a mesma coisa (a ação da trilha de uma tarefa do Caminho, ou o contrário). */
  gemea: string | null;
  titulo: string;
  /** Semanas contadas de agora: 1 = esta semana. */
  semanaInicio: number;
  semanaFim: number;
  concluida: boolean;
}

export interface GrupoDoPlano {
  id: string;
  nome: string;
  /** Está no plano de agora (o foco e o que vem depois); os outros são das fases seguintes. */
  doPlano: boolean;
  linhas: LinhaDoPlano[];
}

export interface PlanoParaOCronograma {
  grupos: GrupoDoPlano[];
  /** Tudo o que ainda faz parte do Guia desta empresa (o resto saiu de lá). */
  noGuia: string[];
}

export interface ItemParaCriar extends LinhaDoPlano {
  fase: string;
  grupoId: string;
}
export interface ItemParaMudar {
  id: string;
  linha: LinhaDoPlano;
  fase: string;
  /** `reencaixa` = veio do rascunho antigo; `conclui` = o Guia já leu como feita. */
  motivo: "reencaixa" | "conclui";
  de: string;
}

export interface Comparacao {
  criar: ItemParaCriar[];
  mudar: ItemParaMudar[];
  sair: Array<{ id: string; acao: string }>;
  /** Ações criadas à mão que ainda não estão em Tarefas. */
  semTarefa: Array<{ id: string; acao: string }>;
}

/** O que falta para o cronograma ficar igual ao Guia. Só compara: quem grava é o servidor. */
export function compararComOGuia(
  plano: PlanoParaOCronograma,
  itens: readonly ItemDoCronograma[],
): Comparacao {
  const porAcao = new Map<string, ItemDoCronograma>();
  for (const i of itens) {
    const id = acaoDoGuia(i);
    // Havendo duas linhas da mesma ação, vale a que já está ligada.
    if (id && (!porAcao.has(id) || i.guia_acao_id)) porAcao.set(id, i);
  }
  const noPlano = new Set(plano.grupos.flatMap((g) => g.linhas.map((l) => l.acaoId)));
  const usados = new Set<string>();
  const r: Comparacao = { criar: [], mudar: [], sair: [], semTarefa: [] };
  for (const g of plano.grupos)
    for (const linha of g.linhas) {
      const gemea = linha.gemea && !noPlano.has(linha.gemea) ? porAcao.get(linha.gemea) : undefined;
      const item = porAcao.get(linha.acaoId) ?? gemea;
      if (!item) {
        if (!linha.concluida) r.criar.push({ ...linha, fase: g.nome, grupoId: g.id });
        continue;
      }
      usados.add(item.id);
      if (item.arquivado) continue;
      const base = { id: item.id, linha, fase: g.nome, de: item.acao };
      if (linha.concluida && item.status !== "concluido")
        r.mudar.push({ ...base, motivo: "conclui" });
      else if (!item.guia_acao_id && item.status !== "concluido")
        r.mudar.push({ ...base, motivo: "reencaixa" });
    }
  const noGuia = new Set(plano.noGuia);
  for (const i of itens) {
    if (i.arquivado || usados.has(i.id)) continue;
    const id = acaoDoGuia(i);
    if (!id) {
      if (!i.task_id && i.status !== "concluido") r.semTarefa.push({ id: i.id, acao: i.acao });
    } else if (!noGuia.has(id) && i.status === "planejado") r.sair.push({ id: i.id, acao: i.acao });
  }
  return r;
}

/** As semanas do plano (1 = agora) → as do cronograma, a partir da semana de hoje. */
export const semanasNoCronograma = (
  linha: Pick<LinhaDoPlano, "semanaInicio" | "semanaFim">,
  semanaDeHoje: number,
): { semana_inicio: number; semana_fim: number } => {
  const preso = (n: number) => Math.min(MAXIMO_DE_SEMANAS, Math.max(1, n));
  return {
    semana_inicio: preso(semanaDeHoje + linha.semanaInicio - 1),
    semana_fim: preso(semanaDeHoje + linha.semanaFim - 1),
  };
};

/** O que a tela mostra antes de atualizar pelo Guia. */
export interface PreviaDoGuia {
  /** `false` = falta uma migration no banco. */
  disponivel: boolean;
  /** Alguém já respondeu as perguntas iniciais do Guia. */
  respondeu: boolean;
  grupos: Array<{ id: string; nome: string; doPlano: boolean; novas: string[] }>;
  ajustes: Array<{ acao: string; titulo: string; motivo: ItemParaMudar["motivo"] }>;
  sair: string[];
  semTarefa: string[];
  metas: Array<{
    titulo: string;
    tipo: DadosDaMeta["tipo"];
    unidade: string;
    de: number | null;
    para: number | null;
  }>;
}

/** Há algo do plano de agora para trazer? (as fases seguintes são opcionais e não contam) */
export const temNovidade = (p: PreviaDoGuia): boolean =>
  p.grupos.some((g) => g.doPlano) ||
  p.ajustes.length + p.sair.length + p.semTarefa.length + p.metas.length > 0;
