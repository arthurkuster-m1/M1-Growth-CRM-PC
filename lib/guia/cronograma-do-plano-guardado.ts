/**
 * O cronograma e o Guia no servidor: ler o plano atual da empresa, comparar com o que está no cronograma e
 * ATUALIZAR, quando a agência pede. Nada é apagado: a linha que saiu do Guia vai para Arquivadas, e cada
 * linha fica ligada à tarefa dela em Tarefas (a que já existe no Guia ou uma nova).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  CONFIG_PADRAO,
  COLUNAS_DA_CONFIG,
  domingoDeHoje,
  numeroDaSemana,
  type ConfigDoCronograma,
} from "@/lib/marketing/cronograma";
import {
  TAREFA_DA_SITUACAO,
  acaoDoGuia,
  compararComOGuia,
  datasDasSemanas,
  ehNotaAutomatica,
  mesmaMeta,
  semanasNoCronograma,
  type Comparacao,
  type ValorDoGuia,
} from "@/lib/marketing/cronograma-do-guia";
import {
  criarTarefaDaLinha,
  falta0754,
  guardarMetaDoGuia,
  lerItensDoCronograma,
  lerMetasDoGuia,
  lerMetasGuardadas,
  type ItensLidos,
} from "@/lib/marketing/cronograma-leitura";

import type { AjustesPorAcao } from "./ajustes-da-tarefa";
import { acharNoGuia, lerPlanoDoGuia, tarefaDoGuia, type GuiaLido } from "./cronograma-do-plano";
import type { ItemDoGuia } from "./lista-unica";
import { lerMedidoNoCrm } from "./medido-no-crm";
import { lerPassosFeitos } from "./passos-feitos";
import { MOTORES, type MotorId } from "./trilha";
import { configuracoesQueValem } from "./trilha-calculos";
import {
  criarTarefasDaTrilha,
  lerMotoresLigados,
  lerOrdemDaTrilha,
  lerTarefasDaTrilha,
  lerTrilhaGuardada,
} from "./trilha-guardado";
import type { TarefaParaCriar } from "./trilha-tarefas";

export interface GuiaDaEmpresa extends GuiaLido {
  disponivel: boolean;
  respondeu: boolean;
  feitas: ReadonlySet<string>;
  passosFeitos: ReadonlySet<string>;
  tarefas: Awaited<ReturnType<typeof lerTarefasDaTrilha>>["tarefas"];
}

/** O plano do Guia desta empresa, como a tela do Guia o mostra agora. */
export async function lerGuiaDaEmpresa(
  supabase: SupabaseClient,
  orgId: string,
): Promise<GuiaDaEmpresa> {
  const [trilha, tarefas, motores, ordem, passosFeitos, medido] = await Promise.all([
    lerTrilhaGuardada(supabase, orgId),
    lerTarefasDaTrilha(supabase, orgId),
    lerMotoresLigados(supabase, orgId),
    lerOrdemDaTrilha(supabase, orgId),
    lerPassosFeitos(supabase, orgId),
    lerMedidoNoCrm(supabase, orgId),
  ]);
  const ids = new Set<string>(MOTORES.map((m) => m.id));
  const lido = lerPlanoDoGuia({
    respostas: trilha.respostas,
    feitas: trilha.feitas,
    passosFeitos,
    tarefas: tarefas.tarefas,
    motores: motores.motores.map((m) => m.motorId).filter((id): id is MotorId => ids.has(id)),
    medido,
    ordem: ordem.ordem,
  });
  return {
    ...lido,
    disponivel: trilha.disponivel && tarefas.disponivel,
    respondeu: lido.caminho !== null,
    feitas: new Set(trilha.feitas),
    passosFeitos,
    tarefas: tarefas.tarefas,
  };
}

async function lerConfig(supabase: SupabaseClient, orgId: string): Promise<ConfigDoCronograma> {
  const { data } = await supabase
    .from("marketing_cronograma_config")
    .select(COLUNAS_DA_CONFIG)
    .eq("organization_id", orgId)
    .maybeSingle();
  return (data as ConfigDoCronograma | null) ?? CONFIG_PADRAO;
}

/** Uma meta que passa a seguir o Guia: nova, ou uma que já media a mesma coisa. */
export interface MetaParaSeguir {
  guia: ValorDoGuia;
  /** A meta guardada que passa a seguir o Guia; nula = entra uma nova. */
  id: string | null;
  de: number | null;
}

