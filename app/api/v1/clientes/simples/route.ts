/**
 * GET /api/v1/clientes/simples[?contato=<uuid>] — a lista do CRM SIMPLES (barbearia, salão, clínica): uma linha por
 * cliente, com a última visita, quantas vezes veio, quanto já pagou, o que deve e se já entrou em
 * contato. Sem funil e sem oportunidade. Leitura: qualquer pessoa da empresa.
 *
 * As contas moram em `lib/crm/clientes-simples.ts`; aqui só se lê o banco, em páginas de mil (o
 * teto por consulta da API do banco).
 */
import { randomUUID } from "node:crypto";
import { type NextRequest } from "next/server";
import { z } from "zod";

import { fail, ok } from "@/lib/api/wrappers";
import { requireRole } from "@/lib/auth/require-role";
import { roleAtLeast } from "@/lib/auth/types";
import { nomeDoContato } from "@/lib/contacts/rotulo-do-contato";
import { phoneForDisplay } from "@/lib/channels/phone-variants";
import { diaDaVisita, resumoDasVisitas, type ClienteSimples } from "@/lib/crm/clientes-simples";
import { chaveDoDia } from "@/lib/inicio/datas";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fusoUtilizavel } from "@/lib/tempo/fusos";

export const dynamic = "force-dynamic";

const PAGINA = 1000;
const MAXIMO_DE_CLIENTES = 5000;
const MAXIMO_DE_VISITAS = 20_000;

type Pagina = PromiseLike<{ data: unknown; error: unknown }>;

/** Lê tudo, de mil em mil, até o máximo. `null` = o banco recusou alguma página. */
async function lerTudo<T>(
  rodar: (de: number, ate: number) => Pagina,
  maximo: number,
): Promise<T[] | null> {
  const linhas: T[] = [];
  while (linhas.length < maximo) {
    const { data, error } = await rodar(linhas.length, linhas.length + PAGINA - 1);
    if (error) return null;
    const pagina = (data ?? []) as T[];
    linhas.push(...pagina);
    if (pagina.length < PAGINA) break;
  }
  return linhas;
}

interface Contato {
  id: string;
  name: string | null;
  display_name: string | null;
  phone_number: string | null;
  email: string | null;
  tags: string[] | null;
  created_at: string;
  ltv_cents: number | string | null;
  ltv_forecast_cents: number | string | null;
  proximo_vencimento: string | null;
  is_blocked: boolean | null;
  consent: { marketing?: { declined_at?: string | null } | null } | null;
}

