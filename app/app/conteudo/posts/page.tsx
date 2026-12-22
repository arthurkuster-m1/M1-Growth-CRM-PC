import type { Metadata } from "next";

import { PostsDoConteudo } from "@/components/conteudo/posts/PostsDoConteudo";
import { TelaDeConteudo } from "@/components/conteudo/TelaDeConteudo";
import { exigirGestaoDoConteudo } from "@/lib/conteudo/pagina";
import { ShareNetwork } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Posts · Produção de conteúdo" };

export default async function PostsPage() {
  await exigirGestaoDoConteudo();
  return (
    <TelaDeConteudo
      tom="blue"
      icone={<ShareNetwork weight="duotone" aria-hidden />}
      titulo="Posts"
      descricao="O que saiu nas redes, com os números de lá e a peça de cada post."
    >
      <PostsDoConteudo />
    </TelaDeConteudo>
  );
}
