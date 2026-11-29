/**
 * /api/v1/admin/guia/acoes — a CONFIGURAÇÃO DO GUIA (só platform admin).
 * Tudo vale para o PADRÃO da agência (todas as empresas) ou, com `empresaId`, só para UMA empresa:
 * os ajustes dela ficam por cima do padrão, e quem não foi tocado segue o padrão.
 *   GET     ?empresa=<uuid>  as tarefas em vigor, as excluídas, os passos que o app lê e as empresas.
 *   PUT     cria uma tarefa nova (sem `id`) ou ajusta uma existente (com `id`).
 *   DELETE  exclui: a nova se apaga de vez; a do catálogo fica escondida (dá para restaurar).
 *   PATCH   {fase, area, ids}: reordena as tarefas daquela fase e área.
 *   POST    {id}: volta a tarefa ao padrão (desfaz edições e exclusão; mantém a posição).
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
  catalogoDaEmpresa,
  esquecerCatalogoGuardado,
  lerAjustes,
} from "@/lib/guia/catalogo-guardado";
import { ACOES_BASE, AREAS } from "@/lib/guia/trilha";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const idSchema = z.string().regex(/^F[123]\.[A-Z]{2}\.[0-9]{2}$/);
const empresaSchema = z.string().uuid().optional();

/** A tabela do escopo: o padrão da agência, ou os ajustes de uma empresa. */
function escopo(empresaId?: string) {
  const admin = createAdminClient();
  const tabela = empresaId ? "guia_acoes_da_empresa" : "plataforma_guia_acoes";
  // O filtro por empresa, sem tipos genéricos (o encadeamento do cliente do banco é fundo demais).
  const daEmpresa = <Q>(q: Q): Q =>
    empresaId
      ? (q as unknown as { eq: (c: string, v: string) => Q }).eq("organization_id", empresaId)
      : q;
  return { admin, tabela, daEmpresa, empresaId };
}