export async function GET(req: NextRequest): Promise<Response> {
  const requestId = randomUUID();
  const authz = await requireRole("viewer", { requestId, resource: "contacts" });
  if (!authz.ok) return authz.response;
  // Um cliente só: a ficha dele e o painel do Inbox usam as mesmas contas da lista.
  const contato = new URL(req.url).searchParams.get("contato");
  if (contato !== null && !z.string().uuid().safeParse(contato).success) {
    return fail("validation_failed", "Parâmetros inválidos.", 422, { requestId });
  }
  const doContato = contato ? { contact_id: contato } : {};
  // O dinheiro é da equipe (atendente em diante), como nas demais telas de venda.
  const veDinheiro = roleAtLeast(authz.org.role, "agent");
  const orgId = authz.org.orgId;
  const fuso = fusoUtilizavel(authz.org.timezone);
  const agora = new Date();
  const hoje = chaveDoDia(agora, fuso);
  const supabase = await createClient();

  const [contatos, vendas, compromissos, futuros, conversas, recebidas] = await Promise.all([
    lerTudo<Contato>(
      (de, ate) =>
        supabase
          .from("contacts")
          .select(
            "id, name, display_name, phone_number, email, tags, created_at, ltv_cents, ltv_forecast_cents, proximo_vencimento, is_blocked, consent",
          )
          .eq("organization_id", orgId)
          .match(contato ? { id: contato } : {})
          .eq("kind", "person")
          .eq("is_personal", false)
          .eq("is_anonymized", false)
          .is("is_merged_into", null)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(de, ate),
      MAXIMO_DE_CLIENTES,
    ),
    // Uma venda = a oportunidade com ao menos uma parcela de pé (paga ou prevista).
    lerTudo<{
      contact_id: string;
      status: string;
      expected_close_date: string | null;
      paid_on: string | null;
      created_at: string;
      parcelas: Array<{ status: string }>;
    }>(
      (de, ate) =>
        supabase
          .from("crm_leads")
          .select(
            "contact_id, status, expected_close_date, paid_on, created_at, parcelas:crm_sale_payments!inner(status)",
          )
          .eq("organization_id", orgId)
          .not("contact_id", "is", null)
          .match(doContato)
          .neq("parcelas.status", "cancelada")
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .range(de, ate),
      MAXIMO_DE_VISITAS,
    ),
    lerTudo<{ contact_id: string; starts_at: string }>(
      (de, ate) =>
        supabase
          .from("calendar_appointments")
          .select("contact_id, starts_at")
          .eq("organization_id", orgId)
          .eq("status", "completed")
          .not("contact_id", "is", null)
          .match(doContato)
          .order("starts_at", { ascending: false })
          .order("id", { ascending: true })
          .range(de, ate),
      MAXIMO_DE_VISITAS,
    ),
    // O próximo horário de cada um: quem já marcou não precisa ser chamado de volta.
    lerTudo<{ contact_id: string; starts_at: string }>(
      (de, ate) =>
        supabase
          .from("calendar_appointments")
          .select("contact_id, starts_at")
          .eq("organization_id", orgId)
          .in("status", ["pending", "confirmed"])
          .gt("starts_at", agora.toISOString())
          .not("contact_id", "is", null)
          .match(doContato)
          .order("starts_at", { ascending: true })
          .order("id", { ascending: true })
          .range(de, ate),
      MAXIMO_DE_VISITAS,
    ),
    // Só as DATAS da conversa, e por isso com o cliente de serviço: o atendente que enxerga apenas
    // as conversas dele veria "ainda não falou" em quem está falando com um colega.
    lerTudo<{
      id: string;
      contact_id: string;
      last_inbound_at: string | null;
      last_outbound_at: string | null;
    }>(
      (de, ate) =>
        createAdminClient()
          .from("conversations")
          .select("id, contact_id, last_inbound_at, last_outbound_at")
          .eq("organization_id", orgId)
          .not("contact_id", "is", null)
          .match(doContato)
          .order("last_message_at", { ascending: false, nullsFirst: false })
          .order("id", { ascending: true })
          .range(de, ate),
      MAXIMO_DE_VISITAS,
    ),
    // O recebido no mês é da empresa toda: não interessa à ficha de um cliente.
    contato || !veDinheiro
      ? []
      : lerTudo<{ amount_cents: number | string }>(
          (de, ate) =>
            supabase
              .from("crm_sale_payments")
              .select("amount_cents")
              .eq("organization_id", orgId)
              .eq("status", "recebida")
              .gte("paid_on", `${hoje.slice(0, 7)}-01`)
              .lte("paid_on", hoje)
              .order("id", { ascending: true })
              .range(de, ate),
          MAXIMO_DE_VISITAS,
        ),
  ]);
  if (!contatos || !vendas || !conversas) {
    return fail("internal_error", "Erro ao carregar os clientes.", 500, { requestId });
  }

  const diasPorContato = new Map<string, string[]>();
  const somarDia = (contato: string, dia: string) => {
    const dias = diasPorContato.get(contato);
    if (dias) dias.push(dia);
    else diasPorContato.set(contato, [dia]);
  };
  for (const v of vendas) {
    // Venda cancelada só conta se algo foi pago (a pessoa esteve lá).
    if (v.status === "lost" && !v.parcelas.some((p) => p.status === "recebida")) continue;
    somarDia(
      v.contact_id,
      diaDaVisita(
        {
          atendida_em: v.expected_close_date,
          paga_em: v.paid_on,
          criada_em: chaveDoDia(new Date(v.created_at), fuso),
        },
        hoje,
      ),
    );
  }
  // Sem a Agenda (ou sem permissão nela), as vendas sozinhas já respondem.
  for (const c of compromissos ?? []) {
    const dia = chaveDoDia(new Date(c.starts_at), fuso);
    if (dia <= hoje) somarDia(c.contact_id, dia);
  }

  // Vêm em ordem de data: o primeiro de cada cliente é o próximo.
  const proximoHorario = new Map<string, string>();
  for (const f of futuros ?? []) {
    if (!proximoHorario.has(f.contact_id)) proximoHorario.set(f.contact_id, f.starts_at);
  }

  const conversaPorContato = new Map<
    string,
    { id: string; entrada: string | null; saida: boolean }
  >();
  for (const c of conversas) {
    const atual = conversaPorContato.get(c.contact_id);
    if (!atual) {
      conversaPorContato.set(c.contact_id, {
        id: c.id,
        entrada: c.last_inbound_at,
        saida: c.last_outbound_at !== null,
      });
      continue;
    }
    if (c.last_inbound_at && (!atual.entrada || c.last_inbound_at > atual.entrada)) {
      atual.entrada = c.last_inbound_at;
    }
    atual.saida ||= c.last_outbound_at !== null;
  }

  const clientes: ClienteSimples[] = contatos.map((c) => {
    const { visitas, ultima } = resumoDasVisitas(diasPorContato.get(c.id) ?? []);
    const conversa = conversaPorContato.get(c.id);
    const pago = veDinheiro ? Number(c.ltv_cents) || 0 : 0;
    const previsto = veDinheiro ? Number(c.ltv_forecast_cents) || 0 : 0;
    return {
      id: c.id,
      nome: nomeDoContato(c) ?? (c.phone_number ? phoneForDisplay(c.phone_number) : "Sem nome"),
      telefone: c.phone_number,
      email: c.email,
      tags: c.tags ?? [],
      entrou_em: c.created_at,
      ultima_visita: ultima,
      visitas,
      pago_cents: pago,
      em_aberto_cents: Math.max(0, previsto - pago),
      proximo_vencimento: veDinheiro ? c.proximo_vencimento : null,
      ultimo_contato: conversa?.entrada ?? null,
      ja_chamamos: conversa?.saida ?? false,
      conversa_id: conversa?.id ?? null,
      proximo_horario: proximoHorario.get(c.id) ?? null,
      nao_chamar: c.is_blocked === true || Boolean(c.consent?.marketing?.declined_at),
    };
  });

  return ok(
    {
      hoje,
      clientes,
      recebido_no_mes_cents: (recebidas ?? []).reduce(
        (s, p) => s + (Number(p.amount_cents) || 0),
        0,
      ),
      /** A empresa passou do teto da lista: a tela avisa que faltam clientes. */
      lista_incompleta: contatos.length >= MAXIMO_DE_CLIENTES,
      pode_editar: veDinheiro,
    },
    { requestId },
  );
}
