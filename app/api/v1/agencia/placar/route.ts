/**
 * GET /api/v1/agencia/placar?semana=atual|passada  o placar da semana de cada cliente. Só da agência: não há
 * versão desta leitura para o cliente, nem no dossiê, nem em link público.
 * O service role só entra depois de `autorizarAgencia`; toda consulta é recortada pelos clientes da pessoa.
 */
import { z } from "zod";

import { lerPlacarDoCliente } from "@/lib/agencia/ler-placar";
import type { ClienteNoPlacar } from "@/lib/agencia/placar";
import { autorizarAgencia } from "@/lib/agencia/rota-da-agencia";
import { fail, ok } from "@/lib/api/wrappers";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const consulta = z.enum(["atual", "passada"]).default("atual");
/** Cada cliente são dezenas de contagens: três por vez não sobrecarregam o banco. */
const POR_VEZ = 3;

export async function GET(req: Request): Promise<Response> {
  const a = await autorizarAgencia();
  if (!a.ok) return a.response;
  const semana = consulta.safeParse(new URL(req.url).searchParams.get("semana") ?? undefined);
  if (!semana.success)
    return fail("validation_failed", "Semana inválida.", 422, { requestId: a.requestId });
  const db = createAdminClient();
  const orgs = await db
    .from("organizations")
    .select("id, timezone, currency")
    .in("id", a.ids)
    .limit(500);
  if (orgs.error)
    return fail("internal_error", "Erro ao ler o placar.", 500, { requestId: a.requestId });
  const porId = new Map((orgs.data ?? []).map((o) => [o.id as string, o]));
  const fila = a.ids.flatMap((id) => porId.get(id) ?? []);
  const clientes: ClienteNoPlacar[] = [];
  const falharam: string[] = [];
  for (let i = 0; i < fila.length; i += POR_VEZ) {
    const lidos = await Promise.all(
      fila.slice(i, i + POR_VEZ).map((o) =>
        lerPlacarDoCliente(db, o, semana.data).catch((e: unknown) => {
          logger.error("[agencia.placar] falhou", { orgId: o.id, erro: String(e) });
          falharam.push(o.id);
          return null;
        }),
      ),
    );
    clientes.push(...lidos.filter((x): x is ClienteNoPlacar => x !== null));
  }
  return ok({ clientes, falharam }, { requestId: a.requestId });
}
