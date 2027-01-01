import "server-only";

/**
 * A LEITURA DO CRONOGRAMA, a mesma para o app e para o link sem login: as ações já como a tarefa delas
 * está agora e as metas já com o valor do Guia. Sem a migration 0754 no banco, lê como antes (sem vínculo).
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { metasDoGuia } from "@/lib/guia/cronograma-do-plano";
import { respostasDoBanco } from "@/lib/guia/trilha-guardado";
import {
  COLUNAS_DA_META,
  COLUNAS_DA_META_COM_GUIA,
  COLUNAS_DO_ITEM,
  COLUNAS_DO_ITEM_COM_GUIA,
  colunasDaMeta,
  itemDaLinha,
  metaDaLinha,
  type ConfigDoCronograma,
  type ItemDoCronograma,
  type MetaDoCronograma,
} from "@/lib/marketing/cronograma";
import {
  acaoDoGuia,
  METAS_DO_GUIA,
  TAREFA_DA_SITUACAO,
  comATarefa,
  datasDasSemanas,
  datasDepoisDeMover,
  juntarMetas,
  type TarefaDaLinha,
  type ValorDoGuia,
} from "@/lib/marketing/cronograma-do-guia";

type Linhas = Array<Record<string, unknown>>;

/** A coluna não existe: a migration 0754 ainda não foi aplicada. */
export const falta0754 = (e: { code?: string } | null | undefined): boolean =>
  e?.code === "42703" || e?.code === "PGRST204";

export interface ItensLidos {
  /** `false` quando falta a migration 0754. */
  ligado: boolean;
  /** As linhas como estão no banco, sem olhar a tarefa. */
  crus: ItemDoCronograma[];
  itens: ItemDoCronograma[];
  tarefas: Map<string, TarefaDaLinha>;
}

export async function lerItensDoCronograma(
  db: SupabaseClient,
  orgId: string,
  config: Pick<ConfigDoCronograma, "data_inicio">,
): Promise<ItensLidos> {
  const ler = (colunas: string) =>
    db
      .from("marketing_cronograma_itens")
      .select(colunas)
      .eq("organization_id", orgId)
      .order("ordem", { ascending: true })
      .limit(520);
  let r = await ler(COLUNAS_DO_ITEM_COM_GUIA);
  const ligado = !falta0754(r.error);
  if (!ligado) r = await ler(COLUNAS_DO_ITEM);
  if (r.error) throw new Error(`Não foi possível ler o cronograma: ${r.error.message}`);
  const crus = ((r.data ?? []) as unknown as Linhas).map(itemDaLinha);

  const tarefaDoItem = new Map(crus.flatMap((i) => (i.task_id ? [[i.id, i.task_id]] : [])));
  // A tarefa pode ter nascido no próprio Guia: aí quem sabe dela é o vínculo de lá.
  const semTarefa = crus.filter((i) => !i.task_id && acaoDoGuia(i));
  if (semTarefa.length > 0) {
    const { data } = await db
      .from("guia_trilha_tarefas")
      .select("acao_id, task_id")
      .eq("organization_id", orgId)
      .not("task_id", "is", null);
    const doGuia = new Map(
      ((data ?? []) as Array<{ acao_id: string; task_id: string }>).map((l) => [
        l.acao_id,
        l.task_id,
      ]),
    );
    for (const i of semTarefa) {
      const id = doGuia.get(acaoDoGuia(i)!);
      if (id) tarefaDoItem.set(i.id, id);
    }
  }

  const tarefas = new Map<string, TarefaDaLinha>();
  const ids = [...new Set(tarefaDoItem.values())];
  for (let k = 0; k < ids.length; k += 150) {
    const { data, error } = await db
      .from("crm_tasks")
      .select("id, title, status, due_date, start_date")
      .eq("organization_id", orgId)
      .in("id", ids.slice(k, k + 150));
    if (error) throw new Error(`Não foi possível ler as tarefas: ${error.message}`);
    for (const t of (data ?? []) as unknown as TarefaDaLinha[]) tarefas.set(t.id, t);
  }
  return {
    ligado,
    crus,
    tarefas,
    itens: crus.map((i) => comATarefa(i, tarefas.get(tarefaDoItem.get(i.id) ?? ""), config)),
  };
}

