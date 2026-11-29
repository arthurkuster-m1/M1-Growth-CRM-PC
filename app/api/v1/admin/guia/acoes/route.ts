/**
 * /api/v1/admin/guia/acoes — a CONFIGURAÇÃO DO GUIA (só platform admin; vale para a instalação).
 *   GET     as tarefas em vigor (catálogo + edições), as excluídas e os passos que o app lê.
 *   PUT     cria uma tarefa nova (sem `id`) ou ajusta uma existente (com `id`): título, quem faz,
 *           prazo, onde, link, dica, passo, motor e subtarefas.
 *   DELETE  exclui: a nova se apaga de vez; a do catálogo fica escondida (dá para restaurar).
 *   PATCH   {fase, area, ids}: reordena as tarefas daquela fase e área (a ordem é a da lista `ids`).
 *   POST    {id}: restaura a tarefa do catálogo ao padrão (desfaz edições e exclusão).
 */
import { randomUUID } from "node:crypto";

import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  falhaDaEscritaDePlatformAdmin,
  requirePlatformAdmin,
  requirePlatformAdminEscrita,
} from "@/lib/auth/requirePlatformAdmin";
import { PASSOS } from "@/lib/guia/catalogo";
import {
  atribuirIdsDeSubtarefa,
  editarAcaoSchema,
  proximoIdDeTarefaPropria,
} from "@/lib/guia/catalogo-editavel";
import {
  esquecerCatalogoGuardado,
  garantirCatalogo,
  lerAjustes,
} from "@/lib/guia/catalogo-guardado";
import { ACOES, ACOES_BASE, AREAS } from "@/lib/guia/trilha";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const idSchema = z.string().regex(/^F[123]\.[A-Z]{2}\.[0-9]{2}$/);

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  try {
    await requirePlatformAdmin();
  } catch {
    return fail("forbidden", "Platform admin required", 403, { requestId });
  }
  esquecerCatalogoGuardado();
  await garantirCatalogo();
  const { disponivel, ajustes } = await lerAjustes();
  const editadas = new Set(ajustes.filter((a) => !a.oculta).map((a) => a.id));
  const ocultas = ajustes
    .filter((a) => a.oculta && !a.custom)
    .flatMap((a) => {
      const x = ACOES_BASE.find((y) => y.id === a.id);
      return x ? [{ id: x.id, titulo: x.titulo, fase: x.fase, area: x.area }] : [];
    });
  return ok(
    {
      disponivel,
      acoes: ACOES.map((x) => ({ ...x, editada: editadas.has(x.id) })),
      ocultas,
      passos: PASSOS.map((p) => ({ id: p.id, titulo: p.titulo })),
    },
    { requestId },
  );
}

async function escrita(requestId: string) {
  try {
    return { ok: true as const, ctx: await requirePlatformAdminEscrita() };
  } catch (err) {
    return { ok: false as const, response: falhaDaEscritaDePlatformAdmin(err, requestId) };
  }
}

const registrar = (
  acao: "guia_config.acao_salva" | "guia_config.acao_removida" | "guia_config.acao_restaurada",
  userId: string,
  requestId: string,
  tarefa: string,
) =>
  audit({
    action: acao,
    actorUserId: userId,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    requestId,
    resourceType: "plataforma_guia_acoes",
    resourceId: userId,
    metadata: { tarefa },
  });

export async function PUT(req: Request): Promise<Response> {
  const requestId = randomUUID();
  const e = await escrita(requestId);
  if (!e.ok) return e.response;
  const corpo = editarAcaoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_error", "Dados inválidos.", 422, { requestId });
  const c = corpo.data;
  const admin = createAdminClient();
  await garantirCatalogo();

  let id = c.id;
  let linhaAtual: Record<string, unknown> | null = null;
  if (id) {
    const { data } = await admin
      .from("plataforma_guia_acoes")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    linhaAtual = (data as Record<string, unknown> | null) ?? null;
    const existe = ACOES_BASE.some((x) => x.id === id) || linhaAtual?.custom === true;
    if (!existe) return fail("not_found", "Tarefa não encontrada.", 404, { requestId });
  } else {
    const { ajustes } = await lerAjustes();
    id =
      proximoIdDeTarefaPropria(c.fase!, c.area!, [
        ...ACOES_BASE.map((x) => x.id),
        ...ajustes.map((a) => a.id),
      ]) ?? undefined;
    if (!id) {
      return fail("conflict", "Esta área já tem o máximo de tarefas novas.", 409, { requestId });
    }
  }

  const efetiva = ACOES.find((x) => x.id === id) ?? ACOES_BASE.find((x) => x.id === id);
  const idsDasSubtarefas = (efetiva?.configuracoes ?? []).map((k) => k.id);
  const campos: Record<string, unknown> = {
    id,
    updated_by: e.ctx.user.id,
    updated_at: new Date().toISOString(),
    oculta: false,
  };
  if (!c.id) {
    campos.custom = true;
    campos.fase = c.fase;
    campos.area = c.area;
  }
  const mapa: Array<[keyof typeof c, string]> = [
    ["titulo", "titulo"],
    ["tipo", "tipo"],
    ["quem", "quem"],
    ["prazo", "prazo"],
    ["onde", "onde"],
    ["href", "href"],
    ["dica", "dica"],
    ["passo", "passo"],
    ["motor", "motor"],
    ["rapida", "rapida"],
  ];
  for (const [de, para] of mapa) if (c[de] !== undefined) campos[para] = c[de];
  if (c.configuracoes) {
    campos.configuracoes = atribuirIdsDeSubtarefa(id!, c.configuracoes, idsDasSubtarefas);
  }
  if (!c.id) {
    // Tarefa nova: o que não foi dito fica com um valor simples.
    campos.onde ??= "Manual";
    campos.tipo ??= "ciencia";
    campos.quem ??= "ambos";
    campos.prazo ??= { sobDemanda: true };
  }

  const { error } = await admin.from("plataforma_guia_acoes").upsert(campos, { onConflict: "id" });
  if (error) {
    return fail("internal_error", "Não foi possível salvar a tarefa.", 500, { requestId });
  }
  esquecerCatalogoGuardado();
  void registrar("guia_config.acao_salva", e.ctx.user.id, requestId, id!);
  return ok({ id }, { requestId, status: c.id ? 200 : 201 });
}

