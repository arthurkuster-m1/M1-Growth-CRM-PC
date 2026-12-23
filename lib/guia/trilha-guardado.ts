/**
 * O QUE O BANCO GUARDA DA FASE 0 E DA TRILHA (0708): as respostas das perguntas iniciais e as marcas
 * à mão. Server-only; lê e grava pelo client de SESSÃO (a RLS vale). Se a migration 0708 ainda não foi
 * aplicada, `disponivel` vem falso e o resto do Guia segue funcionando.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

import { COLUNAS_COM_CLIENTE, comNomeDoCliente } from "@/lib/tarefas/cliente-da-tarefa";
import { mesclarCamposPersonalizados, type PropriedadeDaTarefa } from "@/lib/tarefas/propriedades";
import type { Tarefa } from "@/lib/tarefas/tipos";

import { AjusteRecusado, type AjustesPorAcao } from "./ajustes-da-tarefa";
import { faltaMigrationDoGuia } from "./guardado";
import { limparResposta, liberada, perguntaPorId, type RespostasDaFase0 } from "./onboarding";
import { prazoParaTarefa } from "./plano";
import { CHAVES_DO_RAIO_X, type ChaveDoRaioX } from "./raio-x";
import type { FaseDaTrilha, MotorId } from "./trilha";
import type { TarefaParaCriar } from "./trilha-tarefas";

export interface TrilhaGuardada {
  disponivel: boolean;
  respostas: RespostasDaFase0;
  liberadoEm: string | null;
  exigida: boolean;
  /** Ids (de ação ou de configuração) marcados à mão. */
  feitas: string[];
}

const VAZIA: TrilhaGuardada = {
  disponivel: false,
  respostas: {},
  liberadoEm: null,
  exigida: false,
  feitas: [],
};

/** O JSON do banco → só as respostas que ainda valem no catálogo (pergunta apagada some). */
export function respostasDoBanco(bruto: unknown): RespostasDaFase0 {
  if (!bruto || typeof bruto !== "object" || Array.isArray(bruto)) return {};
  const saida: Record<string, RespostasDaFase0[string]> = {};
  for (const [id, r] of Object.entries(bruto as Record<string, unknown>)) {
    const p = perguntaPorId(id);
    if (!p || !r || typeof r !== "object") continue;
    const limpa = limparResposta(p, r as EntradaPreenchida);
    if (limpa) saida[id] = limpa;
  }
  return saida;
}

export async function lerTrilhaGuardada(
  supabase: SupabaseClient,
  orgId: string,
): Promise<TrilhaGuardada> {
  const [onb, marcas] = await Promise.all([
    supabase
      .from("guia_onboarding")
      .select("respostas,liberado_em,exigida")
      .eq("organization_id", orgId)
      .maybeSingle(),
    supabase.from("guia_trilha_marcas").select("item_id").eq("organization_id", orgId),
  ]);
  for (const e of [onb.error, marcas.error]) {
    if (e) {
      if (faltaMigrationDoGuia(e)) return VAZIA;
      throw new Error(`Não foi possível ler a trilha do Guia: ${e.message}`);
    }
  }
  const linha = onb.data as {
    respostas?: unknown;
    liberado_em?: string | null;
    exigida?: boolean;
  } | null;
  return {
    disponivel: true,
    respostas: respostasDoBanco(linha?.respostas),
    liberadoEm: linha?.liberado_em ?? null,
    exigida: linha?.exigida === true,
    feitas: ((marcas.data ?? []) as Array<{ item_id: string }>).map((m) => m.item_id),
  };
}

type EntradaPreenchida = {
  valor?: unknown;
  naoSei?: boolean;
  naoTem?: string;
  por?: string;
};
export type EntradaDeResposta = EntradaPreenchida | null;

/**
 * Junta as respostas novas às que já existem. `null` apaga a resposta. Devolve `invalidas` (os ids
 * que não valem) sem gravar nada se houver alguma: ou grava tudo, ou nada.
 */
export function mesclarRespostas(
  atuais: RespostasDaFase0,
  entradas: Readonly<Record<string, EntradaDeResposta>>,
): { ok: true; respostas: RespostasDaFase0; ids: string[] } | { ok: false; invalidas: string[] } {
  const invalidas: string[] = [];
  const respostas: Record<string, RespostasDaFase0[string]> = { ...atuais };
  for (const [id, entrada] of Object.entries(entradas)) {
    const p = perguntaPorId(id);
    if (!p) {
      invalidas.push(id);
      continue;
    }
    if (entrada === null) {
      delete respostas[id];
      continue;
    }
    const limpa = limparResposta(p, entrada);
    if (!limpa) invalidas.push(id);
    else respostas[id] = limpa;
  }
  return invalidas.length > 0
    ? { ok: false, invalidas }
    : { ok: true, respostas, ids: Object.keys(entradas) };
}

