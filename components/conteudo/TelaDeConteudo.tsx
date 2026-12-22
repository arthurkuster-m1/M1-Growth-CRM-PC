import { headers } from "next/headers";
import type { ReactNode } from "react";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { HEADER_EMBUTIDO } from "@/lib/agencia/cliente-da-aba";
import type { TomDaCapa } from "@/lib/marketing/modulos";

/** O molde das telas: a capa colorida e o conteúdo. Dentro do Modo agência, só o conteúdo. */
export async function TelaDeConteudo({
  tom,
  icone,
  titulo,
  descricao,
  children,
}: {
  tom: TomDaCapa;
  icone: ReactNode;
  titulo: string;
  descricao: string;
  children: ReactNode;
}) {
  if ((await headers()).get(HEADER_EMBUTIDO) === "1") return children;
  return (
    <PaginaDeMarketing
      larga
      tom={tom}
      icone={icone}
      superior="Produção de conteúdo"
      titulo={titulo}
      descricao={descricao}
    >
      {children}
    </PaginaDeMarketing>
  );
}
