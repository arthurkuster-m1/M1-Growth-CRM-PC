import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { PreviaDasPaginas } from "@/components/marketing/lps/PreviaDasPaginas";
import { logger } from "@/lib/logger";
import { caminhoDoSite, lerSite } from "@/lib/site/site";
import { createAdminClient } from "@/lib/supabase/admin";
import { Globe } from "@/lib/ui/icons";

/**
 * MEU SITE DO CLIENTE (plano Essencial): só a prévia do que está no ar. Quem monta é a agência, na
 * central de landing pages. Sem landing page no ar, vale o site de uma página, se estiver ligado.
 *
 * Chave de serviço porque a RLS das landing pages só abre para a agência (elas guardam anotações e
 * prompts internos). Daqui saem só o nome e o link, da empresa da sessão (`orgId`).
 */
export async function PreviaDoSite({ orgId }: { orgId: string }) {
  const db = createAdminClient();
  const [lps, empresa] = await Promise.all([
    db
      .from("landing_pages")
      .select("id, name, url")
      .eq("organization_id", orgId)
      .eq("status", "no_ar")
      .neq("url", "")
      .order("position", { ascending: true })
      .limit(20),
    db.from("organizations").select("slug, display_name, settings").eq("id", orgId).maybeSingle(),
  ]);
  if (lps.error) {
    logger.warn("prévia do site: landing pages não lidas", {
      organization_id: orgId,
      code: lps.error.code,
    });
  }
  let paginas = (lps.data ?? []).map((l) => ({
    id: String(l.id),
    nome: String(l.name),
    url: String(l.url),
  }));
  if (paginas.length === 0 && empresa.data && lerSite(empresa.data.settings).ativo) {
    paginas = [
      {
        id: "site",
        nome: String(empresa.data.display_name),
        url: caminhoDoSite(String(empresa.data.slug)),
      },
    ];
  }
  return (
    <PaginaDeMarketing
      tom="blue"
      icone={<Globe weight="duotone" aria-hidden />}
      superior="Na internet"
      titulo="Meu site"
      descricao="Veja como a sua página aparece para os seus clientes."
    >
      {paginas.length > 0 ? (
        <PreviaDasPaginas paginas={paginas} />
      ) : (
        <section className="grid gap-1 rounded-2xl border bg-card p-6 text-center">
          <h2 className="text-base font-semibold">Seu site está sendo preparado</h2>
          <p className="text-sm text-muted-foreground">
            Assim que a página estiver no ar, ela aparece aqui.
          </p>
        </section>
      )}
    </PaginaDeMarketing>
  );
}