export interface SituacaoDoCronograma {
  /** O que impede de atualizar, em palavras para a tela. */
  falta: "migration_guia" | "migration_0754" | null;
  respondeu: boolean;
  config: ConfigDoCronograma;
  guia: GuiaDaEmpresa;
  lidos: ItensLidos;
  comparacao: Comparacao;
  metas: MetaParaSeguir[];
}

export async function compararCronograma(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  orgId: string,
): Promise<SituacaoDoCronograma> {
  const config = await lerConfig(supabase, orgId);
  const [guia, lidos, guardadas, doGuia] = await Promise.all([
    lerGuiaDaEmpresa(supabase, orgId),
    lerItensDoCronograma(supabase, orgId, config),
    lerMetasGuardadas(supabase, orgId),
    lerMetasDoGuia(admin, orgId),
  ]);
  const metas = doGuia.flatMap((g): MetaParaSeguir[] => {
    if (guardadas.metas.some((m) => m.guia_meta === g.guia_meta)) return [];
    const igual = guardadas.metas.find((m) => mesmaMeta(m, g));
    return [{ guia: g, id: igual?.id ?? null, de: igual?.valor_alvo ?? null }];
  });
  return {
    falta: !guia.disponivel
      ? "migration_guia"
      : !lidos.ligado || !guardadas.ligado
        ? "migration_0754"
        : null,
    respondeu: guia.respondeu,
    config,
    guia,
    lidos,
    comparacao: compararComOGuia(guia.plano, lidos.itens),
    metas,
  };
}

export interface ResultadoDaAtualizacao {
  entraram: number;
  reencaixadas: number;
  concluidas: number;
  arquivadas: number;
  tarefasCriadas: number;
  metas: number;
}

/**
 * Deixa o cronograma igual ao plano do Guia. `grupos` são as etapas escolhidas para entrar. Dá para repetir
 * sem duplicar: as tarefas nascem ligadas à ação no Guia e a linha é única por ação.
 */
