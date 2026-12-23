/** A ORDEM QUE A PESSOA DEU ÀS TAREFAS do Guia (0737). Funções puras: quem não foi movido fica onde o catálogo o põe. */
export function naOrdem<T extends { id: string }>(
  lista: readonly T[],
  ordem: Readonly<Record<string, number>> | undefined,
): T[] {
  if (!ordem) return [...lista];
  return lista
    .map((x, i) => ({ x, i, peso: ordem[x.id] ?? i }))
    .sort((a, b) => a.peso - b.peso || a.i - b.i)
    .map(({ x }) => x);
}
