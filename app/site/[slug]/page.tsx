import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";

import { EstiloDaMarcaDaOrganizacao } from "@/app/app/_components/EstiloDaMarcaDaOrganizacao";
import { SiteDaEmpresa } from "@/components/site/SiteDaEmpresa";
import {
  agendamentoDaEmpresa,
  consultaPermitida,
  empresaPublica,
  visualDaPagina,
} from "@/lib/agenda/pagina-publica-servidor";
import { servicosDoSite } from "@/lib/site/servidor";
import { lerSite } from "@/lib/site/site";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

/** A empresa sai do ENDEREÇO; inexistente, suspensa ou com o site fora do ar é o mesmo 404. */
const abrir = cache(async (slug: string) => {
  if (!(await consultaPermitida(await headers()))) return null;
  const empresa = await empresaPublica(createAdminClient(), slug);
  if (!empresa) return null;
  const site = lerSite(empresa.settings);
  return site.ativo ? { empresa, site, visual: await visualDaPagina(empresa) } : null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const aberto = await abrir((await params).slug);
  if (!aberto) return { title: "Página não encontrada" };
  const { empresa, site, visual } = aberto;
  const demonstracao = empresa.settings?.demonstracao === true;
  const description = site.frase || `Serviços, contato e agendamento de ${empresa.nome}.`;
  return {
    title: { absolute: empresa.nome },
    description,
    // Ao contrário do resto do produto, o site da empresa é para ser achado no Google.
    // A empresa de demonstração, não: ela é inventada.
    robots: demonstracao ? { index: false, follow: false } : { index: true, follow: true },
    openGraph: {
      title: empresa.nome,
      description,
      images: visual.logoUrl ? [visual.logoUrl] : undefined,
    },
  };
}

/** O SITE de uma página da empresa, aberto a todos. */
export default async function SitePage({ params }: Props) {
  const aberto = await abrir((await params).slug);
  if (!aberto) notFound();
  const { empresa, site, visual } = aberto;
  const admin = createAdminClient();
  const [servicos, agendar] = await Promise.all([
    servicosDoSite(admin, empresa.id),
    agendamentoDaEmpresa(admin, empresa),
  ]);
  return (
    <div data-marca-org="" className="contents">
      <EstiloDaMarcaDaOrganizacao css={visual.css} />
      <main className="min-h-dvh bg-background px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:pt-8">
        <SiteDaEmpresa
          nome={empresa.nome}
          logoUrl={visual.logoUrl}
          textos={site}
          servicos={servicos}
          agendar={agendar}
          politicaDePrivacidade={empresa.politicaDePrivacidade}
        />
      </main>
    </div>
  );
}
