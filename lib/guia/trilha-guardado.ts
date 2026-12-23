/**
 * O QUE O BANCO GUARDA DA FASE 0 E DA TRILHA (0708): as respostas das perguntas iniciais e as marcas
 * à mão. Server-only; lê e grava pelo client de SESSÃO (a RLS vale). Se a migration 0708 ainda não foi
 * aplicada, `disponivel` vem falso e o resto do Guia segue funcionando.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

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
}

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
  const situacao = new Map<string, { status: string; due_date: string | null }>();
  if (ids.length > 0) {
    const { data, error } = await supabase
      .from("crm_tasks")
      .select("id,status,due_date")
      .eq("organization_id", orgId)
      .in("id", ids);
    if (error) throw new Error(`Não foi possível ler as tarefas da trilha: ${error.message}`);
    for (const t of (data ?? []) as Array<{ id: string; status: string; due_date: string | null }>)
      situacao.set(t.id, { status: t.status, due_date: t.due_date });
  }
  const tarefas: Record<string, TarefaDaAcao> = {};
  for (const l of ligacoes) {
    const t = l.task_id ? situacao.get(l.task_id) : undefined;
    tarefas[l.acao_id] = {
      taskId: t ? l.task_id : null,
      status: t?.status ?? null,
      prazo: t?.due_date ? prazoDaTarefaSP(t.due_date) : null,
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
 * do Caminho, que não começam fase nenhuma). Se o vínculo falhar depois de criar, avisa com a verdade
 * (as tarefas já existem).
 */
export async function criarTarefasDaTrilha(
  supabase: SupabaseClient,
  orgId: string,
  userId: string,
  fase: FaseDaTrilha | null,
  inicio: string,
  itens: readonly TarefaParaCriar[],
): Promise<Array<{ acaoId: string; taskId: string }>> {
  if (itens.length === 0) return [];
  const { data, error } = await supabase
    .from("crm_tasks")
    .insert(
      itens.map((t) => ({
        organization_id: orgId,
        created_by: userId,
        title: t.titulo,
        description: t.descricao,
        priority: "medium",
        status: "pending",
        due_date: prazoParaTarefa(t.prazo),
        cronograma_lado: t.lado,
      })),
    )
    .select("id");
  const linhas = (data ?? []) as Array<{ id: string }>;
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
