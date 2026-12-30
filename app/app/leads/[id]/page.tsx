/**
 * A URL ESTÁVEL DE UM LEAD: é para cá que apontam as notificações, os avisos e os links colados.
 * Leva à ficha dele no CRM (`/app/clientes?lead=`), nunca ao quadro do funil antigo. Quem não abre o
 * negócio (CRM simples, ou só leitura) cai no contato.
 *
 * Lead inexistente e lead de outra empresa dão o mesmo 404, sem revelar qual dos dois é.
 */
import { notFound, redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";
import { lerModeloDeCrm } from "@/lib/crm/modelo";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth();
  const activeOrg = await resolveActiveOrg(user);
  if (!activeOrg) notFound();

  const { id } = await params;

  const supabase = await createClient();
  // A RLS enxerga TODAS as organizações do usuário (`fn_user_org_ids()`), então
  // sem este filtro um link para lead de outra org redirecionava para o funil de
  // lá — trocando a organização ativa por baixo do usuário sem ele pedir.
  const { data: lead } = await supabase
    .from("crm_leads")
    .select("id, contact_id")
    .eq("organization_id", activeOrg.orgId)
    .eq("id", id)
    .maybeSingle();

  if (!lead) notFound();
  const { data: empresa } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", activeOrg.orgId)
    .maybeSingle();
  const soContato =
    activeOrg.plano === "essencial" ||
    lerModeloDeCrm(empresa?.settings).tipo === "simples" ||
    !roleAtLeast(activeOrg.role, "agent");
  redirect(
    soContato && lead.contact_id
      ? `/app/contacts/${lead.contact_id}`
      : `/app/clientes?lead=${lead.id}`,
  );
}
