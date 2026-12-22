/**
 * GET  /api/v1/marketing/conteudo/contas — as contas das redes conectadas (manager+). Sem a chave.
 * POST /api/v1/marketing/conteudo/contas — conecta (manager+). Sem `conta_id`, devolve as contas que
 *     a chave alcança, para a pessoa escolher, e não guarda nada. Com ele, confere de novo que a
 *     chave alcança aquela conta, guarda cifrado e faz a primeira leitura.
 */
import { type NextRequest } from "next/server";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { contaSchema } from "@/lib/conteudo/posts";
import { COLUNAS_DA_CONTA, lerConta, type ContaParaLer } from "@/lib/conteudo/posts-servidor";
import { autorizarConteudo, dadosInvalidos, erroDoConteudo } from "@/lib/conteudo/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { leitorDa } from "@/lib/redes-sociais";
import { FalhaDaRede, type ContaDaRede, type MotivoDaFalha } from "@/lib/redes-sociais/tipos";
import { createAdminClient } from "@/lib/supabase/admin";
import { encryptWebhookSecret } from "@/lib/webhooks/secrets";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
const NA_PRIMEIRA_LEITURA = 40;

const RECUSA: Record<MotivoDaFalha, string> = {
  chave: "A rede não aceitou esta chave. Confira se ela foi copiada inteira e se ainda vale.",
  permissao: "A chave vale, mas não tem permissão para ler os posts. Confira as permissões dela.",
  limite: "A rede pediu para esperar um pouco. Tente de novo em alguns minutos.",
  rede: "A rede não respondeu. Tente de novo em alguns minutos.",
};

export async function GET(): Promise<Response> {
  const a = await autorizarConteudo("manager", false);
  if (!a.ok) return a.response;
  // No Modo agência a empresa é outra: o papel que vale é o de lá, e aqui não há RLS para barrar.
  if (!a.podeEditar) {
    return fail("forbidden", a.t("Só a agência vê as contas conectadas."), 403, {
      requestId: a.requestId,
    });
  }
  // Só o servidor lê esta tabela (a chave mora nela): presa à empresa já conferida.
  const { data, error } = await createAdminClient()
    .from("conteudo_contas")
    .select("id, rede, nome, ultima_leitura, erro")
    .eq("organization_id", a.orgId)
    .order("created_at", { ascending: true })
    .limit(100);
  if (error) return erroDoConteudo(a, error, "Erro ao carregar as contas.");
  return ok({ contas: data ?? [] }, { requestId: a.requestId });
}

export async function POST(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const a = await autorizarConteudo("manager", true);
  if (!a.ok) return a.response;
  const corpo = contaSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return dadosInvalidos(a);
  const { rede, segredo, busca, conta_id } = corpo.data;

  let contas: ContaDaRede[];
  try {
    contas = await leitorDa(rede).contas(segredo, busca);
  } catch (e) {
    return dadosInvalidos(a, RECUSA[e instanceof FalhaDaRede ? e.motivo : "rede"]);
  }
  if (contas.length === 0) {
    return dadosInvalidos(
      a,
      rede === "youtube"
        ? "Não achei esse canal. Cole o link do canal ou o @ dele."
        : "A chave vale, mas não alcança nenhum Instagram profissional ligado a uma página.",
    );
  }
  if (!conta_id) return ok({ contas, conectada: null }, { requestId: a.requestId });
  const escolhida = contas.find((c) => c.id === conta_id);
  if (!escolhida) return dadosInvalidos(a, "Esta chave não alcança a conta escolhida.");

  const admin = createAdminClient();
  const segredo_cifrado = await encryptWebhookSecret(admin, segredo);
  if (!segredo_cifrado) {
    return fail("internal_error", a.t("Não deu para guardar a chave com segurança."), 500, {
      requestId: a.requestId,
    });
  }
  const { data, error } = await admin
    .from("conteudo_contas")
    .upsert(
      {
        organization_id: a.orgId,
        rede,
        externo_id: escolhida.id,
        nome: escolhida.nome.slice(0, 200),
        segredo_cifrado,
        erro: null,
        created_by: a.userId,
      },
      { onConflict: "organization_id,rede,externo_id" },
    )
    .select(COLUNAS_DA_CONTA)
    .single();
  if (error || !data) return erroDoConteudo(a, error, "Erro ao conectar a conta.");
  const conta = data as unknown as ContaParaLer;
  await audit({
    action: "conteudo_conta.connected",
    actorUserId: a.userId,
    organizationId: a.orgId,
    resourceType: "conteudo_contas",
    resourceId: conta.id,
    metadata: { rede, nome: escolhida.nome },
    requestId: a.requestId,
    bypassedRls: true,
  });
  const leitura = await lerConta(admin, conta, NA_PRIMEIRA_LEITURA);
  return ok(
    { contas, conectada: { id: conta.id, erro: leitura.erro } },
    { requestId: a.requestId },
  );
}
