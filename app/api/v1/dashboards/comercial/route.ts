/**
 * GET /api/v1/dashboards/comercial?de=&ate=&origem=&campanhas=id,id&responsavel= — o dashboard Comercial:
 * a jornada dos leads que CHEGARAM no período (abordagem, resposta, agendamento, comparecimento, venda),
 * o dinheiro que ficou em cada etapa, a equipe, as campanhas, as vendas fechadas e quem resgatar agora.
 * PUT — grava quanto vale uma venda na conta do dinheiro na mesa (manager+; `null` = a média das vendas).
 *
 * Toda a empresa lê os agregados (viewer+); a lista nominal de resgate é de agent+. As contas moram em
 * `lib/dashboards/comercial.ts` e a leitura em `lib/dashboards/comercial-servidor.ts`.
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { clienteDaRequisicao, ehRecusa } from "@/lib/agencia/cliente-da-requisicao";
import { fail, ok } from "@/lib/api/wrappers";
import { audit, isServiceRoleConfigured } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { roleAtLeast } from "@/lib/auth/types";
import { rotuloDoContato } from "@/lib/contacts/rotulo-do-contato";
import { lerHorario } from "@/lib/dashboards/atendimento";
import { media, mediana } from "@/lib/dashboards/business";
import {
  MOTIVOS_DE_RESGATE,
  chegadasForaDoHorario,
  desistimosCedo,
  faixasDeAbordagem,
  faixasDeResposta,
  lerValorEscolhido,
  montarJornada,
  motivoDeResgate,
  perdasPorEtapa,
  porCanal,
  porHora,
  porTentativa,
  resumirComercial,
  valorDeReferencia,
  valorDoLead,
  type Contexto,
  type Jornada,
  type MotivoDeResgate,
} from "@/lib/dashboards/comercial";
import {
  ErroDeLeitura,
  RESPONSAVEL_IA,
  filtrarLeads,
  lerCampanhasDoComercial,
  lerFatos,
  lerLeadsQueChegaram,
  lerVendasFechadas,
  responsavelDe,
  type LeadLido,
} from "@/lib/dashboards/comercial-servidor";
import { resumoDeFechamento } from "@/lib/dashboards/fechamento";
import { lerFechamento } from "@/lib/dashboards/fechamento-servidor";
import { diasEntre, periodoAnterior } from "@/lib/dashboards/trafego";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { chaveDoDia, inicioDoDia, somarDias } from "@/lib/inicio/datas";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const dia = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const uuid = z.string().uuid();
const consulta = z.object({
  de: dia,
  ate: dia,
  origem: z.enum(["captacao", "prospeccao", "todos"]).default("captacao"),
  responsavel: z.union([uuid, z.enum([RESPONSAVEL_IA, "sem"])]).optional(),
});

/** Para o valor médio de uma venda, olha as vendas dos últimos 180 dias. */
const DIAS_DA_MEDIA = 180;
/** Quantos leads de cada motivo entram na lista de resgate. */
const POR_MOTIVO = 25;

const reais = (l: Pick<LeadLido, "value_cents">) => (Number(l.value_cents) || 0) / 100;
const soma = (v: readonly number[]) => Math.round(v.reduce((a, b) => a + b, 0) * 100) / 100;
const diasAteFechar = (l: LeadLido) =>
  l.closed_at
    ? Math.max(0, (Date.parse(l.closed_at) - Date.parse(l.created_at)) / 86_400_000)
    : null;

