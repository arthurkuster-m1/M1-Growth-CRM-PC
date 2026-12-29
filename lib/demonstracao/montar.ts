import { createHash, randomUUID } from "node:crypto";

import type { SupabaseClient } from "@supabase/supabase-js";

import { comPaginaPublica } from "@/lib/agenda/pagina-publica";
import { criarProfissionalSemAcesso, ehProfissionalSemAcesso } from "@/lib/agenda/profissionais";
import { comModeloDeCrm, DIAS_PARA_SUMIDO_NO_ESSENCIAL, MODELO_PADRAO } from "@/lib/crm/modelo";
import { chaveDoDia } from "@/lib/inicio/datas";
import { comSite } from "@/lib/site/site";

import {
  dadosDaDemonstracao,
  FUSO_DA_DEMONSTRACAO,
  NOME_DA_DEMONSTRACAO,
  PROFISSIONAIS,
  SERVICOS,
  SLUG_DA_DEMONSTRACAO,
} from "./dados";

/**
 * Cria a empresa de demonstração no plano Essencial, ou a refaz do zero com as datas de hoje.
 *
 * Só mexe em UMA empresa: a do endereço fixo E marcada com `settings.demonstracao`. Nada sai pelo
 * WhatsApp: as mensagens da Agenda nascem desligadas e o número das conversas de exemplo nasce
 * arquivado, sem serviço nenhum por trás.
 */
export type ResultadoDaDemonstracao =
  | { ok: true; id: string; slug: string; nome: string; refeita: boolean }
  | { ok: false; motivo: "sem_plano" | "ja_existe" | "endereco_ocupado" };

type Resposta<T> = { data: T | null; error: { message: string } | null };
function exigir<T>(passo: string, { data, error }: Resposta<T>): T {
  if (error || data === null) throw new Error(`${passo}: ${error?.message ?? "sem resposta"}`);
  return data;
}

async function apagar(admin: SupabaseClient, orgId: string): Promise<void> {
  const membros = exigir(
    "membros",
    await admin.from("user_organizations").select("user_id").eq("organization_id", orgId),
  );
  exigir("excluir", await admin.rpc("fn_excluir_organizacao", { p_org: orgId }));
  // Os profissionais de exemplo só existiam nela. Conta de gente de verdade nunca é apagada aqui.
  for (const { user_id: id } of membros as Array<{ user_id: string }>) {
    const { data } = await admin.auth.admin.getUserById(id);
    if (ehProfissionalSemAcesso(data.user)) await admin.auth.admin.deleteUser(id);
  }
}

export async function montarDemonstracao(
  admin: SupabaseClient,
  ator: { id: string; email: string },
  refazer: boolean,
  agora = new Date(),
): Promise<ResultadoDaDemonstracao> {
  // Antes da migration 0745 não há plano Essencial para mostrar.
  const { error: semPlano } = await admin.from("organizations").select("plano").limit(1);
  if (semPlano) return { ok: false, motivo: "sem_plano" };

  const { data: atual, error } = await admin
    .from("organizations")
    .select("id, settings")
    .eq("slug", SLUG_DA_DEMONSTRACAO)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (atual) {
    if ((atual.settings as Record<string, unknown> | null)?.demonstracao !== true)
      return { ok: false, motivo: "endereco_ocupado" };
    if (!refazer) return { ok: false, motivo: "ja_existe" };
    await apagar(admin, atual.id as string);
  }

  const pedido = {
    display_name: NOME_DA_DEMONSTRACAO,
    slug: SLUG_DA_DEMONSTRACAO,
    owner_email: ator.email.trim().toLowerCase(),
  };
  const org = exigir(
    "empresa",
    await admin.rpc("fn_create_tenant_with_owner", {
      p_actor: ator.id,
      p_key: randomUUID(),
      p_request: pedido,
      p_hash: createHash("sha256").update(JSON.stringify(pedido)).digest("hex"),
    }),
  ) as { id: string };
  try {
    await preencher(admin, org.id, ator.id, agora);
  } catch (erro) {
    // Pela metade não serve de exemplo: desfaz o que acabou de criar.
    await apagar(admin, org.id).catch(() => undefined);
    throw erro;
  }
  return {
    ok: true,
    id: org.id,
    slug: SLUG_DA_DEMONSTRACAO,
    nome: NOME_DA_DEMONSTRACAO,
    refeita: Boolean(atual),
  };
}

