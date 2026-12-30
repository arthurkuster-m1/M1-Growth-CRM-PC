/** POST /api/v1/agenda/roteiros — cria um roteiro na biblioteca da empresa. Gerente em diante. */
import { randomUUID } from "node:crypto";

import { mudarRoteiros } from "@/lib/vendas/roteiros-guardados";
import { LIMITE_DE_ROTEIROS, guardarRoteiro } from "@/lib/vendas/roteiros";

import { lerRoteiroDoPedido } from "./corpo";

export const dynamic = "force-dynamic";

export async function POST(req: Request): Promise<Response> {
  const lido = await lerRoteiroDoPedido(req);
  if ("recusa" in lido) return lido.recusa;
  const id = randomUUID();
  return mudarRoteiros({ tipo: "roteiro_de_venda", id }, { criou: true }, (b) =>
    b.roteiros.length >= LIMITE_DE_ROTEIROS
      ? {
          status: 422,
          motivo: `Cabem até ${LIMITE_DE_ROTEIROS} roteiros. Apague um que não usa mais.`,
        }
      : guardarRoteiro(b, { id, ...lido.roteiro }),
  );
}
