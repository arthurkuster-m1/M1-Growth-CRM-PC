import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ListaDeLps } from "@/components/marketing/lps/ListaDeLps";
import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { montaOSite } from "@/lib/marketing/so-agencia";
import { planoDaOrganizacao } from "@/lib/plano/servidor";
import { lerSite } from "@/lib/site/site";
import { createClient } from "@/lib/supabase/server";
import { Globe } from "@/lib/ui/icons";

import { PreviaDoSite } from "./_previa-do-site";
import { SiteSimples } from "./_site-simples";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Meu site" };

/**
 * MEU SITE. Para a agência é a central de landing pages, nos dois planos: construir, acompanhar os
 * números e ver cada página. Quem não é da agência vê, no Essencial, só a prévia do que está no ar; no
 * Completo, o site de uma página da empresa.
 */
export default async function MeuSitePage() {
  const org = await resolveActiveOrg(await requireAuth());
  if (!org) redirect("/app");
  const supabase = await createClient();
  if (!(await montaOSite())) {
    const plano = await planoDaOrganizacao(supabase, org.orgId);
    return plano === "essencial" ? <PreviaDoSite orgId={org.orgId} /> : <SiteSimples />;
  }

  const { data } = await supabase
    .from("organizations")
    .select("settings")
    .eq("id", org.orgId)
    .maybeSingle();
  return (
    <PaginaDeMarketing
      tom="blue"
      icone={<Globe weight="duotone" aria-hidden />}
      superior="Na internet"
      titulo="Meu site"
      descricao="Todas as páginas da empresa: criar, acompanhar os resultados e ver como cada uma está."
      larga
    >
      <ListaDeLps />
      {lerSite(data?.settings).ativo ? (
        <section className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4 sm:p-5">
          <p className="min-w-0 flex-1 basis-60 text-sm">
            O site de uma página desta empresa (o modelo simples) está no ar.
          </p>
          <Link
            href="/app/site/pagina-simples"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border bg-card px-4 text-sm font-medium hover:bg-secondary"
          >
            Abrir
          </Link>
        </section>
      ) : null}
    </PaginaDeMarketing>
  );
}