export async function atualizarPeloGuia(
  supabase: SupabaseClient,
  admin: SupabaseClient,
  p: { orgId: string; userId: string; grupos: readonly string[] },
): Promise<ResultadoDaAtualizacao> {
  const { orgId, userId } = p;
  const s = await compararCronograma(supabase, admin, orgId);
  if (s.falta) throw Object.assign(new Error(s.falta), { code: "42703" });
  const { comparacao: c, guia, lidos } = s;
  const confere = (e: { message: string; code?: string } | null, oQue: string) => {
    if (e)
      throw Object.assign(new Error(`Não foi possível ${oQue}: ${e.message}`), { code: e.code });
  };

  // Sem a data da semana 1 não há prazo: o cronograma começa nesta semana.
  let dataInicio = s.config.data_inicio;
  const semanas = Math.min(26, Math.max(s.config.total_semanas, 8));
  if (!dataInicio) {
    dataInicio = domingoDeHoje();
    const { error } = await supabase.from("marketing_cronograma_config").upsert(
      {
        ...s.config,
        organization_id: orgId,
        data_inicio: dataInicio,
        total_semanas: semanas,
        updated_by: userId,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id" },
    );
    confere(error, "guardar o início do cronograma");
  }
  const semanaDeHoje = numeroDaSemana({ data_inicio: dataInicio }, domingoDeHoje()) ?? 1;

  const escolhidos = new Set(p.grupos);
  const criar = c.criar.filter((x) => escolhidos.has(x.grupoId));
  const reencaixar = c.mudar.filter((m) => m.motivo === "reencaixa");
  const concluir = c.mudar.filter((m) => m.motivo === "conclui");
  const porId = new Map(lidos.itens.map((i) => [i.id, i]));
  const cruPorId = new Map(lidos.crus.map((i) => [i.id, i]));

  // ─── as tarefas que faltam ──────────────────────────────────────────────────────────────────
  const daLinha = [
    ...criar.map((x) => ({ linha: x, item: null as string | null })),
    ...reencaixar.map((m) => ({ linha: m.linha, item: m.id as string | null })),
  ];
  const tarefaDaAcao = new Map<string, string>();
  const novas: TarefaParaCriar[] = [];
  const ajustes: AjustesPorAcao = {};
  for (const { linha, item } of daLinha) {
    const doItem = item ? porId.get(item)?.task_id : null;
    const doGuia = guia.tarefas[linha.acaoId];
    const existe =
      doItem ?? (doGuia?.taskId && doGuia.status !== "cancelled" ? doGuia.taskId : null);
    if (existe) {
      tarefaDaAcao.set(linha.acaoId, existe);
      continue;
    }
    const base = tarefaDoGuia(guia, linha.acaoId, dataInicio, guia.feitas, guia.passosFeitos);
    if (!base) continue;
    const quando = semanasNoCronograma(linha, semanaDeHoje);
    novas.push(base);
    ajustes[linha.acaoId] = {
      ...datasDasSemanas(dataInicio, quando.semana_inicio, quando.semana_fim),
      // "Agência e cliente" fica com a agência: sem lado, a tarefa não aparece nas da semana.
      cronograma_lado: base.lado ?? "agencia",
    };
  }
  const criadas = await criarTarefasDaTrilha(
    supabase,
    orgId,
    userId,
    null,
    dataInicio,
    novas,
    ajustes,
  );
  for (const t of criadas) tarefaDaAcao.set(t.acaoId, t.taskId);

  // ─── as linhas ──────────────────────────────────────────────────────────────────────────────
  const ordemNoPlano = new Map(
    guia.plano.grupos.flatMap((g) => g.linhas).map((l, i) => [l.acaoId, i]),
  );
  // Da primeira vez, a ordem é a do plano; depois, o que entra vai para o fim e ninguém muda de lugar.
  const jaLigadas = lidos.crus.some((i) => i.guia_acao_id);
  const fim = jaLigadas ? Math.max(0, ...lidos.crus.map((i) => i.ordem)) : 0;
  const ordemDe = (acaoId: string) => fim + ((ordemNoPlano.get(acaoId) ?? 0) + 1) * 10;

  if (criar.length > 0) {
    const { error } = await supabase.from("marketing_cronograma_itens").insert(
      criar.map((x) => ({
        organization_id: orgId,
        acao: x.titulo,
        fase: x.fase,
        ...semanasNoCronograma(x, semanaDeHoje),
        status: "planejado",
        destaque: false,
        notas: "",
        arquivado: false,
        ordem: ordemDe(x.acaoId),
        guia_acao_id: x.acaoId,
        task_id: tarefaDaAcao.get(x.acaoId) ?? null,
      })),
    );
    confere(error, "pôr as tarefas no cronograma");
  }

  const gravar = async (id: string, mudancas: Record<string, unknown>) => {
    const { error } = await supabase
      .from("marketing_cronograma_itens")
      .update(mudancas)
      .eq("id", id)
      .eq("organization_id", orgId);
    confere(error, "atualizar o cronograma");
  };
  const concluirTarefas = async (ids: string[]) => {
    if (ids.length === 0) return;
    const { error } = await supabase
      .from("crm_tasks")
      .update({ status: "done" })
      .eq("organization_id", orgId)
      .in("id", ids);
    confere(error, "concluir as tarefas");
  };

  for (const m of reencaixar) {
    const comTarefa = !!porId.get(m.id)?.task_id;
    await gravar(m.id, {
      guia_acao_id: m.linha.acaoId,
      task_id: tarefaDaAcao.get(m.linha.acaoId) ?? null,
      fase: m.fase,
      ordem: ordemDe(m.linha.acaoId),
      // Só as notas que o app escreveu saem: o que a pessoa anotou fica.
      ...(ehNotaAutomatica(cruPorId.get(m.id)?.notas ?? "") ? { notas: "" } : {}),
      ...(comTarefa ? {} : { acao: m.linha.titulo, ...semanasNoCronograma(m.linha, semanaDeHoje) }),
    });
  }
  for (const m of concluir)
    await gravar(m.id, {
      status: "concluido",
      ...(cruPorId.get(m.id)?.guia_acao_id ? {} : { guia_acao_id: m.linha.acaoId, fase: m.fase }),
      ...(ehNotaAutomatica(cruPorId.get(m.id)?.notas ?? "") ? { notas: "" } : {}),
    });
  await concluirTarefas(concluir.flatMap((m) => porId.get(m.id)?.task_id ?? []));
  if (c.sair.length > 0) {
    const { error } = await supabase
      .from("marketing_cronograma_itens")
      .update({ arquivado: true })
      .eq("organization_id", orgId)
      .in(
        "id",
        c.sair.map((x) => x.id),
      );
    confere(error, "arquivar o que saiu do Guia");
  }

  // ─── as ações criadas à mão também vão para Tarefas ─────────────────────────────────────────
  for (const x of c.semTarefa) {
    const item = porId.get(x.id);
    if (item) await criarTarefaDaLinha(supabase, { orgId, userId, item, dataInicio });
  }

  // ─── as metas ───────────────────────────────────────────────────────────────────────────────
  for (const m of s.metas) await guardarMetaDoGuia(supabase, orgId, m.guia, m.id);

  return {
    entraram: criar.length,
    reencaixadas: reencaixar.length,
    concluidas: concluir.length,
    arquivadas: c.sair.length,
    tarefasCriadas: criadas.length + c.semTarefa.length,
    metas: s.metas.length,
  };
}

/** A tarefa de uma linha: a que já existe, ou uma nova (a do Guia leva o passo a passo de lá). */
export async function garantirTarefaDaLinha(
  supabase: SupabaseClient,
  p: { orgId: string; userId: string; itemId: string },
): Promise<string | null> {
  const { orgId, userId } = p;
  const { data_inicio: dataInicio } = await lerConfig(supabase, orgId);
  const { itens } = await lerItensDoCronograma(supabase, orgId, { data_inicio: dataInicio });
  const item = itens.find((i) => i.id === p.itemId);
  if (!item) return null;
  if (item.task_id) return item.task_id;
  const acaoId = acaoDoGuia(item);
  const guia = acaoId ? await lerGuiaDaEmpresa(supabase, orgId) : null;
  const base =
    guia?.disponivel && acaoId
      ? tarefaDoGuia(guia, acaoId, domingoDeHoje(), guia.feitas, guia.passosFeitos)
      : null;
  if (!base) return criarTarefaDaLinha(supabase, { orgId, userId, item, dataInicio });
  const [criada] = await criarTarefasDaTrilha(
    supabase,
    orgId,
    userId,
    null,
    domingoDeHoje(),
    [base],
    {
      [base.acaoId]: {
        title: item.acao,
        status: TAREFA_DA_SITUACAO[item.status],
        cronograma_lado: base.lado ?? "agencia",
        ...(dataInicio ? datasDasSemanas(dataInicio, item.semana_inicio, item.semana_fim) : {}),
      },
    },
  );
  const { error } = await supabase
    .from("marketing_cronograma_itens")
    .update({ task_id: criada!.taskId })
    .eq("id", item.id)
    .eq("organization_id", orgId);
  // Sem a 0754 o vínculo do Guia já basta: a leitura acha a tarefa por ele.
  if (error && !falta0754(error)) throw new Error(`Não foi possível ligar: ${error.message}`);
  return criada!.taskId;
}

/** O que o Guia diz de uma tarefa: por que, como, onde fazer e as configurações do app que ela pede. */
export interface ExplicacaoDaTarefa {
  caminho: ItemDoGuia["caminho"];
  acao: ItemDoGuia["acao"];
  configuracoes: ReturnType<typeof configuracoesQueValem>;
  passosFeitos: string[];
  feitas: string[];
}

/** A explicação de uma ação do Guia, achada pelo id dela ou pela tarefa que nasceu dela. */
export async function explicarTarefa(
  supabase: SupabaseClient,
  orgId: string,
  alvo: { acao: string } | { tarefa: string },
): Promise<ExplicacaoDaTarefa | null> {
  let acaoId = "acao" in alvo ? alvo.acao : null;
  if ("tarefa" in alvo) {
    // A maioria das tarefas não veio do Guia: descobre isso antes de ler o plano inteiro.
    const { data } = await supabase
      .from("guia_trilha_tarefas")
      .select("acao_id")
      .eq("organization_id", orgId)
      .eq("task_id", alvo.tarefa)
      .limit(1)
      .maybeSingle();
    acaoId = (data as { acao_id: string } | null)?.acao_id ?? null;
    if (!acaoId) {
      const { data: linha } = await supabase
        .from("marketing_cronograma_itens")
        .select("guia_acao_id")
        .eq("organization_id", orgId)
        .eq("task_id", alvo.tarefa)
        .limit(1)
        .maybeSingle();
      acaoId = (linha as { guia_acao_id: string | null } | null)?.guia_acao_id ?? null;
    }
  }
  if (!acaoId) return null;
  const guia = await lerGuiaDaEmpresa(supabase, orgId);
  const item = acharNoGuia(guia, acaoId);
  if (!item) return null;
  return {
    caminho: item.caminho,
    acao: item.acao,
    configuracoes: item.acao ? configuracoesQueValem(item.acao, guia.ctx) : [],
    passosFeitos: [...guia.passosFeitos],
    feitas: [...guia.feitas],
  };
}
