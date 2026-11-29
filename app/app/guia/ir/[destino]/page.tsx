import { notFound, redirect } from "next/navigation";

import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const CAMPANHAS = "/app/marketing/geracao-de-demanda";
/** O destino → a aba da campanha que abre. */
const ABA_DA_CAMPANHA: Record<string, string> = {
  funil: "funil",
  criativos: "criativos",
  cadastro: "cadastro",
  abordagem: "abordagem",
};

/**
 * "IR PARA" — destinos do Guia que dependem dos dados da empresa. Hoje: `funil`, `criativos`, `cadastro` e `abordagem`. O funil de
 * conversão mora DENTRO de cada campanha (aba "Funil de conversão"); então o botão leva à campanha
 * mais recente, já na aba pedida, e, se a empresa ainda não tem campanha, à lista de campanhas
 * (onde se cria uma). O `Voltar` para o Guia (`voltar`, `vnome`) acompanha a pessoa.
 */
export default async function IrPara({
  params,
  searchParams,
}: {
  params: Promise<{ destino: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { destino } = await params;
  const aba = ABA_DA_CAMPANHA[destino];
  if (!aba) notFound();

  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) redirect("/app");
  const plataforma = user.is_platform_admin && !user.support;
  if (!plataforma && ROLE_RANK[org.role] < ROLE_RANK.manager) redirect("/app");

  const supabase = await createClient();
  const { data } = await supabase
    .from("demand_campaigns")
    .select("id")
    .eq("organization_id", org.orgId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const campanhaId = (data as { id: string } | null)?.id ?? null;

  const q = await searchParams;
  const levar = new URLSearchParams();
  if (campanhaId) levar.set("aba", aba);
  for (const chave of ["voltar", "vnome"]) {
    const v = q[chave];
    if (typeof v === "string") levar.set(chave, v);
  }
  const base = campanhaId ? `${CAMPANHAS}/campanhas/${campanhaId}` : CAMPANHAS;
  const resto = levar.toString();
  redirect(resto ? `${base}?${resto}` : base);
}