/**
 * Grava as respostas e marca `liberado_em` quando as obrigatórias estão todas respondidas. Quem já foi
 * liberado continua: pergunta obrigatória nova no catálogo não pode trancar uma empresa em operação.
 */
export async function gravarRespostas(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  respostas: RespostasDaFase0,
  liberadoAntes: string | null,
): Promise<{ liberadoEm: string | null }> {
  const agora = new Date().toISOString();
  const liberadoEm = liberadoAntes ?? (liberada(respostas) ? agora : null);
  const { error } = await supabase.from("guia_onboarding").upsert(
    {
      organization_id: orgId,
      respostas,
      liberado_em: liberadoEm,
      updated_by: userId,
      updated_at: agora,
    },
    { onConflict: "organization_id" },
  );
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return { liberadoEm };
}

export async function marcarItem(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  itemId: string,
  feito: boolean,
): Promise<void> {
  const { error } = feito
    ? await supabase.from("guia_trilha_marcas").upsert(
        {
          organization_id: orgId,
          item_id: itemId,
          marcado_por: userId,
          marcado_em: new Date().toISOString(),
        },
        { onConflict: "organization_id,item_id" },
      )
    : await supabase
        .from("guia_trilha_marcas")
        .delete()
        .eq("organization_id", orgId)
        .eq("item_id", itemId);
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
}

// ─── as tarefas geradas pela trilha (0709) ───────────────────────────────────────────────────

export interface TarefaDaAcao {
  taskId: string | null;
  /** Situação da tarefa em Tarefas (`pending`, `in_progress`, `done`, `cancelled`); nula se foi apagada. */
  status: string | null;
  /** YYYY-MM-DD, no fuso de São Paulo. */
  prazo: string | null;
  /** A tarefa inteira (sem a descrição), para editar daqui sem abrir Tarefas. */
  tarefa: TarefaLigada | null;
}

export type TarefaLigada = Omit<Tarefa, "description">;

const COLUNAS_DA_TAREFA = `id, organization_id, title, due_date, start_date, priority, status, lead_id, contact_id, assigned_to, created_by, created_at, updated_at, status_option_id, position, custom_fields, cronograma_lado, ${COLUNAS_COM_CLIENTE}`;

export interface TarefasDaTrilha {
  /** `false` quando falta a migration 0709 (a trilha segue funcionando, só não gera tarefa). */
  disponivel: boolean;
  /** Por id de ação. */
  tarefas: Record<string, TarefaDaAcao>;
  /** O dia em que cada fase começou, por número da fase. */
  inicios: Record<number, string>;
}

const SEM_TAREFAS: TarefasDaTrilha = { disponivel: false, tarefas: {}, inicios: {} };

export async function lerTarefasDaTrilha(
  supabase: SupabaseClient,
  orgId: string,
): Promise<TarefasDaTrilha> {
  const [links, fases] = await Promise.all([
    supabase.from("guia_trilha_tarefas").select("acao_id,task_id").eq("organization_id", orgId),
    supabase.from("guia_trilha_fases").select("fase,iniciada_em").eq("organization_id", orgId),
  ]);
  for (const e of [links.error, fases.error]) {
    if (e) {
      if (faltaMigrationDoGuia(e)) return SEM_TAREFAS;
      throw new Error(`Não foi possível ler as tarefas da trilha: ${e.message}`);
    }
  }
  const ligacoes = (links.data ?? []) as Array<{ acao_id: string; task_id: string | null }>;
  const ids = ligacoes.map((l) => l.task_id).filter((x): x is string => !!x);
  const porId = new Map<string, TarefaLigada>();
  if (ids.length > 0) {
    const { data, error } = await supabase
      .from("crm_tasks")
      .select(COLUNAS_DA_TAREFA)
      .eq("organization_id", orgId)
      .in("id", ids);
    if (error) throw new Error(`Não foi possível ler as tarefas da trilha: ${error.message}`);
    for (const linha of (data ?? []) as unknown as Array<Record<string, unknown>>) {
      const t = comNomeDoCliente(linha) as unknown as TarefaLigada;
      porId.set(t.id, t);
    }
  }
  const tarefas: Record<string, TarefaDaAcao> = {};
  for (const l of ligacoes) {
    const t = l.task_id ? porId.get(l.task_id) : undefined;
    tarefas[l.acao_id] = {
      taskId: t ? l.task_id : null,
      status: t?.status ?? null,
      prazo: t?.due_date ? prazoDaTarefaSP(t.due_date) : null,
      tarefa: t ?? null,
    };
  }
  const inicios: Record<number, string> = {};
  for (const f of (fases.data ?? []) as Array<{ fase: number; iniciada_em: string }>)
    inicios[f.fase] = f.iniciada_em;
  return { disponivel: true, tarefas, inicios };
}

