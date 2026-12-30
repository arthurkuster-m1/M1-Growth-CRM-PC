/** O que se precisa saber de uma etapa do funil para andar por ele. Puro. */
export interface EtapaDoCaminho {
  id: string;
  name: string;
  pipeline_id: string;
  position: number;
  is_won?: boolean | null;
  is_lost?: boolean | null;
  qualification?: string | null;
}

/** Etapa que não faz parte do caminho da venda: perda ou desqualificação. */
const foraDoCaminho = (e: EtapaDoCaminho) =>
  Boolean(e.is_lost) || e.qualification === "disqualified";

/** Etapa de quem está em andamento (nem ganho, nem perda, nem desqualificado). */
export const etapaEmAndamento = (e: EtapaDoCaminho) => !e.is_won && !foraDoCaminho(e);

/** A etapa seguinte no funil, pulando perda e desqualificação. `null` quando não há para onde ir. */
export function proximaEtapa<E extends EtapaDoCaminho>(
  etapas: readonly E[],
  atualId: string,
): E | null {
  const atual = etapas.find((e) => e.id === atualId);
  if (!atual || !etapaEmAndamento(atual)) return null;
  return (
    etapas
      .filter(
        (e) =>
          e.pipeline_id === atual.pipeline_id &&
          Number(e.position) > Number(atual.position) &&
          !foraDoCaminho(e),
      )
      .sort((a, b) => Number(a.position) - Number(b.position))[0] ?? null
  );
}

/**
 * A etapa que um resultado da prospecção pede. Cada funil tem as suas, então a escolha guarda as de
 * mesmo nome (pelos ids, que sobrevivem a renomear) e os nomes aceitos, em ordem de preferência.
 */
export interface EtapaDoResultado {
  ids: string[];
  nomes: string[];
}

export const nomeDaEtapaNormalizado = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();

/** A etapa pedida dentro do funil do lead (`etapas` já são as dele); `null` se o funil não a tem. */
export function etapaDoResultado<E extends { id: string; nome: string }>(
  alvo: EtapaDoResultado | undefined,
  etapas: readonly E[],
): E | null {
  if (!alvo) return null;
  const pelaEscolha = etapas.find((e) => alvo.ids.includes(e.id));
  if (pelaEscolha) return pelaEscolha;
  for (const nome of alvo.nomes) {
    const achada = etapas.find(
      (e) => nomeDaEtapaNormalizado(e.nome) === nomeDaEtapaNormalizado(nome),
    );
    if (achada) return achada;
  }
  return null;
}
