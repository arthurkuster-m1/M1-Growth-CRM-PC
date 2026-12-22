/**
 * GET  /api/v1/marketing/conteudo/pecas — as peças da empresa, sem o texto (o cliente só recebe o
 *      que já foi enviado para ele).
 * POST /api/v1/marketing/conteudo/pecas — nova ideia ou peça (manager+).
 */
import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { canaisEmUso } from "@/lib/conteudo/config";
import {
  COLUNAS_DA_PECA,
  COLUNAS_RESUMIDAS,
  novaPecaSchema,
  pecaDaLinha,
  resumoDaLinha,
  semCamposInternos,
  VISIVEIS_AO_CLIENTE,
  type PecaResumida,
} from "@/lib/conteudo/pecas";
import {
  autorizarConteudo,
  carregarConfig,
  dadosInvalidos,
  erroDoConteudo,
  guardarLinhaDaPeca,
  leituraDoConteudo,
  nomesDasLinhas,
  pecasEmAjusteParaOCliente,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";
/** O banco devolve no máximo 1.000 por vez: com muitas peças por dia, a lista vem em páginas. */
const PAGINA = 1000;
const MAXIMO_DE_PAGINAS = 10;

export async function GET(): Promise<Response> {
  const a = await autorizarConteudo("viewer", false);
  if (!a.ok) return a.response;
  let pecas: PecaResumida[] = [];
  for (let i = 0; i < MAXIMO_DE_PAGINAS; i++) {
    let consulta = leituraDoConteudo(a)
      .from("conteudo_pecas")
      .select(COLUNAS_RESUMIDAS)
      .eq("organization_id", a.orgId);
    if (!a.podeEditar) consulta = consulta.in("status", [...VISIVEIS_AO_CLIENTE]);
    const { data, error } = await consulta
      .order("position", { ascending: true })
      .order("id")
      .range(i * PAGINA, (i + 1) * PAGINA - 1);
    if (error) return erroDoConteudo(a, error, "Erro ao carregar as peças.");
    pecas.push(...(data ?? []).map((l) => resumoDaLinha(l as unknown as Record<string, unknown>)));
    if ((data ?? []).length < PAGINA) break;
  }
  if (!a.podeEditar) {
    const emAjuste = await pecasEmAjusteParaOCliente(a.orgId);
    if (emAjuste.erro) return erroDoConteudo(a, emAjuste.erro, "Erro ao carregar as peças.");
    pecas = [
      ...pecas.map(semCamposInternos),
      // só o resumo: o texto vem ao abrir a peça
      ...emAjuste.pecas.map((p) => resumoDaLinha(p as unknown as Record<string, unknown>)),
    ].sort((x, y) => x.position - y.position);
  }
  const { config, erro } = await carregarConfig(a);
  if (erro) return erroDoConteudo(a, erro, "Erro ao carregar as peças.");
  const linhas = a.podeEditar ? await nomesDasLinhas(a) : [];
  return ok(
    {
      pecas,
      linhas: linhas.map((l) => l.nome),
      canais: canaisEmUso(config),
      pode_editar: a.podeEditar,
    },
    { requestId: a.requestId },
  );
}

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const corpo = novaPecaSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  // A nova entra no fim da ordem manual, mesmo que a última tenha sido arrastada para longe.
  const { data: ultima, error: erroDaUltima } = await a.supabase
    .from("conteudo_pecas")
    .select("position")
    .eq("organization_id", a.orgId)
    .order("position", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (erroDaUltima) return erroDoConteudo(a, erroDaUltima, "Erro ao salvar a peça.");
  const { data, error } = await a.supabase
    .from("conteudo_pecas")
    .insert({
      ...corpo.data,
      organization_id: a.orgId,
      created_by: a.userId,
      position: ultima ? Number(ultima.position) + 1 : 1,
    })
    .select(COLUNAS_DA_PECA)
    .single();
  if (error || !data) return erroDoConteudo(a, error, "Erro ao salvar a peça.");
  const peca = pecaDaLinha(data as unknown as Record<string, unknown>);
  await guardarLinhaDaPeca(a, corpo.data.linha_editorial);
  await audit({
    action: "conteudo_peca.created",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_pecas",
    resourceId: peca.id,
    metadata: { status: peca.status },
    requestId: a.requestId,
  });
  return ok({ peca }, { requestId: a.requestId, status: 201 });
}
