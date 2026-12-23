/** Peças de servidor das rotas do Guia: autorização (manager+) e leitura do corpo. */
import { randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";
import type { NextResponse } from "next/server";
import type { z } from "zod";

import { fail, type ApiError } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { catalogoDaEmpresa, comCatalogoDaEmpresa } from "./catalogo-guardado";
import { createClient } from "@/lib/supabase/server";

export type AutorizacaoDoGuia =
  | {
      ok: true;
      supabase: SupabaseClient;
      orgId: string;
      userId: string;
      requestId: string;
      /** Quantos ajustes da agência (padrão + os desta empresa) estão em vigor na trilha. */
      edicoesDoCatalogo: number;
    }
  | { ok: false; response: NextResponse<ApiError> };

/**
 * Piso `manager`, org ativa do cookie validado (NUNCA do corpo), client de SESSÃO (a RLS repete o
 * piso). `escrita` exige platform admin com scope full; leitura aceita qualquer scope.
 */
export async function autorizarGuia(escrita: boolean): Promise<AutorizacaoDoGuia> {
  const requestId = randomUUID();
  const authz = await requireRole("manager", {
    requestId,
    resource: "guia",
    allowPlatformAdmin: escrita ? true : "leitura",
  });
  if (!authz.ok) return { ok: false, response: authz.response };
  const { edicoes: edicoesDoCatalogo } = await catalogoDaEmpresa(authz.org.orgId);
  return {
    edicoesDoCatalogo,
    ok: true,
    supabase: await createClient(),
    orgId: authz.org.orgId,
    userId: authz.user.id,
    requestId,
  };
}

/**
 * Roda o miolo de uma rota com a trilha DESTA empresa em vigor: o catálogo em código, o padrão da
 * agência e os ajustes dela. Toda rota que usa a trilha (ações, marcas, tarefas, cronograma) usa isto.
 */
export const comTrilhaDaEmpresa = comCatalogoDaEmpresa;

export async function lerCorpo<S extends z.ZodType>(
  req: Request,
  schema: S,
  requestId: string,
): Promise<{ ok: true; dados: z.infer<S> } | { ok: false; response: NextResponse<ApiError> }> {
  const r = schema.safeParse(await req.json().catch(() => null));
  if (!r.success) {
    return {
      ok: false,
      response: fail("validation_failed", "Dados inválidos.", 422, { requestId }),
    };
  }
  return { ok: true, dados: r.data };
}

export const SEM_MIGRATION =
  "O banco ainda não recebeu a atualização do Guia (migration 0702). Peça para aplicá-la na VPS.";

export const SEM_IDEIAS =
  "O banco ainda não recebeu a atualização das ideias do Guia (migration 0704). Peça para aplicá-la na VPS.";

export const SEM_TRILHA =
  "O banco ainda não recebeu a atualização da Fase 0 e da trilha do Guia (migration 0708). Peça para aplicá-la na VPS.";

export const SEM_TAREFAS_DA_TRILHA =
  "O banco ainda não recebeu a atualização das tarefas da trilha (migration 0709). Peça para aplicá-la na VPS.";

export const SEM_ORDEM =
  "O banco ainda não recebeu a atualização da ordem das tarefas (migration 0737). Peça para aplicá-la na VPS.";

export const SEM_MOTORES =
  "O banco ainda não recebeu a atualização dos motores de aquisição (migration 0710). Peça para aplicá-la na VPS.";

export const SEM_RAIO_X =
  "O banco ainda não recebeu a atualização do Raio-X do cliente (migration 0711). Peça para aplicá-la na VPS.";

export const SEM_ESTUDOS =
  "O banco ainda não recebeu a atualização dos estudos com IA (migrations 0712 e 0713). Peça para aplicá-las na VPS.";

export const SEM_RASCUNHO_DO_CRONOGRAMA =
  "O banco ainda não recebeu a atualização do rascunho do cronograma (migration 0715). Peça para aplicá-la na VPS.";
