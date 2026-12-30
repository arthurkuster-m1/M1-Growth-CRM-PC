import "server-only";

import { randomUUID } from "node:crypto";

import { checkRateLimit } from "@/lib/ai/dispatcher/rate-limit";
import {
  NOME_DE_ARQUIVO_DE_NOTA,
  nomeSeguro,
  TAMANHO_MAXIMO_DO_ARQUIVO,
  TIPO_DA_IMAGEM,
} from "@/lib/anotacoes/midia/regras";
import { fail, ok } from "@/lib/api/wrappers";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Os arquivos do editor de anotações: o bucket PRIVADO `notas-arquivos` (migration 0724), caminho
 * `<empresa>/<uuid>-<nome>`. Quem chama já conferiu a pessoa e a empresa: ela vem sempre da sessão
 * (ou do Modo agência, reconferido), nunca do texto da página.
 */
export const BUCKET_DAS_NOTAS = "notas-arquivos";

export const caminhoDoArquivo = (orgId: string, nome: string): string => `${orgId}/${nome}`;

const TETO_POR_USUARIO = 60;
const JANELA_SEGUNDOS = 300;

/**
 * Guarda UM arquivo (multipart `file`, até 25 MB) e devolve o NOME dele, que o bloco guarda. O tipo é
 * sempre gravado como binário: quem decide como ele sai é a leitura (imagem conhecida aparece; o
 * resto só baixa), então um HTML ou SVG disfarçado nunca roda no nosso endereço.
 */
export async function receberArquivo(
  req: Request,
  quem: {
    userId: string;
    orgId: string;
    requestId: string;
    t: (texto: string) => string;
    /** Quem envia muitos arquivos de uma vez conta à parte (os slides da apresentação). */
    limite?: { nome: string; teto: number };
  },
): Promise<Response> {
  const { requestId, t } = quem;
  const limite = await checkRateLimit(
    `${quem.limite?.nome ?? "notas-arquivo"}:${quem.userId}`,
    quem.limite?.teto ?? TETO_POR_USUARIO,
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
    .upload(caminhoDoArquivo(quem.orgId, arquivo), new Uint8Array(await file.arrayBuffer()), {
      contentType: "application/octet-stream",
      upsert: false,
    });
  if (error) {
    logger.error("[notas-arquivos] upload falhou", { detalhe: error.message, requestId });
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

/** Entrega um arquivo da empresa já conferida. `baixar` força o download com aquele nome. */
export async function entregarArquivo(
  orgId: string,
  arquivo: string,
  baixar: string | null,
): Promise<Response> {
  if (!NOME_DE_ARQUIVO_DE_NOTA.test(arquivo)) return new Response(null, { status: 404 });
  const { data, error } = await createAdminClient()
    .storage.from(BUCKET_DAS_NOTAS)
    .download(caminhoDoArquivo(orgId, arquivo));
  if (error || !data) {
    if (error) logger.warn("[notas-arquivos] leitura falhou", { detalhe: error.message });
    return new Response(null, { status: 404 });
  }

  const extensao = arquivo.includes(".") ? arquivo.slice(arquivo.lastIndexOf(".") + 1) : "";
  const imagem = TIPO_DA_IMAGEM[extensao];
  const nome = (baixar || arquivo.slice(37)).replace(/[\r\n]/g, " ").slice(0, 200);
  return new Response(await data.arrayBuffer(), {
    headers: {
      "Content-Type": imagem ?? "application/octet-stream",
      ...(imagem && !baixar
        ? {}
        : { "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nome)}` }),
      "Cache-Control": "private, max-age=86400, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
