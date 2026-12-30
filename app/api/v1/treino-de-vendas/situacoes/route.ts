/**
 * GET  /api/v1/treino-de-vendas/situacoes — as situações da empresa. O vendedor recebe só as aprovadas.
 * POST /api/v1/treino-de-vendas/situacoes — `{ acao: "aprovar" | "apagar", id }`, só o gerente.
 */
import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { acaoNaSituacaoSchema } from "@/lib/vendas/criar-com-ia";
import { lerSituacoesDaEmpresa } from "@/lib/vendas/criar-com-ia-servidor";
import { falhaDeVendas, lerOfertas, portaDeVendas } from "@/lib/vendas/guardado";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const porta = await portaDeVendas(false);
  if (!porta.ok) return porta.response;
  const { db, org, gerente, requestId } = porta;
  try {
    const [{ situacoes, semBanco }, ofertas] = await Promise.all([
      lerSituacoesDaEmpresa(db, org),
      lerOfertas(db, org),
    ]);
    const nomes = new Map(ofertas.map((o) => [o.chave, o.titulo]));
    return ok(
      {
        situacoes: situacoes
          .filter((s) => gerente || s.aprovada)
          .map(({ chaveDaOferta, ...s }) => ({
            ...s,
            oferta: (chaveDaOferta && nomes.get(chaveDaOferta)) || null,
          })),
        semBanco,
      },
      { requestId },
    );
  } catch (e) {
    return falhaDeVendas(e, requestId);
  }
}

export async function POST(req: Request): Promise<Response> {
  const porta = await portaDeVendas(true);
  if (!porta.ok) return porta.response;
  const { db, org, userId, gerente, requestId } = porta;
  if (!gerente) return fail("forbidden", "Só o gerente muda as situações.", 403, { requestId });
  const corpo = acaoNaSituacaoSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", "Dados inválidos.", 422, { requestId });
  const { acao, id } = corpo.data;
  const tabela = db.from("vendas_situacoes");
  const { data, error } = await (
    acao === "aprovar"
      ? tabela.update({ aprovada: true, updated_at: new Date().toISOString() })
      : tabela.delete()
  )
    .eq("organization_id", org)
    .eq("id", id)
    .select("id");
  if (error) return falhaDeVendas(error, requestId);
  if (!data.length) return fail("not_found", "Esta situação não existe mais.", 404, { requestId });
  void audit({
    action: acao === "aprovar" ? "vendas.situacao_aprovada" : "vendas.situacao_apagada",
    actorUserId: userId,
    organizationId: org,
    resourceType: "vendas_situacao",
    resourceId: id,
    requestId,
  });
  return ok({ id }, { requestId });
}
