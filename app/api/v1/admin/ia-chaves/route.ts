/**
 * /api/v1/admin/ia-chaves — as chaves de IA da AGÊNCIA (nível da instalação, só platform admin).
 * GET lista chaves e clientes (nunca devolve a chave). POST cadastra uma chave: valida junto ao
 * provedor, cifra e grava.
 */
import { randomUUID } from "node:crypto";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import {
  falhaDaEscritaDePlatformAdmin,
  requirePlatformAdmin,
  requirePlatformAdminEscrita,
} from "@/lib/auth/requirePlatformAdmin";
import { criarChave, listarChaves, listarClientes } from "@/lib/ia-da-agencia/servidor";
import { novaChaveSchema } from "@/lib/ia-da-agencia/tipos";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  try {
    await requirePlatformAdmin();
  } catch {
    return fail("forbidden", "Platform admin required", 403, { requestId });
  }
  try {
    const [chaves, clientes] = await Promise.all([listarChaves(), listarClientes()]);
    return ok({ chaves, clientes }, { requestId });
  } catch {
    return fail("internal_error", "Não deu para ler as chaves.", 500, { requestId });
  }
}

export async function POST(req: Request): Promise<Response> {
  const requestId = randomUUID();
  let ctx: Awaited<ReturnType<typeof requirePlatformAdminEscrita>>;
  try {
    ctx = await requirePlatformAdminEscrita();
  } catch (err) {
    return falhaDaEscritaDePlatformAdmin(err, requestId);
  }
  const json: unknown = await req.json().catch(() => null);
  const corpo = novaChaveSchema.safeParse(json);
  if (!corpo.success) return fail("validation_error", "Dados inválidos.", 422, { requestId });
  const r = await criarChave({ ...corpo.data, userId: ctx.user.id });
  if (!r.ok) {
    if (r.motivo === "chave_recusada") {
      return fail(
        "validation_error",
        "O provedor não aceitou esta chave. Confira se copiou inteira.",
        422,
        { requestId },
      );
    }
    if (r.motivo === "nome_em_uso") {
      return fail("conflict", "Já existe uma chave com esse nome.", 409, { requestId });
    }
    return fail("internal_error", "Não deu para guardar a chave.", 500, { requestId });
  }
  void audit({
    action: "ia_agencia.chave_criada",
    actorUserId: ctx.user.id,
    actingAsPlatformAdmin: true,
    bypassedRls: true,
    requestId,
    resourceType: "plataforma_ia_chaves",
    resourceId: r.id,
    metadata: { provider: corpo.data.provider, label: corpo.data.label },
  });
  return ok({ id: r.id }, { requestId, status: 201 });
}
