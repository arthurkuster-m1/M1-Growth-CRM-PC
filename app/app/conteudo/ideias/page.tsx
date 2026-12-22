import type { Metadata } from "next";

import { TabelaDePecas } from "@/components/conteudo/TabelaDePecas";
import { TelaDeConteudo } from "@/components/conteudo/TelaDeConteudo";
import { exigirGestaoDoConteudo } from "@/lib/conteudo/pagina";
import { Lightbulb } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Banco de ideias · Produção de conteúdo" };

export default async function IdeiasPage() {
  await exigirGestaoDoConteudo();
  return (
    <TelaDeConteudo
      tom="orange"
      icone={<Lightbulb weight="duotone" aria-hidden />}
      titulo="Banco de ideias"
      descricao="Guarde as ideias, ponha em ordem e vire peça as que vão ser produzidas."
    >
      <TabelaDePecas modo="ideias" />
    </TelaDeConteudo>
  );
}