/** O instante da tarefa → a data (YYYY-MM-DD) no fuso de São Paulo. */
function prazoDaTarefaSP(instante: string): string | null {
  const t = Date.parse(instante);
  return Number.isNaN(t) ? null : new Date(t - 3 * 3_600_000).toISOString().slice(0, 10);
}

/**
 * Cria as tarefas em Tarefas, liga cada uma à sua ação e guarda o início da fase (`fase: null` = as
 * do Caminho e a tarefa avulsa, que não começam fase nenhuma). `ajustes` é o que a pessoa mudou antes de
 * criar, por id de ação: vale por cima do catálogo. Se o vínculo falhar depois de criar, avisa com a
 * verdade (as tarefas já existem).
 */
export async function criarTarefasDaTrilha(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  fase: FaseDaTrilha | null,
  inicio: string,
  itens: readonly TarefaParaCriar[],
  ajustes: AjustesPorAcao = {},
): Promise<Array<{ acaoId: string; taskId: string }>> {
  if (itens.length === 0) return [];
  const personalizados = await camposDosAjustes(supabase, orgId, itens, ajustes);
  // Na ordem em que foram pedidas, e depois de tudo o que já existe na lista de Tarefas.
  const base = Date.now() / 1000;
  const { data, error } = await supabase
    .from("crm_tasks")
    .insert(
      itens.map((t, i) => {
        const a = ajustes[t.acaoId] ?? {};
        // As mesmas chaves em todas as linhas: numa gravação em lote, a que falta viraria nulo.
        return {
          organization_id: orgId,
          created_by: userId,
          title: a.title ?? t.titulo,
          description: a.description === undefined ? t.descricao : a.description,
          priority: a.priority ?? "medium",
          status: a.status ?? "pending",
          status_option_id: a.status_option_id ?? null,
          due_date:
            a.due_date !== undefined ? a.due_date : t.prazo ? prazoParaTarefa(t.prazo) : null,
          start_date: a.start_date ?? null,
          assigned_to: a.assigned_to ?? null,
          contact_id: a.contact_id ?? null,
          cronograma_lado: a.cronograma_lado === undefined ? t.lado : a.cronograma_lado,
          custom_fields: personalizados[t.acaoId] ?? {},
          position: base + i / 100,
        };
      }),
    )
    .select("id");
  const linhas = (data ?? []) as Array<{ id: string }>;
  // 23503: o cliente escolhido não é desta empresa (ou foi apagado no meio).
  if (error?.code === "23503")
    throw new AjusteRecusado("Um cliente ou responsável escolhido não existe mais. Escolha outro.");
  if (error || linhas.length !== itens.length)
    throw new Error(`Não foi possível criar as tarefas: ${error?.message ?? "retorno incompleto"}`);

  const criadas = itens.map((t, i) => ({ acaoId: t.acaoId, taskId: linhas[i]!.id }));
  const agora = new Date().toISOString();
  const [vinculo, faseRes] = await Promise.all([
    supabase.from("guia_trilha_tarefas").upsert(
      criadas.map((c) => ({
        organization_id: orgId,
        acao_id: c.acaoId,
        task_id: c.taskId,
        criada_em: agora,
        criada_por: userId,
      })),
      { onConflict: "organization_id,acao_id" },
    ),
    fase === null
      ? { error: null }
      : supabase.from("guia_trilha_fases").upsert(
          {
            organization_id: orgId,
            fase,
            iniciada_em: inicio,
            updated_by: userId,
            updated_at: agora,
          },
          { onConflict: "organization_id,fase" },
        ),
  ]);
  if (vinculo.error || faseRes.error)
    throw Object.assign(new Error("tarefas_criadas_sem_vinculo"), {
      code: vinculo.error?.code ?? faseRes.error?.code,
    });
  return criadas;
}

/** As propriedades personalizadas de cada ajuste, conferidas contra o tipo de cada uma. */
async function camposDosAjustes(
  supabase: SupabaseClient,
  orgId: string,
  itens: readonly TarefaParaCriar[],
  ajustes: AjustesPorAcao,
): Promise<Record<string, Record<string, unknown>>> {
  const comCampos = itens.filter(
    (t) => Object.keys(ajustes[t.acaoId]?.custom_fields ?? {}).length > 0,
  );
  if (comCampos.length === 0) return {};
  const { data, error } = await supabase
    .from("crm_task_properties")
    .select("id, organization_id, name, type, options, position")
    .eq("organization_id", orgId);
  if (error) throw new Error(`Não foi possível ler as propriedades: ${error.message}`);
  const propriedades = (data ?? []) as unknown as PropriedadeDaTarefa[];
  const saida: Record<string, Record<string, unknown>> = {};
  for (const t of comCampos) {
    const r = mesclarCamposPersonalizados({}, ajustes[t.acaoId]!.custom_fields!, propriedades);
    if (!r.ok) {
      const nome = propriedades.find((p) => p.id === r.propriedadeId)?.name;
      throw new AjusteRecusado(`${t.titulo}: ${nome ? `${nome}, ` : ""}${r.erro}`);
    }
    saida[t.acaoId] = r.campos;
  }
  return saida;
}

