/** POST /api/v1/marketing/conteudo/pecas/importar — várias ideias de uma vez, no fim do banco (manager+). */
import { type NextRequest } from "next/server";

import { ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { importacaoDeIdeiasSchema } from "@/lib/conteudo/pecas";
import {
  autorizarConteudo,
  dadosInvalidos,
  erroDoConteudo,
  guardarLinhaDaPeca,
  nomesDasLinhas,
  proximaPosicao,
} from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const corpo = importacaoDeIdeiasSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const { ideias } = corpo.data;
  const base = await proximaPosicao(a, "conteudo_pecas");
  // Uma gravação só: ou entram todas, ou nenhuma. O ID de cada uma quem dá é o banco.
  const { error } = await a.supabase.from("conteudo_pecas").insert(
    ideias.map((ideia, i) => ({
      ...ideia,
      status: "ideia",
      organization_id: a.orgId,
      created_by: a.userId,
      position: base + i,
    })),
  );
  if (error) return erroDoConteudo(a, error, "Erro ao importar as ideias.");

  const existentes = new Set((await nomesDasLinhas(a)).map((l) => l.nome.toLowerCase()));
  const novas = [...new Set(ideias.map((i) => i.linha_editorial))].filter(
    (n): n is string => n !== null && !existentes.has(n.toLowerCase()),
  );
  for (const nome of novas) await guardarLinhaDaPeca(a, nome);

  const resumo = { ideias: ideias.length, linhas: novas.length };
  await audit({
    action: "conteudo_peca.imported",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_pecas",
    resourceId: a.orgId,
    metadata: resumo,
    requestId: a.requestId,
  });
  return ok(resumo, { requestId: a.requestId, status: 201 });
}
