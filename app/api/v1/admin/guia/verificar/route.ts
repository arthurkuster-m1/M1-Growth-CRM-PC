/**
 * GET /api/v1/admin/guia/verificar — quais migrations do Guia (0708 a 0718) já estão no banco desta
 * instalação. Só platform admin; só leitura (consultas de contagem, sem ler dado de ninguém).
 */
import { randomUUID } from "node:crypto";

import { fail, ok } from "@/lib/api/wrappers";
import { requirePlatformAdmin } from "@/lib/auth/requirePlatformAdmin";
import { verificarMigrationsDoGuia } from "@/lib/guia/verificar-migrations";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const requestId = randomUUID();
  try {
    await requirePlatformAdmin();
  } catch {
    return fail("forbidden", "Platform admin required", 403, { requestId });
  }
  return ok({ migrations: await verificarMigrationsDoGuia() }, { requestId });
}