/** Os números que as perguntas iniciais do Guia já dizem; vazio se ninguém respondeu. */
export async function lerMetasDoGuia(admin: SupabaseClient, orgId: string): Promise<ValorDoGuia[]> {
  const { data, error } = await admin
    .from("guia_onboarding")
    .select("respostas")
    .eq("organization_id", orgId)
    .maybeSingle();
  if (error || !data) return [];
  return metasDoGuia(respostasDoBanco((data as { respostas?: unknown }).respostas));
}

export async function lerMetasGuardadas(
  db: SupabaseClient,
  orgId: string,
): Promise<{ ligado: boolean; metas: MetaDoCronograma[] }> {
  const ler = (colunas: string) =>
    db
      .from("marketing_cronograma_metas")
      .select(colunas)
      .eq("organization_id", orgId)
      .order("ordem", { ascending: true })
      .limit(20);
  let r = await ler(COLUNAS_DA_META_COM_GUIA);
  const ligado = !falta0754(r.error);
  if (!ligado) r = await ler(COLUNAS_DA_META);
  return { ligado, metas: ((r.data ?? []) as unknown as Linhas).map(metaDaLinha) };
}

/** As metas da tela. `comNovas` (só a agência): mostra também as do Guia que ainda não foram guardadas. */
export async function lerMetasDoCronograma(
  db: SupabaseClient,
  admin: SupabaseClient,
  orgId: string,
  comNovas: boolean,
): Promise<{ metas: MetaDoCronograma[]; ocultas: MetaDoCronograma[] }> {
  const [{ ligado, metas }, doGuia] = await Promise.all([
    lerMetasGuardadas(db, orgId),
    lerMetasDoGuia(admin, orgId),
  ]);
  if (!ligado) return { metas, ocultas: [] };
  const todas = juntarMetas(metas, doGuia, comNovas);
  return { metas: todas.filter((m) => !m.oculta), ocultas: todas.filter((m) => m.oculta) };
}

// ─── as gravações que a tela e o "Atualizar pelo Guia" dividem ───────────────────────────────