async function nomesDaEquipe(ids: readonly string[]): Promise<Map<string, string>> {
  const nomes = new Map<string, string>([
    ["sem", "Sem responsável"],
    [RESPONSAVEL_IA, "Atendente IA"],
  ]);
  if (!isServiceRoleConfigured()) return nomes;
  const admin = createAdminClient();
  await Promise.all(
    ids.map(async (id) => {
      const { data } = await admin.auth.admin.getUserById(id);
      const nome = (data?.user?.user_metadata?.full_name as string | undefined)?.trim();
      if (nome) nomes.set(id, nome);
    }),
  );
  return nomes;
}

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "metrics" });
  if (!authz.ok) return authz.response;
  const params = req.nextUrl.searchParams;
  const q = consulta.safeParse({
    de: params.get("de"),
    ate: params.get("ate"),
    origem: params.get("origem") || undefined,
    responsavel: params.get("responsavel") || undefined,
  });
  if (!q.success || q.data.de > q.data.ate) {
    return fail("validation_failed", "Período inválido.", 422, { requestId });
  }
  const { de, ate } = q.data;
  const pedidas = (params.get("campanhas") ?? "")
    .split(",")
    .filter((v) => uuid.safeParse(v).success);
  // MODO AGÊNCIA: os dados de outro cliente (reconferido no servidor).
  const outro = await clienteDaRequisicao(authz.user, authz.org.orgId, false, (x) => x, requestId);
  if (outro && ehRecusa(outro)) return outro.response;
  const orgId = outro?.orgId ?? authz.org.orgId;
  const papel = outro ? (outro.role === "plataforma" ? "admin" : outro.role) : authz.org.role;
  const supabase = outro?.supabase ?? (await createClient());

  const { data: org } = await supabase
    .from("organizations")
    .select("timezone, settings")
    .eq("id", orgId)
    .maybeSingle();
  const fuso = (org?.timezone as string | null) || "America/Sao_Paulo";
  const agora = new Date();
  const hoje = chaveDoDia(agora, fuso);
  const contexto: Contexto = {
    agora: agora.getTime(),
    hoje,
    fuso,
    horario: lerHorario(((org?.settings ?? {}) as Record<string, unknown>).horario_de_atendimento),
  };
  const anterior = periodoAnterior(de, ate);
  const desde = inicioDoDia(anterior.de, fuso).toISOString();
  const antesDe = inicioDoDia(somarDias(ate, 1), fuso).toISOString();
  const inicioDaMedia = somarDias(hoje, -DIAS_DA_MEDIA);

  try {
    const campanhas = await lerCampanhasDoComercial(supabase, orgId);
    const filtro = {
      origem: q.data.origem,
      campanhas: pedidas,
      responsavel: q.data.responsavel ?? null,
    };
    const [chegaram, vendasLidas] = await Promise.all([
      lerLeadsQueChegaram(supabase, orgId, desde, antesDe, campanhas),
      lerVendasFechadas(
        supabase,
        orgId,
        inicioDoDia(anterior.de < inicioDaMedia ? anterior.de : inicioDaMedia, fuso).toISOString(),
        inicioDoDia(somarDias(ate > hoje ? ate : hoje, 1), fuso).toISOString(),
        campanhas,
      ),
    ]);
    const leads = filtrarLeads(chegaram.leads, filtro);
    const jornadas = (await lerFatos(supabase, orgId, leads, desde)).map((f) =>
      montarJornada(f, contexto),
    );
    const atual = jornadas.filter((j) => j.dia >= de);
    const antes = jornadas.filter((j) => j.dia < de);

    // Quanto vale uma venda, para dar valor a quem não tem valor na oportunidade.
    const escolhido = lerValorEscolhido(org?.settings);
    const referencia = valorDeReferencia(
      escolhido,
      vendasLidas
        .filter((v) => chaveDoDia(new Date(v.closed_at!), fuso) >= inicioDaMedia)
        .map(reais),
      chegaram.leads.map(reais),
    );
    const valor = referencia.valor;

    // As vendas FECHADAS no período (a data que vale é a do fechamento).
    const vendas = filtrarLeads(vendasLidas, filtro).map((v) => ({
      ...v,
      diaDoFechamento: chaveDoDia(new Date(v.closed_at!), fuso),
    }));
    const fechadas = vendas.filter((v) => v.diaDoFechamento >= de && v.diaDoFechamento <= ate);
    const fechadasAntes = vendas.filter(
      (v) => v.diaDoFechamento >= anterior.de && v.diaDoFechamento <= anterior.ate,
    );
    const fechamento = await lerFechamento(
      supabase,
      orgId,
      de,
      ate,
      fuso,
      fechadas.map((v) => v.id),
    );
    const ciclo = fechadas.map(diasAteFechar).filter((d): d is number => d !== null);
    const cicloAntes = fechadasAntes.map(diasAteFechar).filter((d): d is number => d !== null);

    const dias = diasEntre(de, ate).map((data) => {
      const r = resumirComercial(
        atual.filter((j) => j.dia === data),
        valor,
      );
      const doDia = fechadas.filter((v) => v.diaDoFechamento === data);
      return {
        data,
        leads: r.leads,
        abordados: r.abordados,
        responderam: r.responderam,
        agendaram: r.agendaram,
        compareceram: r.compareceram,
        tentativas: r.tentativas,
        vendas: doDia.length,
        faturado: soma(doDia.map(reais)),
      };
    });

    const agrupar = (
      chaveDaJornada: (j: Jornada) => string,
      chaveDaVenda: (v: LeadLido) => string,
      nome: (id: string) => string,
    ) => {
      const ids = new Set([...atual.map(chaveDaJornada), ...fechadas.map(chaveDaVenda)]);
      return [...ids]
        .map((id) => {
          const dele = fechadas.filter((v) => chaveDaVenda(v) === id);
          return {
            id,
            nome: nome(id),
            ...resumirComercial(
              atual.filter((j) => chaveDaJornada(j) === id),
              valor,
            ),
            vendasFechadas: dele.length,
            faturado: soma(dele.map(reais)),
          };
        })
        .sort((a, b) => b.faturado - a.faturado || b.leads - a.leads);
    };
    const responsaveis = new Set([
      ...[...chegaram.leads, ...vendasLidas].map((l) => responsavelDe(l) ?? "sem"),
      // O escolhido no filtro continua na lista mesmo sem lead no período novo.
      ...(q.data.responsavel ? [q.data.responsavel] : []),
    ]);
    const nomes = await nomesDaEquipe([...responsaveis].filter((id) => uuid.safeParse(id).success));
    const nomeDaPessoa = (id: string) => nomes.get(id) ?? "Membro da equipe";
    const nomeDaCampanha = (id: string) =>
      campanhas.find((c) => c.id === id)?.name ?? "Sem campanha";

    const motivos = new Map<string, Jornada[]>();
    for (const j of atual) {
      if (j.situacao !== "perdido") continue;
      const m = j.motivo?.trim() || "Sem motivo registrado";
      motivos.set(m, [...(motivos.get(m) ?? []), j]);
    }

    // Quem precisa de ação agora: contagem para todos; nomes só para quem atende.
    const porMotivo = new Map<MotivoDeResgate, Jornada[]>();
    for (const j of atual) {
      const m = motivoDeResgate(j, contexto);
      if (m) porMotivo.set(m, [...(porMotivo.get(m) ?? []), j]);
    }
    const escolhidosDaLista = roleAtLeast(papel, "agent")
      ? MOTIVOS_DE_RESGATE.flatMap((motivo) =>
          [...(porMotivo.get(motivo) ?? [])]
            .sort((a, b) => b.valor - a.valor || a.ultimoMovimento - b.ultimoMovimento)
            .slice(0, POR_MOTIVO)
            .map((j) => ({ motivo, j })),
        )
      : [];
    const idsDeContato = [
      ...new Set(escolhidosDaLista.flatMap(({ j }) => (j.contatoId ? [j.contatoId] : []))),
    ];
    const contatos = new Map<
      string,
      { name: string | null; display_name: string | null; phone_number: string | null }
    >();
    if (idsDeContato.length > 0) {
      const { data } = await supabase
        .from("contacts")
        .select("id, name, display_name, phone_number")
        .eq("organization_id", orgId)
        .in("id", idsDeContato);
      for (const c of (data ?? []) as Array<{
        id: string;
        name: string | null;
        display_name: string | null;
        phone_number: string | null;
      }>) {
        contatos.set(c.id, c);
      }
    }

    return ok(
      {
        de,
        ate,
        cortado: chegaram.cortado,
        /** Leads do período que a origem escolhida deixou de fora. */
        foraDaOrigem:
          pedidas.length > 0 || q.data.origem === "todos"
            ? 0
            : filtrarLeads(chegaram.leads, { ...filtro, origem: "todos" }).filter(
                (l) => chaveDoDia(new Date(l.created_at), fuso) >= de,
              ).length - atual.length,
        valorDaVenda: { ...referencia, podeEditar: roleAtLeast(papel, "manager") },
        atual: resumirComercial(atual, valor),
        anterior: resumirComercial(antes, valor),
        dias,
        perdas: perdasPorEtapa(atual, valor),
        faixasDeAbordagem: faixasDeAbordagem(atual),
        faixasDeResposta: faixasDeResposta(atual),
        porTentativa: porTentativa(atual),
        porCanal: porCanal(atual),
        porHora: porHora(atual, fuso),
        followup: {
          desistimosCedo: desistimosCedo(atual),
          vencidos: atual.filter((j) => j.proximoPassoVencido).length,
          semProximoPasso: atual.filter((j) => j.semProximoPasso).length,
          esperandoRetorno: atual.filter((j) => j.esperandoRetorno).length,
          foraDoHorario: chegadasForaDoHorario(atual, contexto),
          escreveramPrimeiro: atual.filter((j) => j.escreveuPrimeiro).length,
          semRegistro: atual.filter((j) => j.abordado && j.tentativas === 0).length,
        },
        motivos: [...motivos.entries()]
          .map(([motivo, l]) => ({
            motivo,
            leads: l.length,
            valor: resumirComercial(l, valor).dinheiroNaMesa,
          }))
          .sort((a, b) => b.leads - a.leads),
        equipe: agrupar(
          (j) => j.responsavelId ?? "sem",
          (v) => responsavelDe(v) ?? "sem",
          nomeDaPessoa,
        ),
        campanhas: agrupar(
          (j) => j.campanhaId ?? "sem",
          (v) => v.campanhaId ?? "sem",
          nomeDaCampanha,
        ),
        vendas: {
          fechamento: resumoDeFechamento(fechamento.vendas, fechamento.parcelas, hoje),
          anterior: {
            vendas: fechadasAntes.length,
            fechado: soma(fechadasAntes.map(reais)),
            ticketMedio: media(fechadasAntes.map(reais)),
          },
          cicloMediano: mediana(ciclo),
          cicloMedio: media(ciclo),
          cicloAnterior: mediana(cicloAntes),
        },
        resgate: {
          totais: MOTIVOS_DE_RESGATE.map((motivo) => ({
            motivo,
            leads: porMotivo.get(motivo)?.length ?? 0,
          })),
          lista: escolhidosDaLista.map(({ motivo, j }) => ({
            motivo,
            leadId: j.id,
            contatoId: j.contatoId,
            nome: rotuloDoContato(j.contatoId ? contatos.get(j.contatoId) : null),
            responsavel: nomeDaPessoa(j.responsavelId ?? "sem"),
            tentativas: j.tentativas,
            horasParado: Math.max(0, Math.round((contexto.agora - j.ultimoMovimento) / 3_600_000)),
            valor: valorDoLead(j, valor),
          })),
        },
        catalogo: {
          campanhas: campanhas.map((c) => ({ id: c.id, nome: c.name })),
          responsaveis: [...responsaveis]
            .map((id) => ({ id, nome: nomeDaPessoa(id) }))
            .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
        },
      },
      { requestId },
    );
  } catch (err) {
    if (!(err instanceof ErroDeLeitura)) throw err;
    logger.error("[dashboard-comercial] leitura falhou", {
      organization_id: orgId,
      request_id: requestId,
      error: err.message,
    });
    return fail("internal_error", "Erro ao carregar o comercial.", 500, { requestId });
  }
}

