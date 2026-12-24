import type { Metadata } from "next";

import { ListaDeLps } from "@/components/marketing/lps/ListaDeLps";
import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { exigirAgencia } from "@/lib/marketing/so-agencia";
import { Globe } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Landing pages" };

/** Todas as landing pages da empresa. Interna da agência (gerente ou acima); a rota repete o piso. */
export default async function LandingPagesPage() {
  await exigirAgencia();
  return (
    <PaginaDeMarketing
      tom="orange"
      icone={<Globe weight="duotone" aria-hidden />}
      superior="Posicionamento"
      titulo="Landing pages"
      descricao="Todas as páginas da empresa: o que está no ar, o que está em construção e o que cada uma traz."
      voltar={{
        href: "/app/marketing/estrategia/posicionamento-zmot",
        rotulo: "Posicionamento",
      }}
      larga
    >
      <ListaDeLps />
    </PaginaDeMarketing>
  );
}
