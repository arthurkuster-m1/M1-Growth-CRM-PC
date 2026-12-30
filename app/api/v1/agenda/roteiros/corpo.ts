import { fail } from "@/lib/api/wrappers";
import { TAMANHO_DO_ROTEIRO, roteiroSchema, type TextoDoRoteiro } from "@/lib/vendas/roteiros";

/** O roteiro que chegou no pedido, ou a recusa pronta. */
export async function lerRoteiroDoPedido(
  req: Request,
): Promise<{ roteiro: TextoDoRoteiro } | { recusa: Response }> {
  const corpo = roteiroSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success)
    return { recusa: fail("validation_failed", "Dê um nome ao roteiro e tente de novo.", 422) };
  if (JSON.stringify(corpo.data.documento).length > TAMANHO_DO_ROTEIRO)
    return {
      recusa: fail(
        "validation_failed",
        "Este roteiro ficou grande demais. Divida em dois ou tire uma parte.",
        422,
      ),
    };
  return { roteiro: corpo.data };
}