async function preencher(admin: SupabaseClient, org: string, ator: string, agora: Date) {
  const dados = dadosDaDemonstracao(agora);
  const iso = (d: Date) => d.toISOString();
  const doDia = (d: Date) => chaveDoDia(d, FUSO_DA_DEMONSTRACAO);
  const inserir = async (tabela: string, linhas: object[]) =>
    exigir(
      tabela,
      await admin
        .from(tabela)
        .insert(linhas.map((l) => ({ organization_id: org, ...l })))
        .select("*"),
    ) as Array<Record<string, unknown> & { id: string }>;

  const { settings } = exigir(
    "configurações",
    await admin.from("organizations").select("settings").eq("id", org).single(),
  ) as { settings: Record<string, unknown> };
  let novas: Record<string, unknown> = {
    ...settings,
    demonstracao: true,
    branding: { accent_hex: "#0f766e" },
  };
  novas = comSite(novas, {
    ativo: true,
    frase: "Página de demonstração: dados fictícios",
    sobre:
      "Esta é uma empresa de exemplo, criada para mostrar como o sistema funciona.\n\nServiços, preços e horários são inventados.",
    endereco: "Rua de Exemplo, 100",
  });
  novas = comPaginaPublica(novas, true);
  novas = comModeloDeCrm(novas, {
    ...MODELO_PADRAO,
    tipo: "simples",
    dias_para_sumido: DIAS_PARA_SUMIDO_NO_ESSENCIAL,
  });
  exigir(
    "plano",
    await admin
      .from("organizations")
      .update({
        plano: "essencial",
        timezone: FUSO_DA_DEMONSTRACAO,
        onboarded_at: iso(agora),
        settings: novas,
      })
      .eq("id", org)
      .select("id")
      .single(),
  );

  // Os serviços de fábrica dão lugar aos da barbearia.
  const { error: semLimpar } = await admin
    .from("calendar_event_types")
    .delete()
    .eq("organization_id", org);
  if (semLimpar) throw new Error(semLimpar.message);
  const profissionais: string[] = [];
  for (const nome of PROFISSIONAIS) {
    profissionais.push(
      await criarProfissionalSemAcesso(admin, { organizationId: org, nome, convidadoPor: ator }),
    );
  }

  const servicos = await inserir(
    "calendar_event_types",
    SERVICOS.map((s, i) => ({
      name: s.nome,
      slug: s.slug,
      category: "procedimento",
      location_kind: "in_person",
      duration_minutes: s.minutos,
      default_price_cents: s.preco,
      reminder_enabled: false,
      default_owner_user_id: profissionais[0]!,
      position: (i + 1) * 1000,
    })),
  );
  // Os dois atendem todos os serviços: sem isto a página de agendamento abre sem horário.
  await inserir(
    "calendar_event_type_attendants",
    servicos.flatMap((s) => profissionais.map((user_id) => ({ event_type_id: s.id, user_id }))),
  );

  await inserir(
    "attendant_availability",
    profissionais.map((user_id) => ({
      user_id,
      schedule: {
        timezone: FUSO_DA_DEMONSTRACAO,
        // Todos os dias: a demonstração tem agenda em qualquer dia da semana.
        windows: [0, 1, 2, 3, 4, 5, 6].map((dow) => ({ dow, start: "09:00", end: "20:00" })),
      },
    })),
  );

  const contatos = await inserir(
    "contacts",
    dados.clientes.map((c) => ({
      name: c.nome,
      display_name: c.nome,
      phone_number: c.telefone,
      source: "demonstracao",
      created_at: iso(c.entrouEm),
    })),
  );
  await inserir(
    "calendar_appointments",
    dados.atendimentos.map((a) => ({
      event_type_id: servicos[a.servico]!.id,
      title: `${SERVICOS[a.servico]!.nome} · ${dados.clientes[a.cliente]!.nome}`,
      starts_at: iso(a.inicio),
      ends_at: iso(a.fim),
      time_zone: FUSO_DA_DEMONSTRACAO,
      status: a.situacao,
      owner_user_id: profissionais[a.profissional]!,
      contact_id: contatos[a.cliente]!.id,
      location_kind: "in_person",
      created_by_kind: "user",
      created_by_user_id: ator,
      source: "ui",
    })),
  );

  const etapas = exigir(
    "etapas",
    await admin.from("crm_stages").select("id, slug, pipeline_id").eq("organization_id", org),
  ) as Array<{ id: string; slug: string; pipeline_id: string }>;
  const etapa = (slug: string) => {
    const e = etapas.find((x) => x.slug === slug);
    if (!e) throw new Error(`etapa ${slug} não existe`);
    return { stage_id: e.id, pipeline_id: e.pipeline_id };
  };
  await inserir(
    "crm_leads",
    dados.oportunidades.map((o, i) => ({
      ...etapa(o.etapa),
      contact_id: contatos[o.cliente]!.id,
      title: dados.clientes[o.cliente]!.nome,
      value_cents: SERVICOS[o.servico]!.preco,
      currency: "BRL",
      status: "open",
      position_in_stage: (i + 1) * 1000,
      created_at: iso(dados.clientes[o.cliente]!.entrouEm),
    })),
  );
  // Cada atendimento feito foi pago: é o que enche "quanto já gastou" de cada cliente.
  const pagos = dados.atendimentos.filter((a) => a.situacao === "completed");
  // O banco só aceita "Ganho" com pagamento: nasce aberta e o pagamento abaixo é que a leva até lá.
  const vendas = await inserir(
    "crm_leads",
    pagos.map((a, i) => ({
      ...etapa("novo"),
      contact_id: contatos[a.cliente]!.id,
      title: SERVICOS[a.servico]!.nome,
      value_cents: SERVICOS[a.servico]!.preco,
      currency: "BRL",
      status: "open",
      expected_close_date: doDia(a.fim),
      position_in_stage: (i + 1) * 1000,
      created_at: iso(a.fim),
    })),
  );
  await inserir(
    "crm_sale_payments",
    pagos.map((a, i) => ({
      lead_id: vendas[i]!.id,
      number: 1,
      due_on: doDia(a.fim),
      paid_on: doDia(a.fim),
      amount_cents: SERVICOS[a.servico]!.preco,
      status: "recebida",
    })),
  );
  // A venda foi fechada no dia do atendimento, não agora.
  await Promise.all(
    pagos.map(async (a, i) =>
      exigir(
        "data da venda",
        await admin
          .from("crm_leads")
          .update({ closed_at: iso(a.fim) })
          .eq("organization_id", org)
          .eq("id", vendas[i]!.id)
          .eq("status", "won")
          .select("id")
          .single(),
      ),
    ),
  );

  const [canal] = await inserir("channel_sessions", [
    {
      waha_session_name: `demonstracao_${org}`,
      // Sem segredo de verdade: este número não existe e nunca recebe nada.
      webhook_secret_encrypted: "\\x00",
      status: "STOPPED",
      display_name: "WhatsApp de exemplo",
      archived_at: iso(agora),
    },
  ]);
  const conversas = await inserir(
    "conversations",
    dados.conversas.map((c) => {
      const ultima = c.mensagens.at(-1)!;
      const da = (daEquipe: boolean) => {
        const m = c.mensagens.filter((x) => x.daEquipe === daEquipe).at(-1);
        return m ? iso(m.em) : null;
      };
      return {
        contact_id: contatos[c.cliente]!.id,
        channel_session_id: canal!.id,
        status: "open",
        last_message_at: iso(ultima.em),
        last_message_preview: ultima.texto,
        last_inbound_at: da(false),
        last_outbound_at: da(true),
        // A conversa já respondida é de quem respondeu; as outras esperam na fila.
        ...(ultima.daEquipe
          ? { assigned_to_user_id: ator, assignee_kind: "user", assigned_at: iso(ultima.em) }
          : {}),
        unread_count_for_assignee: ultima.daEquipe ? 0 : 1,
        created_at: iso(c.mensagens[0]!.em),
      };
    }),
  );
  await inserir(
    "messages",
    dados.conversas.flatMap((c, i) =>
      c.mensagens.map((m) => ({
        conversation_id: conversas[i]!.id,
        channel_session_id: canal!.id,
        contact_id: contatos[c.cliente]!.id,
        type: "text",
        direction: m.daEquipe ? "outbound" : "inbound",
        status: m.daEquipe ? "read" : "received",
        sent_via: "crm",
        sent_by_user_id: m.daEquipe ? ator : null,
        body: m.texto,
        sent_at: iso(m.em),
        created_at: iso(m.em),
      })),
    ),
  );

  // O que os gatilhos do banco anunciaram é passado inventado: ninguém recebe aviso disso.
  const { error: semCalar } = await admin
    .from("event_log")
    .update({ status: "done" })
    .eq("organization_id", org)
    .eq("status", "pending");
  if (semCalar) throw new Error(semCalar.message);
}
