import { createContext } from "react";

import type { ResumoDaNota } from "@/lib/anotacoes/paginas";

/** O que os cartões e menções precisam saber da árvore (o título e o ícone mudam fora do editor). */
export interface ContextoDasSubpaginas {
  paginas: readonly ResumoDaNota[];
  abrir: (id: string) => void;
  paginaId?: string;
  criarSubpagina?: () => Promise<string | null>;
  mudarIcone?: (id: string, icone: string | null) => void;
}
export const Contexto = createContext<ContextoDasSubpaginas>({
  paginas: [],
  abrir: () => undefined,
});
