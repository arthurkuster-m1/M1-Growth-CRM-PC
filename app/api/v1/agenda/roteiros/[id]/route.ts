/**
 * /api/v1/agenda/roteiros/<id> — um roteiro da empresa. Gerente em diante.
 *   PUT    grava o texto: vale na hora em todo tipo de agendamento que usa este roteiro.
 *   DELETE apaga; quem usava volta para o roteiro básico.
 */
import { apagarRoteiro, guardarRoteiro } from "@/lib/vendas/roteiros";
import { mudarRoteiros } from "@/lib/vendas/roteiros-guardados";

import { lerRoteiroDoPedido } from "../corpo";

export const dynamic = "force-dynamic";

type Contexto = { params: Promise<{ id: string }> };
const NAO_EXISTE = { status: 404, motivo: "Este roteiro não existe mais." } as const;

export async function PUT(req: Request, { params }: Contexto): Promise<Response> {
  const { id } = await params;
  const lido = await lerRoteiroDoPedido(req);
  if ("recusa" in lido) return lido.recusa;
  return mudarRoteiros({ tipo: "roteiro_de_venda", id }, { editou: true }, (b) =>
    b.roteiros.some((r) => r.id === id) ? guardarRoteiro(b, { id, ...lido.roteiro }) : NAO_EXISTE,
  );
}

export async function DELETE(_req: Request, { params }: Contexto): Promise<Response> {
  const { id } = await params;
  return mudarRoteiros({ tipo: "roteiro_de_venda", id }, { apagou: true }, (b) =>
    b.roteiros.some((r) => r.id === id) ? apagarRoteiro(b, id) : NAO_EXISTE,
  );
}
