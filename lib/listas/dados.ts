/** A leitura do que as regras livres e a tabela precisam. Toda consulta filtra `organization_id`. */
import type { SupabaseClient } from "@supabase/supabase-js";

import { lerTodas } from "@/lib/financas/servidor";

import type { ColunaDaLista, LinhaDaTabela } from "./colunas";
import { DADOS_VAZIOS, type Dados, type Fonte, type Lead } from "./regras";
import type { ClienteDaLista } from "./servidor";

type Linha = Record<string, unknown>;

const texto = (v: unknown) => (typeof v === "string" && v ? v : null);
const objeto = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** A ordem precisa ser única, senão a paginação repete ou pula linhas. */
const ORDEM: Record<string, string[]> = {
  crm_listas_contatos: ["contact_id", "lista_id"],
  user_organizations: ["user_id"],
};

/** Lê tudo da empresa; com `ids`, só as linhas deles, em lotes. */
export async function ler(
  db: SupabaseClient,
  org: string,
  tabela: string,
  colunas: string,
  coluna: string,
  ids: readonly string[] | null,
): Promise<Linha[]> {
  const lotes: Array<readonly string[] | null> = [];
  if (!ids) lotes.push(null);
  else for (let i = 0; i < ids.length; i += 100) lotes.push(ids.slice(i, i + 100));
  const saida: Linha[] = [];
  for (const lote of lotes) {
    const r = await lerTodas<Linha>((de, ate) => {
      let q = db.from(tabela).select(colunas).eq("organization_id", org);
      if (lote) q = q.in(coluna, lote);
      for (const o of ORDEM[tabela] ?? ["id"]) q = q.order(o);
      return q.range(de, ate) as never;
    });
    if (r.error) throw new Error(`${tabela}: ${r.error.message}`);
    saida.push(...r.data);
  }
  return saida;
}

/** Acima disto lê a empresa inteira de uma vez, em vez de lotes. */
const POUCOS = 500;

