import type { Metadata } from "next";

import { ConfiguracoesDoConteudo } from "@/components/conteudo/ConfiguracoesDoConteudo";
import { TelaDeConteudo } from "@/components/conteudo/TelaDeConteudo";
import { exigirGestaoDoConteudo } from "@/lib/conteudo/pagina";
import { SlidersHorizontal } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Configurações · Produção de conteúdo" };

export default async function ConfiguracoesPage() {
  await exigirGestaoDoConteudo();
  return (
    <TelaDeConteudo
      tom="gray"
      icone={<SlidersHorizontal weight="duotone" aria-hidden />}
      titulo="Configurações"
      descricao="As redes e as linhas editoriais que a empresa usa."
    >
      <ConfiguracoesDoConteudo />
    </TelaDeConteudo>
  );
}
