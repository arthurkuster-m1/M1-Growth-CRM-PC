import type { ResumoDaNota } from "@/lib/anotacoes/paginas";

/** O que o editor de uma página precisa para cuidar das subpáginas dela (cartões dentro do texto). */
export interface AcoesDasSubpaginas {
  aoAbrir: (id: string) => void;
  aoCriarSubpagina: () => Promise<string | null>;
  aoMudarIcone: (id: string, icone: string | null) => void;
  aoRemoverSubpagina: (id: string) => void;
  aoRestaurarSubpagina: (id: string) => void;
  aoAdotarSubpagina: (id: string) => void;
  aoReordenarSubpaginas: (ids: string[]) => void;
}

interface Arvore {
  notas: readonly ResumoDaNota[];
  criar: (parentId: string | null) => Promise<ResumoDaNota | null>;
  mudar: (
    id: string,
    mudanca: Partial<Pick<ResumoDaNota, "icon" | "parent_id" | "position">>,
  ) => Promise<boolean>;
  restaurar: (id: string) => Promise<boolean>;
}

/**
 * As ações das subpáginas da página `paginaId`, por cima da árvore. `abrir` e `apagar` são de quem
 * mostra a página (a tela de Anotações troca o endereço; o cartão do Início vai para lá).
 */
export function acoesDasSubpaginas(
  arvore: Arvore,
  paginaId: string,
  abrir: (id: string) => void,
  apagar: (id: string) => void,
): AcoesDasSubpaginas {
  return {
    aoAbrir: abrir,
    aoCriarSubpagina: async () => (await arvore.criar(paginaId))?.id ?? null,
    aoMudarIcone: (id, icon) => void arvore.mudar(id, { icon }),
    aoRemoverSubpagina: apagar,
    aoRestaurarSubpagina: (id) => void arvore.restaurar(id),
    aoAdotarSubpagina: (id) => void arvore.mudar(id, { parent_id: paginaId }),
    aoReordenarSubpaginas: (ids) => {
      ids.forEach((id, i) => {
        const nota = arvore.notas.find((n) => n.id === id);
        const position = i + 1;
        if (nota && nota.position !== position) void arvore.mudar(id, { position });
      });
    },
  };
}
