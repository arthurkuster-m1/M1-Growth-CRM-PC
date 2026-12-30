/**
 * AS CARTAS DOS MÉTODOS: dez exemplos por lição, para treinar em cartões e em múltipla escolha. O primeiro é o
 * exercício da própria lição (com o texto que a agência editou); os outros nove moram ao lado, um arquivo por método.
 * Só as telas de treino importam daqui: é muito texto para ir junto de `metodos.ts`, que o app usa em vários lugares.
 */
import { itemDaLicao, type Licao, type Metodo } from "../metodos";
import { embaralhar, memoria, type Opcao, type RespostaDoTreino } from "../treino";
import { CHALLENGER } from "./challenger";
import { CLOSER } from "./closer";
import { SANDLER } from "./sandler";
import { SPIN } from "./spin";
import type { Exemplo, Exemplos } from "./tipos";

export const EXEMPLOS: Exemplos = { ...SPIN, ...CLOSER, ...SANDLER, ...CHALLENGER };

export interface Carta extends Exemplo {
  /**
   * Onde a resposta fica em `vendas_treinos`. O exercício da lição usa a chave dela, e acertar na múltipla escolha
   * marca a lição como feita. Os outros têm outro começo, para não contar como lição.
   */
  chave: string;
  /** O id da lição. */
  licao: string;
  rotulo: string;
}

export const cartasDaLicao = (metodo: Pick<Metodo, "nome">, l: Licao): Carta[] => [
  {
    chave: itemDaLicao(l.id),
    licao: l.id,
    rotulo: `${metodo.nome} · ${l.nome}`,
    cena: l.cena,
    certa: l.certa,
    erradas: [l.erradas[0]!, l.erradas[1]!],
  },
  ...(EXEMPLOS[l.id] ?? []).map((e, i) => ({
    ...e,
    chave: `exemplo:${l.id}:${i + 2}`,
    licao: l.id,
    rotulo: `${metodo.nome} · ${l.nome}`,
  })),
];

export const cartasDoMetodo = (m: Metodo): Carta[] => m.licoes.flatMap((l) => cartasDaLicao(m, l));

export const opcoesDaCarta = (c: Exemplo, sorteio: () => number): Opcao[] =>
  embaralhar(
    [{ ...c.certa, certa: true }, ...c.erradas.map((e) => ({ ...e, certa: false }))],
    sorteio,
  );

/** Quantas a pessoa já acertou e não errou depois. */
export function quantasSabe(
  itens: ReadonlyArray<{ chave: string }>,
  respostas: readonly RespostaDoTreino[],
): number {
  const m = memoria(respostas);
  return itens.filter((c) => (m.get(c.chave)?.nivel ?? 0) > 0).length;
}