/** Preenche `cliente.dados` só com as fontes pedidas. */
export async function carregarDados(
  db: SupabaseClient,
  org: string,
  clientes: ClienteDaLista[],
  pedidas: Iterable<Fonte>,
): Promise<ClienteDaLista[]> {
  const fontes = new Set(pedidas);
  if (fontes.size === 0 || clientes.length === 0) return clientes;
  const ids = clientes.length <= POUCOS ? clientes.map((c) => c.id) : null;
  const porId = new Map<string, Dados>();
  for (const c of clientes) {
    c.dados = {
      ...DADOS_VAZIOS,
      compras: [],
      produtos: [],
      formas: [],
      a_vencer: [],
      atendimentos: [],
      anuncios: [],
      leads: [],
      disparos: [],
      respostas: [],
      campos: {},
      listas: [],
    };
    porId.set(c.id, c.dados);
  }
  const de = (l: Linha) => porId.get(l.contact_id as string);
  const hoje = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);

  if (fontes.has("funil") || fontes.has("vendas")) {
    const leads = await ler(
      db,
      org,
      "crm_leads",
      "id, contact_id, pipeline_id, stage_id, status, lost_reason, owner_user_id, value_cents, stage_changed_at, created_at, demand_campaign_id, demand_landing_page_id, demand_creative_id, source_metadata, custom_fields, is_recurring, nome_da_venda",
      "contact_id",
      ids,
    );
    const donoDoLead = new Map<string, Dados>();
    const statusDoLead = new Map<string, unknown>();
    for (const l of leads) {
      const d = de(l);
      if (!d) continue;
      donoDoLead.set(l.id as string, d);
      statusDoLead.set(l.id as string, l.status);
      const meta = objeto(l.source_metadata);
      const lead: Lead = {
        funil_id: String(l.pipeline_id),
        etapa_id: String(l.stage_id),
        status: String(l.status),
        motivo: texto(l.lost_reason),
        responsavel: texto(l.owner_user_id),
        valor: Number(l.value_cents) || 0,
        etapa_desde: texto(l.stage_changed_at),
        criado: String(l.created_at),
        campanha_id: texto(l.demand_campaign_id),
        landing_id: texto(l.demand_landing_page_id),
        criativo_id: texto(l.demand_creative_id),
        anuncio_id: texto(meta.ad_id),
        utm_source: texto(meta.utm_source),
        utm_campaign: texto(meta.utm_campaign),
        campos: objeto(l.custom_fields),
      };
      d.leads.push(lead);
      if (l.is_recurring === true) d.recorrente = true;
      if (l.status === "won" && texto(l.nome_da_venda)) d.produtos.push(String(l.nome_da_venda));
    }

    if (fontes.has("vendas")) {
      const leadIds = ids ? [...donoDoLead.keys()] : null;
      const [parcelas, itens] = await Promise.all([
        ler(
          db,
          org,
          "crm_sale_payments",
          "lead_id, due_on, paid_on, amount_cents, status, forma",
          "lead_id",
          leadIds,
        ),
        ler(db, org, "crm_sale_items", "lead_id, product_name", "lead_id", leadIds),
      ]);
      // Uma compra é um negócio com ao menos uma parcela recebida.
      const compras = new Map<string, { em: string; cents: number }>();
      for (const p of parcelas) {
        const id = p.lead_id as string;
        const d = donoDoLead.get(id);
        if (!d) continue;
        const valor = Number(p.amount_cents) || 0;
        if (p.status === "recebida" && texto(p.paid_on)) {
          const c = compras.get(id) ?? { em: String(p.paid_on), cents: 0 };
          if (String(p.paid_on) < c.em) c.em = String(p.paid_on);
          c.cents += valor;
          compras.set(id, c);
          if (texto(p.forma)) d.formas.push(String(p.forma));
        } else if (p.status === "prevista" && statusDoLead.get(id) !== "lost" && valor > 0) {
          d.em_aberto += valor;
          if (String(p.due_on) >= hoje) d.a_vencer.push(String(p.due_on));
        }
      }
      for (const [id, c] of compras) donoDoLead.get(id)!.compras.push(c);
      for (const i of itens) {
        const id = i.lead_id as string;
        if (compras.has(id) && texto(i.product_name)) {
          donoDoLead.get(id)?.produtos.push(String(i.product_name));
        }
      }
    }
  }

  if (fontes.has("conversas")) {
    for (const c of await ler(
      db,
      org,
      "conversations",
      "contact_id, last_outbound_at, last_message_at, awaiting_since",
      "contact_id",
      ids,
    )) {
      const d = de(c);
      if (!d) continue;
      const nossa = texto(c.last_outbound_at);
      if (nossa && (!d.msg_nossa || nossa > d.msg_nossa)) d.msg_nossa = nossa;
      if (c.awaiting_since) d.aguardando = true;
      if (c.last_message_at) d.conversou = true;
    }
  }

  if (fontes.has("agenda")) {
    for (const a of await ler(
      db,
      org,
      "calendar_appointments",
      "contact_id, status, starts_at, event_type_id, owner_user_id",
      "contact_id",
      ids,
    )) {
      de(a)?.atendimentos.push({
        em: String(a.starts_at),
        status: String(a.status),
        tipo: texto(a.event_type_id),
        profissional: texto(a.owner_user_id),
      });
    }
  }

  if (fontes.has("disparos")) {
    for (const r of await ler(
      db,
      org,
      "campaign_recipients",
      "contact_id, sent_at, replied_at",
      "contact_id",
      ids,
    )) {
      const d = de(r);
      if (texto(r.sent_at)) d?.disparos.push(String(r.sent_at));
      if (texto(r.replied_at)) d?.respostas.push(String(r.replied_at));
    }
  }

  if (fontes.has("listas")) {
    for (const l of await ler(
      db,
      org,
      "crm_listas_contatos",
      "contact_id, lista_id",
      "contact_id",
      ids,
    )) {
      de(l)?.listas.push(String(l.lista_id));
    }
  }

  if (fontes.has("tarefas")) {
    for (const t of await ler(
      db,
      org,
      "crm_tasks",
      "contact_id, status, due_date",
      "contact_id",
      ids,
    )) {
      const d = de(t);
      if (!d || (t.status !== "pending" && t.status !== "in_progress")) continue;
      d.tarefa_aberta = true;
      if (texto(t.due_date) && String(t.due_date).slice(0, 10) < hoje) d.tarefa_atrasada = true;
    }
  }

  if (fontes.has("envios")) {
    for (const s of await ler(db, org, "campaign_suppressions", "contact_id", "contact_id", ids)) {
      const d = de(s);
      if (d) d.fora_dos_envios = true;
    }
    for (const c of clientes) if (c.bloqueado) c.dados!.fora_dos_envios = true;
  }

  if (fontes.has("contato")) {
    for (const c of await ler(
      db,
      org,
      "contacts",
      "id, source, source_metadata, email, birthdate, birthday_md, custom_fields",
      "id",
      ids,
    )) {
      const d = porId.get(c.id as string);
      if (!d) continue;
      d.origem = texto(c.source);
      d.email = texto(c.email);
      d.nascimento = texto(c.birthdate)?.slice(5, 10) ?? texto(c.birthday_md);
      d.campos = objeto(c.custom_fields);
      const ad = texto(objeto(c.source_metadata).ad_id);
      if (ad) d.anuncios.push(ad);
    }
  }
  return clientes;
}

