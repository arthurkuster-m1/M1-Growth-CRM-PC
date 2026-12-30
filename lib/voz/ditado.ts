/** O texto de um ditado, montado com os pedaços que o navegador vai entregando. Função PURA. */
const limpo = (s: string) => s.replace(/\s+/g, " ").trim();

/**
 * `antes` é o que já estava no campo. No Android, o Chrome repete a frase inteira a cada pedaço ("então", "então
 * você", "então você disse"): o pedaço que começa igual ao anterior toma o lugar dele.
 */
export function juntarDitado(antes: string, pedacos: readonly string[], maximo: number): string {
  const falas: string[] = [];
  for (const p of pedacos.map(limpo).filter(Boolean)) {
    const ultima = falas.at(-1);
    if (ultima && `${p.toLowerCase()} `.startsWith(`${ultima.toLowerCase()} `)) falas.pop();
    falas.push(p);
  }
  // Passou do limite: fica o fim, que é onde está a dúvida.
  return limpo([antes, ...falas].join(" "))
    .slice(-maximo)
    .trim();
}