/** Cria em Tarefas a tarefa de uma linha que ainda não tem, e liga as duas. Devolve o id da tarefa. */
export async function criarTarefaDaLinha(
  db: SupabaseClient,
  p: { orgId: string; userId: string; item: ItemDoCronograma; dataInicio: string | null },
): Promise<string> {
  const { item } = p;
  const { data, error } = await db
    .from("crm_tasks")
    .insert({
      organization_id: p.orgId,
      created_by: p.userId,
      title: item.acao,
      description: null,
      priority: "medium",
      status: TAREFA_DA_SITUACAO[item.status],
      ...(p.dataInicio
        ? datasDasSemanas(p.dataInicio, item.semana_inicio, item.semana_fim)
        : { start_date: null, due_date: null }),
      cronograma_lado: "agencia",
      position: Date.now() / 1000,
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`Não foi possível criar a tarefa: ${error?.message ?? ""}`);
  const taskId = String((data as { id: string }).id);
  const ligar = await db
    .from("marketing_cronograma_itens")
    .update({ task_id: taskId })
    .eq("id", item.id)
    .eq("organization_id", p.orgId);
  if (ligar.error) {
    // Sem o vínculo a tarefa ficaria solta e nasceria outra na próxima vez.
    await db.from("crm_tasks").delete().eq("id", taskId).eq("organization_id", p.orgId);
    throw Object.assign(new Error(`Não foi possível ligar a tarefa: ${ligar.error.message}`), {
      code: ligar.error.code,
    });
  }
  return taskId;
}

export interface LinhaComTarefa {
  item: ItemDoCronograma;
  tarefa: TarefaDaLinha;
  dataInicio: string | null;
}

/** A linha e a tarefa dela, como estão agora; nula quando a linha não tem tarefa. */
export async function lerLinhaComTarefa(
  db: SupabaseClient,
  orgId: string,
  id: string,
): Promise<LinhaComTarefa | null> {
  const { data } = await db
    .from("marketing_cronograma_config")
    .select("data_inicio")
    .eq("organization_id", orgId)
    .maybeSingle();
  const dataInicio = (data as { data_inicio: string | null } | null)?.data_inicio ?? null;
  const { itens, tarefas } = await lerItensDoCronograma(db, orgId, { data_inicio: dataInicio });
  const item = itens.find((i) => i.id === id);
  const tarefa = item?.task_id ? tarefas.get(item.task_id) : undefined;
  return item && tarefa ? { item, tarefa, dataInicio } : null;
}

/** Leva para a tarefa o que mudou na linha do cronograma: título, situação e datas. */
export async function mudarTarefaDaLinha(
  db: SupabaseClient,
  orgId: string,
  { item, tarefa, dataInicio }: LinhaComTarefa,
  mudou: Partial<Pick<ItemDoCronograma, "acao" | "status" | "semana_inicio" | "semana_fim">>,
): Promise<void> {
  const nova: Record<string, unknown> = {};
  if (mudou.acao !== undefined && mudou.acao !== tarefa.title) nova.title = mudou.acao;
  if (mudou.status !== undefined && mudou.status !== item.status)
    nova.status = TAREFA_DA_SITUACAO[mudou.status];
  const semana_inicio = mudou.semana_inicio ?? item.semana_inicio;
  const semana_fim = mudou.semana_fim ?? item.semana_fim;
  const andou = semana_inicio !== item.semana_inicio || semana_fim !== item.semana_fim;
  if (andou && dataInicio) {
    const datas = datasDepoisDeMover(tarefa, item, { semana_inicio, semana_fim }, dataInicio);
    nova.start_date = datas.start_date;
    if (!tarefa.due_date) nova.due_date = datas.due_date;
    else if (Date.parse(datas.due_date) !== Date.parse(tarefa.due_date)) {
      // Pela função, a mudança de prazo entra no histórico com o motivo.
      const { error } = await db.rpc("fn_cronograma_mudar_prazo", {
        p_task: tarefa.id,
        p_novo: datas.due_date,
        p_motivo: "Movida no cronograma",
      });
      if (error) throw new Error(`Não foi possível mudar o prazo: ${error.message}`);
    }
  }
  if (Object.keys(nova).length === 0) return;
  const { error } = await db
    .from("crm_tasks")
    .update(nova)
    .eq("id", tarefa.id)
    .eq("organization_id", orgId);
  if (error) throw new Error(`Não foi possível mudar a tarefa: ${error.message}`);
}

/** Guarda no cronograma uma meta do Guia (nova, ou uma que já media a mesma coisa). Devolve o id. */
export async function guardarMetaDoGuia(
  db: SupabaseClient,
  orgId: string,
  g: ValorDoGuia,
  id: string | null,
): Promise<string> {
  const { guia_meta, ...dados } = g;
  const r = id
    ? await db
        .from("marketing_cronograma_metas")
        .update({ guia_meta, valor_alvo: g.valor_alvo, alvo_manual: false })
        .eq("id", id)
        .eq("organization_id", orgId)
        .select("id")
        .single()
    : await db
        .from("marketing_cronograma_metas")
        .insert({
          organization_id: orgId,
          ...colunasDaMeta(dados),
          guia_meta,
          ordem: METAS_DO_GUIA.indexOf(guia_meta),
        })
        .select("id")
        .single();
  if (r.error || !r.data)
    throw Object.assign(new Error(`Não foi possível guardar a meta: ${r.error?.message ?? ""}`), {
      code: r.error?.code,
    });
  return String((r.data as { id: string }).id);
}