export async function GET(req: Request): Promise<Response> {
  const requestId = randomUUID();
  try {
    await requirePlatformAdmin();
  } catch {
    return fail("forbidden", "Platform admin required", 403, { requestId });
  }
  const empresa = empresaSchema.safeParse(
    new URL(req.url).searchParams.get("empresa") ?? undefined,
  );
  if (!empresa.success) return fail("validation_error", "Empresa inválida.", 422, { requestId });
  const empresaId = empresa.data;
  esquecerCatalogoGuardado();
  const { catalogo } = await catalogoDaEmpresa(empresaId ?? null);
  const { disponivel, ajustes } = await lerAjustes(empresaId ?? null);
  const editadas = new Set(ajustes.filter((a) => !a.oculta).map((a) => a.id));
  const ocultas = ajustes
    .filter((a) => a.oculta && !a.custom)
    .flatMap((a) => {
      const x = ACOES_BASE.find((y) => y.id === a.id);
      return x ? [{ id: x.id, titulo: x.titulo, fase: x.fase, area: x.area }] : [];
    });
  const { data: empresas } = await createAdminClient()
    .from("organizations")
    .select("id, display_name")
    .order("display_name");
  return ok(
    {
      disponivel,
      acoes: catalogo.map((x) => ({ ...x, editada: editadas.has(x.id) })),
      ocultas,
      passos: PASSOS.map((p) => ({ id: p.id, titulo: p.titulo })),
      empresas: ((empresas ?? []) as { id: string; display_name: string }[]).map((o) => ({
        id: o.id,
        nome: o.display_name,
      })),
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
  empresaId?: string,
) =>
  audit({
    action: acao,
    actorUserId: userId,
    ...(empresaId ? { organizationId: empresaId } : {}),
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    requestId,
    resourceType: empresaId ? "guia_acoes_da_empresa" : "plataforma_guia_acoes",
    resourceId: userId,
    metadata: { tarefa, escopo: empresaId ? "empresa" : "padrao" },
  });

const comEmpresa = <S extends z.ZodRawShape>(forma: S) =>
  z.object({ ...forma, empresaId: z.string().uuid().optional() }).strict();

export async function PUT(req: Request): Promise<Response> {
  const requestId = randomUUID();
  const e = await escrita(requestId);
  if (!e.ok) return e.response;
  const bruto = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const { empresaId: empresaBruta, ...resto } = bruto ?? {};
  const empresa = empresaSchema.safeParse(empresaBruta ?? undefined);
  const corpo = editarAcaoSchema.safeParse(resto);
  if (!corpo.success || !empresa.success) {
    return fail("validation_error", "Dados inválidos.", 422, { requestId });
  }
  const c = corpo.data;
  const { admin, tabela, daEmpresa, empresaId } = escopo(empresa.data);
  const { catalogo } = await catalogoDaEmpresa(empresaId ?? null);

  let id = c.id;
  if (id) {
    const { data } = await daEmpresa(
      admin.from(tabela).select("custom").eq("id", id),
    ).maybeSingle();
    const existe =
      ACOES_BASE.some((x) => x.id === id) ||
      catalogo.some((x) => x.id === id) ||
      (data as { custom: boolean } | null)?.custom === true;
    if (!existe) return fail("not_found", "Tarefa não encontrada.", 404, { requestId });
  } else {
    // O id novo não pode bater com o de nenhuma tarefa do padrão nem de nenhuma empresa.
    const { data: todos } = await admin.from("plataforma_guia_acoes").select("id");
    const { data: dasEmpresas } = await admin.from("guia_acoes_da_empresa").select("id");
    id =
      proximoIdDeTarefaPropria(c.fase!, c.area!, [
        ...ACOES_BASE.map((x) => x.id),
        ...((todos ?? []) as { id: string }[]).map((l) => l.id),
        ...((dasEmpresas ?? []) as { id: string }[]).map((l) => l.id),
      ]) ?? undefined;
    if (!id) {
      return fail("conflict", "Esta área já tem o máximo de tarefas novas.", 409, { requestId });
    }
  }

  const efetiva = catalogo.find((x) => x.id === id) ?? ACOES_BASE.find((x) => x.id === id);
  const idsDasSubtarefas = (efetiva?.configuracoes ?? []).map((k) => k.id);
  const campos: Record<string, unknown> = {
    id,
    ...(empresaId ? { organization_id: empresaId } : {}),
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

  const { error } = await admin
    .from(tabela)
    .upsert(campos, { onConflict: empresaId ? "organization_id,id" : "id" });
  if (error) {
    return fail("internal_error", "Não foi possível salvar a tarefa.", 500, { requestId });
  }
  esquecerCatalogoGuardado();
  void registrar("guia_config.acao_salva", e.ctx.user.id, requestId, id!, empresaId);
  return ok({ id }, { requestId, status: c.id ? 200 : 201 });
}

export async function DELETE(req: Request): Promise<Response> {
  const requestId = randomUUID();
  const e = await escrita(requestId);
  if (!e.ok) return e.response;
  const corpo = comEmpresa({ id: idSchema }).safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_error", "Dados inválidos.", 422, { requestId });
  const { id } = corpo.data;
  const { admin, tabela, daEmpresa, empresaId } = escopo(corpo.data.empresaId);
  const { catalogo } = await catalogoDaEmpresa(empresaId ?? null);
  // Tarefa criada NESTE escopo se apaga de vez; a que vem do código (ou do padrão, numa empresa) só se esconde.
  const { data: linha } = await daEmpresa(
    admin.from(tabela).select("custom").eq("id", id),
  ).maybeSingle();
  if (!catalogo.some((x) => x.id === id)) {
    return fail("not_found", "Tarefa não encontrada.", 404, { requestId });
  }
  const doCatalogo = (linha as { custom: boolean } | null)?.custom !== true;
  const agora = new Date().toISOString();
  const { error } = doCatalogo
    ? await admin.from(tabela).upsert(
        {
          id,
          ...(empresaId ? { organization_id: empresaId } : {}),
          oculta: true,
          updated_by: e.ctx.user.id,
          updated_at: agora,
        },
        { onConflict: empresaId ? "organization_id,id" : "id" },
      )
    : await daEmpresa(admin.from(tabela).delete().eq("id", id).eq("custom", true));
  if (error) return fail("internal_error", "Não foi possível excluir.", 500, { requestId });
  esquecerCatalogoGuardado();
  void registrar("guia_config.acao_removida", e.ctx.user.id, requestId, id, empresaId);
  return ok({ id }, { requestId });
}

export async function POST(req: Request): Promise<Response> {
  const requestId = randomUUID();
  const e = await escrita(requestId);
  if (!e.ok) return e.response;
  const corpo = comEmpresa({ id: idSchema }).safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_error", "Dados inválidos.", 422, { requestId });
  const { id } = corpo.data;
  const { admin, tabela, daEmpresa, empresaId } = escopo(corpo.data.empresaId);
  const { catalogo } = await catalogoDaEmpresa(empresaId ?? null);
  if (
    !ACOES_BASE.some((x) => x.id === id) &&
    !(empresaId && (await catalogoDaEmpresa(null)).catalogo.some((x) => x.id === id))
  ) {
    return fail("not_found", "Só tarefas do catálogo se restauram.", 404, { requestId });
  }
  // Desfaz as edições e a exclusão, mas MANTÉM a posição que a agência deu (a tarefa não pula de lugar).
  const limpa = await daEmpresa(
    admin
      .from(tabela)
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
      .eq("custom", false),
  );
  const apaga = limpa.error
    ? limpa
    : await daEmpresa(
        admin.from(tabela).delete().eq("id", id).eq("custom", false).is("posicao", null),
      );
  if (apaga.error) return fail("internal_error", "Não foi possível restaurar.", 500, { requestId });
  esquecerCatalogoGuardado();
  void registrar("guia_config.acao_restaurada", e.ctx.user.id, requestId, id, empresaId);
  return ok({ id }, { requestId });
}

const ordemSchema = comEmpresa({
  fase: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  area: z.enum(AREAS),
  ids: z.array(idSchema).min(1).max(100),
});

export async function PATCH(req: Request): Promise<Response> {
  const requestId = randomUUID();
  const e = await escrita(requestId);
  if (!e.ok) return e.response;
  const corpo = ordemSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_error", "Dados inválidos.", 422, { requestId });
  const { fase, area, ids } = corpo.data;
  const { admin, tabela, empresaId } = escopo(corpo.data.empresaId);
  const { catalogo } = await catalogoDaEmpresa(empresaId ?? null);
  // A lista tem de ser exatamente as tarefas desta fase e área, sem faltar nem sobrar.
  const atuais = catalogo.filter((x) => x.fase === fase && x.area === area).map((x) => x.id);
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
  const { error } = await admin.from(tabela).upsert(
    ids.map((id, i) => ({
      id,
      ...(empresaId ? { organization_id: empresaId } : {}),
      posicao: i + 1,
      updated_by: e.ctx.user.id,
      updated_at: agora,
    })),
    { onConflict: empresaId ? "organization_id,id" : "id" },
  );
  if (error) return fail("internal_error", "Não foi possível reordenar.", 500, { requestId });
  esquecerCatalogoGuardado();
  void registrar(
    "guia_config.acao_salva",
    e.ctx.user.id,
    requestId,
    `ordem ${fase}.${area}`,
    empresaId,
  );
  return ok({ ids }, { requestId });
}
