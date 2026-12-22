/**
 * POST /api/v1/anotacoes/arquivos — sobe UM arquivo ou imagem (multipart `file`, até 25 MB) para as
 * páginas de anotação e devolve o NOME dele, que o bloco guarda.
 *
 * Só a agência (manager+) envia. O caminho nasce AQUI com a empresa da sessão. O tipo é sempre
 * gravado como binário: quem decide como o arquivo sai é a rota de leitura (imagem conhecida
 * aparece; o resto só baixa), então um HTML ou SVG disfarçado nunca roda no nosso endereço. Sem
 * auditoria: é conteúdo de página, salvo a cada pausa de digitação.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";

import { checkRateLimit } from "@/lib/ai/dispatcher/rate-limit";
import { nomeSeguro, TAMANHO_MAXIMO_DO_ARQUIVO } from "@/lib/anotacoes/midia/regras";
import { BUCKET_DAS_NOTAS, caminhoDoArquivo } from "@/lib/anotacoes/midia/servidor";
import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { traduzir } from "@/lib/i18n/dicionario";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const TETO_POR_USUARIO = 60;
const JANELA_SEGUNDOS = 300;

export async function POST(req: NextRequest): Promise<Response> {
  const supportDenied = await requireSupportWrite();
  if (supportDenied) return supportDenied;

  const requestId = randomUUID();
  const authz = await requireRole("manager", {
    requestId,
    resource: "notes_pages",
    allowPlatformAdmin: true,
  });
  if (!authz.ok) return authz.response;
  const t = (texto: string) => traduzir(texto, authz.user.idioma);

  const limite = await checkRateLimit(
    `notas-arquivo:${authz.user.id}`,
    TETO_POR_USUARIO,
    JANELA_SEGUNDOS,
  );
  if (!limite.allowed) {
    return fail("rate_limited", t("Muitos envios seguidos. Tente em alguns minutos."), 429, {
      requestId,
      headers: { "Retry-After": String(JANELA_SEGUNDOS) },
    });
  }

  // Recusa pelo tamanho declarado ANTES de bufferizar; o `file.size` abaixo é o check final.
  const declarado = Number(req.headers.get("content-length") ?? 0);
  if (declarado > TAMANHO_MAXIMO_DO_ARQUIVO + 1_048_576) {
    return fail("payload_too_large", t("O arquivo precisa ter até 25 MB."), 413, { requestId });
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return fail("validation_failed", t("Escolha um arquivo para enviar."), 422, { requestId });
  }
  if (file.size > TAMANHO_MAXIMO_DO_ARQUIVO) {
    return fail("payload_too_large", t("O arquivo precisa ter até 25 MB."), 413, { requestId });
  }

  const arquivo = `${randomUUID()}-${nomeSeguro(file.name)}`;
  const { error } = await createAdminClient()
    .storage.from(BUCKET_DAS_NOTAS)
    .upload(caminhoDoArquivo(authz.org.orgId, arquivo), new Uint8Array(await file.arrayBuffer()), {
      contentType: "application/octet-stream",
      upsert: false,
    });
  if (error) {
    logger.error("[anotacoes/arquivos] upload falhou", { detalhe: error.message, requestId });
    if (/bucket not found/i.test(error.message)) {
      return fail(
        "internal_error",
        t("O envio de arquivos ainda não está disponível neste servidor (falta a migration 0724)."),
        503,
        { requestId },
      );
    }
    return fail("internal_error", t("Erro ao enviar o arquivo."), 500, { requestId });
  }
  return ok({ arquivo }, { requestId, status: 201 });
}
