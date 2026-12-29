import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { ListaDeLps } from "@/components/marketing/lps/ListaDeLps";
import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ehDaAgencia } from "@/lib/marketing/so-agencia";
import { planoDaOrganizacao } from "@/lib/plano/servidor";
import { lerSite } from "@/lib/site/site";
import { createClient } from "@/lib/supabase/server";
import { Globe } from "@/lib/ui/icons";

import { SiteSimples } from "./_site-simples";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Meu site" };

/**
 * MEU SITE. No plano Completo, para a agência (gerente ou acima), é a central de landing pages:
 * construir, acompanhar os números e ver cada página. No Essencial, e para quem não é da agência, é o
 * site de uma página da empresa.
 */
export default async function MeuSitePage() {
  const org = await resolveActiveOrg(await requireAuth());
  if (!org) redirect("/app");
  const supabase = await createClient();
  const [plano, daAgencia] = await Promise.all([
    planoDaOrganizacao(supabase, org.orgId),
    ehDaAgencia(),
  ]);
  if (plano === "essencial" || !daAgencia) return <SiteSimples />;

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
