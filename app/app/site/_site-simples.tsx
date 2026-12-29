import { redirect } from "next/navigation";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { agendamentoDaEmpresa, visualDaPagina } from "@/lib/agenda/pagina-publica-servidor";
import { podeAdministrarEmpresa } from "@/lib/auth/pode-administrar-empresa";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { roleAtLeast } from "@/lib/auth/types";
import { planoDaOrganizacao } from "@/lib/plano/servidor";
import { servicosDoSite } from "@/lib/site/servidor";
import { lerSite } from "@/lib/site/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { Globe } from "@/lib/ui/icons";

import { MeuSiteClient } from "./_client";

/**
 * O SITE DE UMA PÁGINA da empresa: os textos, se está no ar e a prévia. É o "Meu site" do plano
 * Essencial e o de quem não é da agência; no Completo, a agência vê a central de landing pages.
 */
export async function SiteSimples({ titulo = "Meu site" }: { titulo?: string }) {
  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) redirect("/app");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .select("slug, display_name, settings, privacy_policy_url")
    .eq("id", org.orgId)
    .single();
  if (error) throw new Error(`meu site: ${error.message}`);
  const settings = data.settings as Record<string, unknown> | null;
  const slug = String(data.slug);
  const [visual, servicos, agendar, plano] = await Promise.all([
    visualDaPagina({ settings }),
    servicosDoSite(supabase, org.orgId),
    // Chave de serviço porque os nomes dos profissionais moram no login; a empresa é a da sessão.
    agendamentoDaEmpresa(createAdminClient(), { id: org.orgId, slug, settings }),
    planoDaOrganizacao(supabase, org.orgId),
  ]);

  return (
    <PaginaDeMarketing
      tom="blue"
      icone={<Globe weight="duotone" aria-hidden />}
      superior="Na internet"
      titulo={titulo}
      descricao={`A página de ${data.display_name} para mostrar os serviços e receber agendamentos.`}
    >
      <MeuSiteClient
        slug={slug}
        nome={data.display_name}
        logoUrl={visual.logoUrl}
        temCor={visual.css !== null}
        site={lerSite(settings)}
        servicos={servicos}
        agendar={agendar}
        politicaDePrivacidade={data.privacy_policy_url}
        podeEditar={(user.is_platform_admin && !user.support) || roleAtLeast(org.role, "manager")}
        podeTrocarMarca={podeAdministrarEmpresa(user, org)}
        temAgendamento={plano === "essencial"}
      />
    </PaginaDeMarketing>
  );
}
