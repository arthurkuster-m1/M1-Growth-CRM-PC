/** Lê do banco o retrato do lead (`FotoDoLead`) que entra e sai de cada passo. Sempre filtra a organização. */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { FotoDoLead } from "@/lib/automation/variaveis";

const SITUACAO: Record<string, string> = { open: "Em aberto", won: "Ganho", lost: "Perdido" };
const MAX_CAMPOS = 60;
const MAX_TEXTO = 500;

type Linha = Record<string, unknown>;
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v : null);

function campos(...fontes: unknown[]): Record<string, string> {
  const saida: Record<string, string> = {};
  for (const f of fontes) {
    if (!f || typeof f !== "object" || Array.isArray(f)) continue;
    for (const [k, v] of Object.entries(f)) {
      if (Object.keys(saida).length >= MAX_CAMPOS) return saida;
      const t = Array.isArray(v)
        ? v.filter((x) => typeof x !== "object").join(", ")
        : v === null || typeof v === "object"
          ? ""
          : String(v);
      if (t) saida[k] = t.slice(0, MAX_TEXTO);
    }
  }
  return saida;
}

export const unirTags = (...listas: unknown[]): string[] => {
  const vistas = new Set<string>();
  return listas
    .flatMap((l) => (Array.isArray(l) ? (l as string[]) : []))
    .filter((t) => {
      const k = t.toLowerCase();
      if (vistas.has(k)) return false;
      vistas.add(k);
      return true;
    });
};

/** Monta a foto com as linhas já lidas; etapa e funil vêm à parte porque moram em outra tabela. */
export function fotoDasLinhas(
  contato: Linha | null,
  lead: Linha | null,
  etapa: { name?: string; crm_pipelines?: { name?: string } | null } | null,
  responsavel: string | null = null,
): FotoDoLead {
  const centavos = typeof lead?.value_cents === "number" ? lead.value_cents : null;
  return {
    contact_id: str(contato?.id) ?? str(lead?.contact_id),
    lead_id: str(lead?.id),
    nome: str(contato?.name) ?? str(contato?.display_name) ?? str(lead?.title),
    telefone: str(contato?.phone_number),
    email: str(contato?.email),
    tags: unirTags(contato?.tags, lead?.tags),
    etapa: str(etapa?.name),
    funil: str(etapa?.crm_pipelines?.name),
    valor: centavos
      ? new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" })
          .format(centavos / 100)
          .replace(/\u00a0/g, " ")
      : null,
    situacao: lead ? (SITUACAO[String(lead.status)] ?? null) : null,
    origem: str(lead?.source) ?? str(contato?.source),
    responsavel,
    nascimento: str(contato?.birthdate)?.split("-").reverse().join("/") ?? null,
    campos: campos(lead?.custom_fields, contato?.custom_fields),
  };
}

export async function lerEtapa(
  admin: SupabaseClient,
  organizationId: string,
  stageId: unknown,
): Promise<{ name?: string; crm_pipelines?: { name?: string } | null } | null> {
  if (typeof stageId !== "string") return null;
  const { data } = await admin
    .from("crm_stages")
    .select("name, crm_pipelines:pipeline_id(name)")
    .eq("organization_id", organizationId)
    .eq("id", stageId)
    .maybeSingle();
  return (data as { name?: string; crm_pipelines?: { name?: string } | null } | null) ?? null;
}

async function nomeDoResponsavel(admin: SupabaseClient, id: unknown): Promise<string | null> {
  if (typeof id !== "string") return null;
  try {
    const { data } = await admin.auth.admin.getUserById(id);
    return str(data?.user?.user_metadata?.full_name);
  } catch {
    return null;
  }
}

/** O lead de um passo: pelo negócio, pelo contato (com o negócio mais recente dele) ou pelo compromisso. */
export async function lerFoto(
  admin: SupabaseClient,
  organizationId: string,
  quem: { contactId?: string | null; leadId?: string | null; appointmentId?: string | null },
): Promise<FotoDoLead | null> {
  const um = async (tabela: string, id: string, colunas = "*") => {
    const { data, error } = await admin
      .from(tabela)
      .select(colunas)
      .eq("organization_id", organizationId)
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as unknown as Linha | null) ?? null;
  };
  let contactId = quem.contactId ?? null;
  if (!contactId && quem.appointmentId) {
    contactId = str(
      (await um("calendar_appointments", quem.appointmentId, "contact_id"))?.contact_id,
    );
  }
  let lead = quem.leadId ? await um("crm_leads", quem.leadId) : null;
  contactId ??= str(lead?.contact_id);
  if (!lead && contactId) {
    const { data, error } = await admin
      .from("crm_leads")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("contact_id", contactId)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    lead = (data as Linha | null) ?? null;
  }
  const [contato, etapa, responsavel] = await Promise.all([
    contactId ? um("contacts", contactId) : null,
    lerEtapa(admin, organizationId, lead?.stage_id),
    nomeDoResponsavel(admin, lead?.owner_user_id),
  ]);
  if (!contato && !lead) return null;
  return fotoDasLinhas(contato, lead, etapa, responsavel);
}
