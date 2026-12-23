/**
 * A foto de perfil da PRÓPRIA pessoa.
 *
 * POST (multipart `file`) sobe a foto (o navegador já mandou recortada e reduzida) e grava o endereço
 * em `user_metadata.avatar_url`; DELETE tira a foto. Só mexe na pessoa logada: o id vem da sessão,
 * nunca do corpo. A ordem é a da logo da marca: sobe → grava → só então apaga a antiga (se ela for
 * nossa e desta pessoa — URL colada à mão nunca é apagada).
 */
import { randomUUID } from "node:crypto";
import type { NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { checkRateLimit } from "@/lib/ai/dispatcher/rate-limit";
import { audit } from "@/lib/audit";
import { loadAuthUser } from "@/lib/auth/server";
import { BUCKET_DE_LOGOS, baseDoStorage, urlPublicaDoLogo } from "@/lib/branding/logo";
import { extensaoDe, farejarTipo, pareceSvg } from "@/lib/branding/logo-arquivo";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { caminhoDaFotoNaUrl, caminhoNovoDaFoto, TAMANHO_MAXIMO_DA_FOTO } from "@/lib/perfil/foto";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { ipDoCliente } from "@/lib/http/ip-do-cliente";

export const dynamic = "force-dynamic";

const TETO_POR_USUARIO = 20;
const JANELA_SEGUNDOS = 300;

async function apagarSeForNossa(
  userId: string,
  urlAntiga: string | null | undefined,
): Promise<void> {
  const caminho = caminhoDaFotoNaUrl(urlAntiga, userId, baseDoStorage());
  if (!caminho) return;
  const { error } = await createAdminClient().storage.from(BUCKET_DE_LOGOS).remove([caminho]);
  if (error) logger.error("[perfil/foto] não apagou a foto antiga", { detalhe: error.message });
}

async function registrar(req: NextRequest, requestId: string, userId: string, acao: string) {
  await audit({
    action: "profile.updated",
    actorUserId: userId,
    organizationId: null,
    resourceType: "user",
    resourceId: userId,
    requestId,
    ip: ipDoCliente(req.headers),
    userAgent: req.headers.get("user-agent"),
    metadata: { fields_changed: ["avatar_url"], foto: acao },
  });
}

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;
  const requestId = randomUUID();

  const user = await loadAuthUser();
  if (!user)
    return fail("unauthenticated", "Sua sessão expirou. Entre de novo.", 401, { requestId });

  const limite = await checkRateLimit(`perfil-foto:${user.id}`, TETO_POR_USUARIO, JANELA_SEGUNDOS);
  if (!limite.allowed) {
    return fail("rate_limited", "Muitas trocas de foto seguidas. Tente em alguns minutos.", 429, {
      requestId,
      headers: { "Retry-After": String(JANELA_SEGUNDOS) },
    });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return fail("validation_failed", "Campo 'file' (multipart) obrigatório.", 422, { requestId });
  }
  if (file.size > TAMANHO_MAXIMO_DA_FOTO) {
    return fail("payload_too_large", "A foto precisa ter até 512 KB.", 413, { requestId });
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (pareceSvg(bytes)) {
    return fail("foto_svg_recusado", "SVG não é aceito. Envie uma foto em JPG ou PNG.", 415, {
      requestId,
    });
  }
  // O tipo sai dos BYTES, nunca do `file.type` (campo que quem envia escolhe).
  const tipo = farejarTipo(bytes);
  if (!tipo) {
    return fail("unsupported_media_type", "A foto precisa ser JPG ou PNG.", 415, { requestId });
  }

  const caminho = caminhoNovoDaFoto(user.id, extensaoDe(tipo));
  const { error: erroUp } = await createAdminClient()
    .storage.from(BUCKET_DE_LOGOS)
    .upload(caminho, bytes, { contentType: tipo, upsert: false });
  if (erroUp) {
    logger.error("[perfil/foto] upload falhou", { detalhe: erroUp.message, requestId });
    return fail("internal_error", "Erro ao subir a foto.", 500, { requestId });
  }

  const url = urlPublicaDoLogo(caminho, baseDoStorage());
  const antiga = user.avatar_url;
  const supabase = await createClient();
  const { error: erroGravar } = await supabase.auth.updateUser({ data: { avatar_url: url } });
  if (erroGravar) {
    // A gravação falhou DEPOIS do upload: o arquivo novo é que vira órfão, não o antigo.
    void createAdminClient().storage.from(BUCKET_DE_LOGOS).remove([caminho]);
    return fail("internal_error", "Não consegui salvar a foto agora.", 500, { requestId });
  }

  await apagarSeForNossa(user.id, antiga);
  await registrar(req, requestId, user.id, "definida");
  return ok({ avatar_url: url }, { requestId });
}

export async function DELETE(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;
  const requestId = randomUUID();

  const user = await loadAuthUser();
  if (!user)
    return fail("unauthenticated", "Sua sessão expirou. Entre de novo.", 401, { requestId });

  const antiga = user.avatar_url;
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ data: { avatar_url: null } });
  if (error)
    return fail("internal_error", "Não consegui remover a foto agora.", 500, { requestId });

  await apagarSeForNossa(user.id, antiga);
  await registrar(req, requestId, user.id, "removida");
  return ok({ avatar_url: null }, { requestId });
}