export async function DELETE(req: Request): Promise<Response> {
  const requestId = randomUUID();
  const e = await escrita(requestId);
  if (!e.ok) return e.response;
  const corpo = z
    .object({ id: idSchema })
    .strict()
    .safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_error", "Dados inválidos.", 422, { requestId });
  const { id } = corpo.data;
  const admin = createAdminClient();
  const doCatalogo = ACOES_BASE.some((x) => x.id === id);
  const { error } = doCatalogo
    ? await admin
        .from("plataforma_guia_acoes")
        .upsert(
          { id, oculta: true, updated_by: e.ctx.user.id, updated_at: new Date().toISOString() },
          { onConflict: "id" },
        )
    : await admin.from("plataforma_guia_acoes").delete().eq("id", id).eq("custom", true);
  if (error) return fail("internal_error", "Não foi possível excluir.", 500, { requestId });
  esquecerCatalogoGuardado();
  void registrar("guia_config.acao_removida", e.ctx.user.id, requestId, id);
  return ok({ id }, { requestId });
}

export async function POST(req: Request): Promise<Response> {
  const requestId = randomUUID();
  const e = await escrita(requestId);
  if (!e.ok) return e.response;
  const corpo = z
    .object({ id: idSchema })
    .strict()
    .safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_error", "Dados inválidos.", 422, { requestId });
  const { id } = corpo.data;
  if (!ACOES_BASE.some((x) => x.id === id)) {
    return fail("not_found", "Só tarefas do catálogo se restauram.", 404, { requestId });
  }
  // Desfaz as edições e a exclusão, mas MANTÉM a posição que a agência deu (a tarefa não pula de lugar).
  const admin = createAdminClient();
  const limpa = await admin
    .from("plataforma_guia_acoes")
    .update({
      oculta: false,
      titulo: null,
      tipo: null,
      quem: null,
      prazo: null,
      onde: null,
      href: null,
      dica: null,
      passo: null,
      motor: null,
      rapida: null,
      configuracoes: null,
      updated_by: e.ctx.user.id,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("custom", false);
  const apaga = limpa.error
    ? limpa
    : await admin
        .from("plataforma_guia_acoes")
        .delete()
        .eq("id", id)
        .eq("custom", false)
        .is("posicao", null);
  const error = apaga.error;
  if (error) return fail("internal_error", "Não foi possível restaurar.", 500, { requestId });
  esquecerCatalogoGuardado();
  void registrar("guia_config.acao_restaurada", e.ctx.user.id, requestId, id);
  return ok({ id }, { requestId });
}

const ordemSchema = z
  .object({
    fase: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    area: z.enum(AREAS),
    ids: z.array(idSchema).min(1).max(100),
  })
  .strict();

export async function PATCH(req: Request): Promise<Response> {
  const requestId = randomUUID();
  const e = await escrita(requestId);
  if (!e.ok) return e.response;
  const corpo = ordemSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_error", "Dados inválidos.", 422, { requestId });
  const { fase, area, ids } = corpo.data;
  await garantirCatalogo();
  // A lista tem de ser exatamente as tarefas desta fase e área, sem faltar nem sobrar.
  const atuais = ACOES.filter((x) => x.fase === fase && x.area === area).map((x) => x.id);
  if (
    ids.length !== atuais.length ||
    new Set(ids).size !== ids.length ||
    !ids.every((i) => atuais.includes(i))
  ) {
    return fail("conflict", "A lista mudou. Recarregue a tela e tente de novo.", 409, {
      requestId,
    });
  }
  const agora = new Date().toISOString();
  const { error } = await createAdminClient()
    .from("plataforma_guia_acoes")
    .upsert(
      ids.map((id, i) => ({ id, posicao: i + 1, updated_by: e.ctx.user.id, updated_at: agora })),
      { onConflict: "id" },
    );
  if (error) return fail("internal_error", "Não foi possível reordenar.", 500, { requestId });
  esquecerCatalogoGuardado();
  void registrar("guia_config.acao_salva", e.ctx.user.id, requestId, `ordem ${fase}.${area}`);
  return ok({ ids }, { requestId });
}