const valorSchema = z.object({
  /** Em centavos; `null` volta para a média das vendas. */
  valor_cents: z.number().int().min(1).max(100_000_000_000).nullable(),
});

export async function PUT(req: NextRequest): Promise<Response> {
  const negado = await requireSupportWrite();
  if (negado) return negado;
  const requestId = randomUUID();
  const authz = await requireRole("manager", { requestId, resource: "metrics" });
  if (!authz.ok) return authz.response;
  // MODO AGÊNCIA: a empresa de outro cliente (reconferida no servidor).
  const outro = await clienteDaRequisicao(authz.user, authz.org.orgId, true, (x) => x, requestId);
  if (outro && ehRecusa(outro)) return outro.response;
  const orgAlvo = outro?.orgId ?? authz.org.orgId;
  const corpo = valorSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) return fail("validation_failed", "Valor inválido.", 422, { requestId });

  // `organizations` só aceita escrita do cliente admin (a RLS recusa o membro em silêncio).
  const admin = createAdminClient();
  const { data: atual, error: erroDeLeitura } = await admin
    .from("organizations")
    .select("settings")
    .eq("id", orgAlvo)
    .maybeSingle();
  // Sem ler o que existe, gravar apagaria as outras configurações da empresa.
  if (erroDeLeitura || !atual) {
    return fail("internal_error", "Erro ao salvar o valor.", 500, { requestId });
  }
  const settings = (atual.settings ?? {}) as Record<string, unknown>;
  const { error } = await admin
    .from("organizations")
    .update({
      settings: {
        ...settings,
        dashboards: {
          ...((settings.dashboards as Record<string, unknown> | undefined) ?? {}),
          valor_da_venda_cents: corpo.data.valor_cents,
        },
      },
    })
    .eq("id", orgAlvo);
  if (error) return fail("internal_error", "Erro ao salvar o valor.", 500, { requestId });
  await audit({
    organizationId: orgAlvo,
    actorUserId: authz.user.id,
    action: "dashboards.sale_value_changed",
    resourceType: "organizations",
    resourceId: orgAlvo,
    requestId,
    metadata: { valor_cents: corpo.data.valor_cents },
  });
  return ok({ salvo: true }, { requestId });
}
