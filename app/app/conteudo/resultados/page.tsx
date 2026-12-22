import type { Metadata } from "next";

import { ResultadosDoConteudo } from "@/components/conteudo/ResultadosDoConteudo";
import { TelaDeConteudo } from "@/components/conteudo/TelaDeConteudo";
import { requireAuth } from "@/lib/auth/server";
import { ChartLineUp } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Resultados · Produção de conteúdo" };

export default async function ResultadosPage() {
  await requireAuth();
  return (
    <TelaDeConteudo
      tom="pink"
      icone={<ChartLineUp weight="duotone" aria-hidden />}
      titulo="Resultados"
      descricao="O que cada peça alcançou e quais linhas editoriais funcionam melhor."
    >
      <ResultadosDoConteudo />
    </TelaDeConteudo>
  );
}