export interface Nomes {
  funis: Map<string, string>;
  etapas: Map<string, { nome: string; funil: string }>;
  campanhas: Map<string, string>;
  membros: Map<string, string>;
}

export async function lerNomes(db: SupabaseClient, org: string): Promise<Nomes> {
  const [funis, etapas, campanhas, membros] = await Promise.all([
    ler(db, org, "crm_pipelines", "id, name", "id", null),
    ler(db, org, "crm_stages", "id, name, pipeline_id", "id", null),
    ler(db, org, "demand_campaigns", "id, name", "id", null),
    ler(db, org, "user_organizations", "user_id", "user_id", null),
  ]);
  const pessoas = await Promise.all(
    membros.slice(0, 100).map(async (m) => {
      const id = m.user_id as string;
      const u = (await db.auth.admin.getUserById(id)).data.user;
      const nome = texto(u?.user_metadata?.full_name) ?? u?.email ?? "Sem nome";
      return [id, nome] as const;
    }),
  );
  return {
    funis: new Map(funis.map((f) => [f.id as string, String(f.name)])),
    etapas: new Map(
      etapas.map((e) => [e.id as string, { nome: String(e.name), funil: String(e.pipeline_id) }]),
    ),
    campanhas: new Map(campanhas.map((c) => [c.id as string, String(c.name)])),
    membros: new Map(pessoas),
  };
}

const data = (iso: string | null) =>
  iso ? new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso).toLocaleDateString("pt-BR") : "";

/** O negócio que representa a pessoa na tabela: o aberto mais recente; sem aberto, o último. */
export function negocioPrincipal(leads: readonly Lead[]): Lead | null {
  const quando = (l: Lead) => l.etapa_desde ?? l.criado;
  const ordem = [...leads].sort(
    (a, b) =>
      Number(b.status === "open") - Number(a.status === "open") ||
      quando(b).localeCompare(quando(a)),
  );
  return ordem[0] ?? null;
}

/** As linhas prontas para a tabela (todas as colunas; a tela escolhe quais mostrar). */
export async function linhasDaTabela(
  db: SupabaseClient,
  org: string,
  clientes: ClienteDaLista[],
  agora = new Date(),
): Promise<LinhaDaTabela[]> {
  if (clientes.length === 0) return [];
  const [, nomes] = await Promise.all([
    carregarDados(db, org, clientes, ["funil", "vendas", "agenda", "contato"]),
    lerNomes(db, org),
  ]);
  return clientes.map((c) => {
    const d = c.dados!;
    const n = negocioPrincipal(d.leads);
    const proximo = d.atendimentos
      .filter(
        (a) =>
          (a.status === "pending" || a.status === "confirmed") &&
          Date.parse(a.em) > agora.getTime(),
      )
      .map((a) => a.em)
      .sort()[0];
    const gasto = d.compras.reduce((t, x) => t + x.cents, 0);
    const valores: Record<ColunaDaLista, string> = {
      telefone: c.telefone ?? "",
      funil: n ? (nomes.funis.get(n.funil_id) ?? "") : "",
      etapa: n ? (nomes.etapas.get(n.etapa_id)?.nome ?? "") : "",
      responsavel: n?.responsavel ? (nomes.membros.get(n.responsavel) ?? "") : "",
      compras: String(c.compras),
      total_gasto: gasto
        ? (gasto / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
        : "",
      ultima_compra: data(c.ultima_compra),
      ultima_mensagem: data(c.ultima_mensagem_dele),
      ultimo_atendimento: data(c.ultima_visita),
      proximo_horario: data(proximo ?? null),
      tags: c.tags.join(", "),
      email: d.email ?? "",
      cadastro: data(c.criado_em),
      origem: d.origem ?? "",
      campanha: n?.campanha_id ? (nomes.campanhas.get(n.campanha_id) ?? "") : "",
    };
    return { id: c.id, nome: c.nome, valores };
  });
}
