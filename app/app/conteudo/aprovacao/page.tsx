import type { Metadata } from "next";

import { FilaDeAprovacao } from "@/components/conteudo/FilaDeAprovacao";
import { TelaDeConteudo } from "@/components/conteudo/TelaDeConteudo";
import { requireAuth } from "@/lib/auth/server";
import { CheckCircle } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Aprovação · Produção de conteúdo" };

export default async function AprovacaoPage() {
  await requireAuth();
  return (
    <TelaDeConteudo
      tom="green"
      icone={<CheckCircle weight="duotone" aria-hidden />}
      titulo="Aprovação"
      descricao="Leia cada peça e escolha: aprovar ou pedir ajuste."
    >
      <FilaDeAprovacao />
    </TelaDeConteudo>
  );
}