// ─── a ordem que a pessoa deu às tarefas (0737) ──────────────────────────────────────────────

export interface OrdemGuardada {
  /** `false` quando falta a migration 0737 (a trilha segue na ordem do catálogo). */
  disponivel: boolean;
  /** Posição por id de ação; quem nunca foi movido não aparece. */
  ordem: Record<string, number>;
}

export async function lerOrdemDaTrilha(
  supabase: SupabaseClient,
  orgId: string,
): Promise<OrdemGuardada> {
  const { data, error } = await supabase
    .from("guia_trilha_ordem")
    .select("acao_id,posicao")
    .eq("organization_id", orgId);
  if (error) {
    if (faltaMigrationDoGuia(error)) return { disponivel: false, ordem: {} };
    throw new Error(`Não foi possível ler a ordem das tarefas: ${error.message}`);
  }
  const ordem: Record<string, number> = {};
  for (const l of (data ?? []) as Array<{ acao_id: string; posicao: number }>)
    ordem[l.acao_id] = l.posicao;
  return { disponivel: true, ordem };
}

/** Grava a lista na ordem dada (a posição é o índice). */
export async function gravarOrdemDaTrilha(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  acoes: readonly string[],
): Promise<void> {
  const agora = new Date().toISOString();
  const { error } = await supabase.from("guia_trilha_ordem").upsert(
    acoes.map((acao_id, posicao) => ({
      organization_id: orgId,
      acao_id,
      posicao,
      updated_by: userId,
      updated_at: agora,
    })),
    { onConflict: "organization_id,acao_id" },
  );
  if (error) throw Object.assign(new Error(error.message), { code: error.code });
}

// ─── os motores de aquisição ligados (0710) ──────────────────────────────────────────────────

export interface MotorLigado {
  motorId: MotorId;
  responsavelId: string | null;
  meta: string;
  verbaTesteCents: number | null;
  janelaDias: number;
}

export interface MotoresGuardados {
  /** `false` quando falta a migration 0710 (a trilha segue funcionando com o motor padrão). */
  disponivel: boolean;
  motores: MotorLigado[];
}

export async function lerMotoresLigados(
  supabase: SupabaseClient,
  orgId: string,
): Promise<MotoresGuardados> {
  const { data, error } = await supabase
    .from("guia_motores")
    .select("motor_id,responsavel_id,meta,verba_teste_cents,janela_dias,ligado_em")
    .eq("organization_id", orgId)
    .order("ligado_em", { ascending: true });
  if (error) {
    if (faltaMigrationDoGuia(error)) return { disponivel: false, motores: [] };
    throw new Error(`Não foi possível ler os motores: ${error.message}`);
  }
  const linhas = (data ?? []) as Array<{
    motor_id: MotorId;
    responsavel_id: string | null;
    meta: string;
    verba_teste_cents: number | null;
    janela_dias: number;
  }>;
  return {
    disponivel: true,
    motores: linhas.map((l) => ({
      motorId: l.motor_id,
      responsavelId: l.responsavel_id,
      meta: l.meta,
      verbaTesteCents: l.verba_teste_cents === null ? null : Number(l.verba_teste_cents),
      janelaDias: l.janela_dias,
    })),
  };
}

// ─── o Raio-X editado à mão (0711) ───────────────────────────────────────────────────────────

export interface RaioXEditado {
  /** `false` quando falta a migration 0711 (o Raio-X segue automático, só não dá para editar). */
  disponivel: boolean;
  editados: Partial<Record<ChaveDoRaioX, string>>;
}

export async function lerRaioXEditado(
  supabase: SupabaseClient,
  orgId: string,
): Promise<RaioXEditado> {
  const { data, error } = await supabase
    .from("guia_raio_x_campos")
    .select("campo,texto")
    .eq("organization_id", orgId);
  if (error) {
    if (faltaMigrationDoGuia(error)) return { disponivel: false, editados: {} };
    throw new Error(`Não foi possível ler o Raio-X: ${error.message}`);
  }
  const editados: Partial<Record<ChaveDoRaioX, string>> = {};
  for (const l of (data ?? []) as Array<{ campo: string; texto: string }>) {
    if ((CHAVES_DO_RAIO_X as readonly string[]).includes(l.campo))
      editados[l.campo as ChaveDoRaioX] = l.texto;
  }
  return { disponivel: true, editados };
}
