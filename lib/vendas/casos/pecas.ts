/** O jeito curto de escrever uma situação: o texto, o que o cliente faz e o porquê. */
import type { Momento, Situacao } from "../situacoes";

type Escolha = readonly [texto: string, reacao: string, porque: string];
const escolha = ([texto, reacao, porque]: Escolha) => ({ texto, reacao, porque });

export const decisao = (
  pergunta: string,
  certa: Escolha,
  errada: Escolha,
  outra: Escolha,
): Momento => ({
  pergunta,
  certa: escolha(certa),
  erradas: [escolha(errada), escolha(outra)],
});
export const situacao = (
  id: string,
  titulo: string,
  onde: Situacao["onde"],
  licao: string,
  cena: string,
  momentos: Situacao["momentos"],
  desfecho: string,
): Situacao => ({ id, titulo, onde, cena, momentos, desfecho, licao });
