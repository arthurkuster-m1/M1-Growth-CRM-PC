import type { Metadata } from "next";

import { PlaybookDoConteudo } from "@/components/conteudo/playbook/PlaybookDoConteudo";
import { TelaDeConteudo } from "@/components/conteudo/TelaDeConteudo";
import { requireAuth } from "@/lib/auth/server";
import { BookOpen } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Playbook · Produção de conteúdo" };

/** O PLAYBOOK em cadastros. Quem pode ver o quê é decidido na rota de dados. */
export default async function PlaybookPage() {
  await requireAuth();
  return (
    <TelaDeConteudo
      tom="purple"
      icone={<BookOpen weight="duotone" aria-hidden />}
      titulo="Playbook"
      descricao="As regras do conteúdo da marca, em tabelas para preencher e reutilizar."
    >
      <PlaybookDoConteudo />
    </TelaDeConteudo>
  );
}
