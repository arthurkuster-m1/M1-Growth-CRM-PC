import type { Metadata } from "next";

import { ParaPostar } from "@/components/conteudo/publicar/ParaPostar";
import { TelaDeConteudo } from "@/components/conteudo/TelaDeConteudo";
import { exigirGestaoDoConteudo } from "@/lib/conteudo/pagina";
import { PaperPlaneTilt } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Para postar · Produção de conteúdo" };

export default async function ParaPostarPage() {
  await exigirGestaoDoConteudo();
  return (
    <TelaDeConteudo
      tom="orange"
      icone={<PaperPlaneTilt weight="duotone" aria-hidden />}
      titulo="Para postar"
      descricao="O que está aprovado e ainda falta publicar: copie a legenda, baixe o criativo e cole o link."
    >
      <ParaPostar />
    </TelaDeConteudo>
  );
}
