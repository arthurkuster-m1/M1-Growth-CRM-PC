/** POST /api/v1/listas/previa  quantos clientes um filtro pega agora e a tabela deles. Não grava nada. */
import type { NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { linhasDaTabela } from "@/lib/listas/dados";
import { falhaDasListas, portaDasListas } from "@/lib/listas/api";
import { filtroSchema, passaNoFiltro } from "@/lib/listas/filtro";
import { comCampanhas, lerClientes } from "@/lib/listas/servidor";

export const dynamic = "force-dynamic";

const corpoSchema = z.strictObject({ filtro: filtroSchema });

export async function POST(req: NextRequest): Promise<Response> {
  // Só lê: o suporte em modo leitura também pode ver a prévia.
  const porta = await portaDasListas(false);
  if (!porta.ok) return porta.response;
  const { db, org, requestId } = porta;
  const corpo = corpoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) {
    return fail("validation_failed", "Confira os filtros.", 422, { requestId });
  }
  try {
    const agora = new Date();
    const todos = await comCampanhas(db, org, await lerClientes(db, org, agora), [
      corpo.data.filtro,
    ]);
    const achados = todos.filter((c) => passaNoFiltro(c, corpo.data.filtro, agora));
    return ok(
      {
        total: achados.length,
        amostra: achados.slice(0, 8).map((c) => c.nome),
        linhas: await linhasDaTabela(
          db,
          org,
          achados.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).slice(0, 200),
          agora,
        ),
      },
      { requestId },
    );
  } catch (e) {
    return falhaDasListas(e, requestId);
  }
}
