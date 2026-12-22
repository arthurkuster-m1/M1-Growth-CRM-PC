/** GET /api/v1/marketing/conteudo/resultados — os números de todas as peças da empresa. */
import { ok } from "@/lib/api/wrappers";
import { COLUNAS_DO_RESULTADO, type ResultadoDaPeca } from "@/lib/conteudo/resultados";
import { autorizarConteudo, erroDoConteudo } from "@/lib/conteudo/servidor";

export const dynamic = "force-dynamic";
const PAGINA = 1000;
const MAXIMO_DE_PAGINAS = 10;

export async function GET(): Promise<Response> {
  const a = await autorizarConteudo("viewer", false);
  if (!a.ok) return a.response;
  const resultados: ResultadoDaPeca[] = [];
  // O PostgREST corta cada resposta em 1000 linhas: sem paginar, os totais sairiam menores calados.
  for (let i = 0; i < MAXIMO_DE_PAGINAS; i++) {
    const { data, error } = await a.supabase
      .from("conteudo_resultados")
      .select(COLUNAS_DO_RESULTADO)
      .eq("organization_id", a.orgId)
      .order("peca_id")
      .order("canal")
      .order("janela")
      .range(i * PAGINA, (i + 1) * PAGINA - 1);
    if (error) return erroDoConteudo(a, error, "Erro ao carregar os resultados.");
    resultados.push(...((data ?? []) as unknown as ResultadoDaPeca[]));
    if ((data ?? []).length < PAGINA) break;
  }
  return ok({ resultados }, { requestId: a.requestId });
}
