/** Um exemplo para treinar uma lição: a cena, o que fazer e dois erros que gente boa comete. */
export interface Caminho {
  texto: string;
  porque: string;
}
export interface Exemplo {
  cena: string;
  certa: Caminho;
  erradas: readonly [Caminho, Caminho];
}
type Par = readonly [texto: string, porque: string];

const caminho = ([texto, porque]: Par): Caminho => ({ texto, porque });
export const exemplo = (cena: string, certa: Par, errada: Par, outra: Par): Exemplo => ({
  cena,
  certa: caminho(certa),
  erradas: [caminho(errada), caminho(outra)],
});
/** O id da lição → os exemplos dela. O exercício da própria lição é o primeiro; aqui estão os outros nove. */
export type Exemplos = Readonly<Record<string, readonly Exemplo[]>>;
