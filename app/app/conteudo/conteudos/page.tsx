import type { Metadata } from "next";

import { TabelaDePecas } from "@/components/conteudo/TabelaDePecas";
import { TelaDeConteudo } from "@/components/conteudo/TelaDeConteudo";
import { requireAuth } from "@/lib/auth/server";
import { FileText } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Conteúdos · Produção de conteúdo" };

export default async function ConteudosPage() {
  await requireAuth();
  return (
    <TelaDeConteudo
      tom="purple"
      icone={<FileText weight="duotone" aria-hidden />}
      titulo="Conteúdos"
      descricao="Todas as peças, do rascunho ao que já está no ar."
    >
      <TabelaDePecas modo="conteudos" />
    </TelaDeConteudo>
  );
}
