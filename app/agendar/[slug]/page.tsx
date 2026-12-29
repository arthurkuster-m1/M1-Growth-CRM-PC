import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";

import { EstiloDaMarcaDaOrganizacao } from "@/app/app/_components/EstiloDaMarcaDaOrganizacao";
import { PaginaDeAgendamento } from "@/components/agenda/publica/PaginaDeAgendamento";
import {
  consultaPermitida,
  empresaDaPagina,
  servicosDaPagina,
  visualDaPagina,
} from "@/lib/agenda/pagina-publica-servidor";
import { chaveDoDia } from "@/lib/inicio/datas";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ servico?: string | string[] }>;
};

const abrir = cache(async (slug: string) =>
  (await consultaPermitida(await headers())) ? empresaDaPagina(createAdminClient(), slug) : null,
);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const empresa = await abrir((await params).slug);
  if (!empresa) return { title: "Página não encontrada" };
  const titulo = `Agendar em ${empresa.nome}`;
  const description = "Escolha o serviço, o dia e o horário. Leva menos de um minuto.";
  // O que aparece quando o link é colado no WhatsApp.
  return { title: { absolute: titulo }, description, openGraph: { title: titulo, description } };
}

/** A PÁGINA PÚBLICA de agendamento de uma empresa: o cliente marca sozinho, sem login. */
export default async function AgendarPage({ params, searchParams }: Props) {
  const empresa = await abrir((await params).slug);
  if (!empresa) notFound();
  const { servico } = await searchParams;
  const [servicos, visual] = await Promise.all([
    servicosDaPagina(createAdminClient(), empresa.id),
    visualDaPagina(empresa),
  ]);
  return (
    <div data-marca-org="" className="contents">
      <EstiloDaMarcaDaOrganizacao css={visual.css} />
      <PaginaDeAgendamento
        slug={empresa.slug}
        nome={empresa.nome}
        logoUrl={visual.logoUrl}
        fuso={empresa.fuso}
        hoje={chaveDoDia(new Date(), empresa.fuso)}
        servicos={servicos}
        servicoInicial={typeof servico === "string" ? servico : null}
        politicaDePrivacidade={empresa.politicaDePrivacidade}
      />
    </div>
  );
}
