/**
 * GET /api/v1/treino-de-vendas/metodos — as lições e as técnicas que a agência editou, por id; as que quem pergunta já fez (acertou
 * o exercício, sem prazo); e se pode editar.
 * Vendedor em diante. A edição é em `/api/v1/admin/vendas/licoes`.
 */
import { ok } from "@/lib/api/wrappers";
import { requirePlatformAdminEscrita } from "@/lib/auth/requirePlatformAdmin";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { falhaDeVendas, faltaOBanco, portaDeVendas } from "@/lib/vendas/guardado";
import { itemDaLicao, licaoDoItem, LICOES } from "@/lib/vendas/metodos";
import { lerLicoesEditadas } from "@/lib/vendas/metodos-guardados";
import { TECNICAS } from "@/lib/vendas/tecnicas";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const porta = await portaDeVendas(false);
  if (!porta.ok) return porta.response;
  const { db, org, userId, requestId } = porta;
  try {
    const [{ disponivel, editadas, tecnicasEditadas }, daAgencia, treinos] = await Promise.all([
      lerLicoesEditadas(),
      // Quem não é da agência cai no segundo caminho: lê e faz, mas não edita.
      requirePlatformAdminEscrita().then(
        async () => (await requireSupportWrite()) === null,
        () => false,
      ),
      db
        .from("vendas_treinos")
        .select("item")
        .eq("organization_id", org)
        .eq("user_id", userId)
        .eq("resultado", 2)
        .in(
          "item",
          [...LICOES, ...TECNICAS].map((l) => itemDaLicao(l.id)),
        )
        .limit(1000),
    ]);
    // Sem a 0748 as lições abrem; só não há o que já foi feito.
    if (treinos.error && !faltaOBanco(treinos.error)) throw new Error(treinos.error.message);
    const feitas = [...new Set((treinos.data ?? []).map((t) => licaoDoItem(t.item as string)))];
    return ok(
      { editadas, tecnicasEditadas, feitas, podeEditar: daAgencia && disponivel },
      { requestId },
    );
  } catch (e) {
    return falhaDeVendas(e, requestId);
  }
}
