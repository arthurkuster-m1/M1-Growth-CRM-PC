import type { Metadata } from "next";

import { redirect } from "next/navigation";

import { montaOSite } from "@/lib/marketing/so-agencia";

import { SiteSimples } from "../_site-simples";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Site de uma página" };

/** O site de uma página, para a agência editar ou tirar do ar em qualquer plano. */
export default async function SiteSimplesPage() {
  if (!(await montaOSite())) redirect("/app/site");
  return <SiteSimples titulo="Site de uma página" />;
}
