/** A leitura dos clientes para as listas. Toda consulta filtra `organization_id`. */
import type { SupabaseClient } from "@supabase/supabase-js";

import { lerTodas } from "@/lib/financas/servidor";

import { carregarDados } from "./dados";
import { fontesDe } from "./regras";
import { filtroSchema, passaNoFiltro, type FatosDoCliente, type Filtro } from "./filtro";

type Linha = Record<string, unknown>;

export interface ClienteDaLista extends FatosDoCliente {
  nome: string;
  telefone: string | null;
  bloqueado: boolean;
}

const COLUNAS =
  "id, name, display_name, phone_number, tags, created_at, sales_count, last_purchase_on, is_blocked";

/** Parte os ids: a lista do `in` vai na URL, que tem fim. */
function emLotes<T>(itens: readonly T[], tamanho = 100): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < itens.length; i += tamanho) lotes.push(itens.slice(i, i + tamanho));
  return lotes;
}

async function todas(
  pagina: (
    de: number,
    ate: number,
  ) => PromiseLike<{ data: unknown; error: { message: string } | null }>,
): Promise<Linha[]> {
  const r = await lerTodas<Linha>((de, ate) => pagina(de, ate) as never);
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

const maisNova = (mapa: Map<string, string>, id: unknown, data: unknown) => {
  if (typeof id !== "string" || typeof data !== "string") return;
  const atual = mapa.get(id);
  if (!atual || Date.parse(data) > Date.parse(atual)) mapa.set(id, data);
};

/**
 * Os clientes da empresa com o que o filtro precisa. `ids` restringe a alguns. Contato pessoal, mesclado ou
 * anonimizado nunca entra.
 */
export async function lerClientes(
  db: SupabaseClient,
  org: string,
  agora = new Date(),
  ids?: readonly string[],
): Promise<ClienteDaLista[]> {
  const contatos: Linha[] = [];
  const consulta = () =>
    db
      .from("contacts")
      .select(COLUNAS)
      .eq("organization_id", org)
      .eq("is_personal", false)
      .eq("is_anonymized", false)
      .is("is_merged_into", null)
      .order("id");
  if (ids) {
    for (const lote of emLotes(ids)) {
      contatos.push(...(await todas((de, ate) => consulta().in("id", lote).range(de, ate))));
    }
  } else {
    contatos.push(...(await todas((de, ate) => consulta().range(de, ate))));
  }
  if (contatos.length === 0) return [];

  const hoje = new Date(agora.getTime() - 3 * 3_600_000).toISOString().slice(0, 10); // dia em São Paulo
  const [conversas, compromissos, parcelas] = await Promise.all([
    todas((de, ate) =>
      db
        .from("conversations")
        .select("contact_id, last_inbound_at")
        .eq("organization_id", org)
        .not("last_inbound_at", "is", null)
        .order("id")
        .range(de, ate),
    ),
    todas((de, ate) =>
      db
        .from("calendar_appointments")
        .select("contact_id, status, starts_at, ends_at")
        .eq("organization_id", org)
        .in("status", ["pending", "confirmed", "completed"])
        .order("id")
        .range(de, ate),
    ),
    todas((de, ate) =>
      db
        .from("crm_sale_payments")
        .select("due_on, venda:crm_leads!inner(contact_id, status)")
        .eq("organization_id", org)
        .eq("status", "prevista")
        .lt("due_on", hoje)
        .gt("amount_cents", 0)
        .neq("venda.status", "lost")
        .order("id")
        .range(de, ate),
    ),
  ]);

  const mensagem = new Map<string, string>();
  for (const c of conversas) maisNova(mensagem, c.contact_id, c.last_inbound_at);

  const visita = new Map<string, string>();
  const marcado = new Set<string>();
  for (const a of compromissos) {
    if (a.status === "completed") maisNova(visita, a.contact_id, a.starts_at);
    else if (Date.parse(String(a.ends_at)) > agora.getTime()) marcado.add(String(a.contact_id));
  }

  const atraso = new Map<string, string>();
  for (const p of parcelas) {
    const contato = (p.venda as Linha | null)?.contact_id;
    if (typeof contato !== "string") continue;
    const atual = atraso.get(contato);
    if (!atual || String(p.due_on) < atual) atraso.set(contato, String(p.due_on));
  }

  return contatos.map((c) => {
    const id = c.id as string;
    return {
      id,
      nome: String(c.name || c.display_name || c.phone_number || "Sem nome"),
      telefone: (c.phone_number as string | null) ?? null,
      bloqueado: c.is_blocked === true,
      tags: (c.tags as string[] | null) ?? [],
      criado_em: c.created_at as string,
      compras: Number(c.sales_count) || 0,
      ultima_compra: (c.last_purchase_on as string | null) ?? null,
      ultima_mensagem_dele: mensagem.get(id) ?? null,
      ultima_visita: visita.get(id) ?? null,
      tem_agendamento: marcado.has(id),
      atrasada_desde: atraso.get(id) ?? null,
    };
  });
}

export async function idsDaLista(
  db: SupabaseClient,
  org: string,
  listaId: string,
): Promise<string[]> {
  const linhas = await todas((de, ate) =>
    db
      .from("crm_listas_contatos")
      .select("contact_id")
      .eq("organization_id", org)
      .eq("lista_id", listaId)
      .order("contact_id")
      .range(de, ate),
  );
  return linhas.map((l) => l.contact_id as string);
}

export interface Lista {
  id: string;
  nome: string;
  tipo: "manual" | "filtro";
  filtro: Filtro;
}

export async function lerLista(db: SupabaseClient, org: string, id: string): Promise<Lista | null> {
  const r = await db
    .from("crm_listas")
    .select("id, nome, tipo, filtro")
    .eq("organization_id", org)
    .eq("id", id)
    .maybeSingle();
  if (r.error) throw new Error(r.error.message);
  if (!r.data) return null;
  return { ...(r.data as Lista), filtro: filtroSchema.parse(r.data.filtro ?? {}) };
}

export interface LeadDaCampanha {
  contact_id: string;
  lead_id: string;
  entrou_em: string;
  abordado_em: string | null;
  respondeu_em: string | null;
}

export async function abordagemDaCampanha(
  db: SupabaseClient,
  org: string,
  campanhaId: string,
): Promise<LeadDaCampanha[]> {
  const linhas = await todas((de, ate) =>
    db
      .rpc("fn_campanha_abordagem" as never, { p_org: org, p_campanha: campanhaId } as never)
      .order("contact_id")
      .range(de, ate),
  );
  return linhas as unknown as LeadDaCampanha[];
}

/** Anota em cada cliente a situação dele nas campanhas que os filtros pedem. */
export async function comCampanhas(
  db: SupabaseClient,
  org: string,
  clientes: ClienteDaLista[],
  filtros: readonly Filtro[],
): Promise<ClienteDaLista[]> {
  // E o que as regras livres dos filtros precisam ler.
  await carregarDados(
    db,
    org,
    clientes,
    filtros.flatMap((f) => fontesDe(f.regras)),
  );
  const ids = [...new Set(filtros.flatMap((f) => f.campanha_id ?? []))];
  for (const id of ids) {
    const porContato = new Map(
      (await abordagemDaCampanha(db, org, id)).map((l) => [l.contact_id, l]),
    );
    for (const c of clientes) {
      const l = porContato.get(c.id);
      if (!l) continue;
      c.campanhas = {
        ...c.campanhas,
        [id]: { abordado: !!l.abordado_em, respondeu: !!l.respondeu_em },
      };
    }
  }
  return clientes;
}

/** Quem está na lista agora. */
export async function clientesDaLista(
  db: SupabaseClient,
  org: string,
  lista: Lista,
  agora = new Date(),
): Promise<ClienteDaLista[]> {
  if (lista.tipo === "manual") {
    return lerClientes(db, org, agora, await idsDaLista(db, org, lista.id));
  }
  const todos = await comCampanhas(db, org, await lerClientes(db, org, agora), [lista.filtro]);
  return todos.filter((c) => passaNoFiltro(c, lista.filtro, agora));
}
