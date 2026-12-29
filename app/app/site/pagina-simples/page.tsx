import type { Metadata } from "next";

import { SiteSimples } from "../_site-simples";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Site de uma página" };

/** O site de uma página, para a agência editar ou tirar do ar no plano Completo. */
export default function SiteSimplesPage() {
  return <SiteSimples titulo="Site de uma página" />;
}
