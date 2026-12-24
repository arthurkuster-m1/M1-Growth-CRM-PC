/**
 * A RESPOSTA DE UMA IA antes de virar página: tira o que elas costumam pôr em volta do texto e que o
 * leitor (`lerTextoDaPagina`) não conhece. Só mexe na FORMA, nunca no conteúdo, e mantém o número das
 * linhas, para o erro apontar o lugar certo do que a pessoa colou.
 */
import type { ProblemaDoTexto } from "./texto-estruturado";

const CERCA = /^\s*(```|~~~)/;
const ESTRUTURA = /^\s*(#{1,6}\s|:::)/;

export function limparRespostaDaIa(texto: string): string {
  const linhas = texto.split(/\r?\n/);

  // 1) O bloco de código em volta, e a conversa fora dele ("Aqui está a sua página:").
  if (linhas.some((l) => CERCA.test(l))) {
    let dentro = false;
    const estaDentro = linhas.map((l) => {
      if (CERCA.test(l)) {
        dentro = !dentro;
        return null;
      }
      return dentro;
    });
    // Se há página também fora da cerca, só a cerca sai: melhor sobrar uma frase que faltar texto.
    const temPaginaFora = linhas.some((l, i) => estaDentro[i] === false && ESTRUTURA.test(l));
    estaDentro.forEach((d, i) => {
      if (d === null || (d === false && !temPaginaFora)) linhas[i] = "";
    });
  }

  // 2) Tabela no jeito do Markdown (| a | b | e a linha de traços) dentro de `::: tabela`.
  for (let i = 0; i < linhas.length; i++) {
    if (!/^\s*:::\s*tabela\b/i.test(linhas[i]!)) continue;
    const inicio = i + 1;
    let fim = inicio;
    while (fim < linhas.length && linhas[fim]!.trim() !== ":::") fim++;
    const cheias = linhas.slice(inicio, fim).filter((l) => l.trim() !== "");
    if (cheias.length > 0 && cheias.every((l) => /^\|.*\|$/.test(l.trim()))) {
      for (let j = inicio; j < fim; j++) {
        const l = linhas[j]!.trim();
        if (l === "") continue;
        linhas[j] = /^\|[\s|:-]*-{3}[\s|:-]*\|$/.test(l) ? "" : l.slice(1, -1);
      }
    }
    i = fim;
  }

  // 3) Título de quarto nível em diante (só há três) e a bolinha no lugar do traço.
  return linhas.map((l) => l.replace(/^\s*#{4,6}\s+/, "### ").replace(/^\s*•\s+/, "- ")).join("\n");
}

/** O recado para a IA consertar a própria resposta, com o trecho de cada linha com problema. */
export function pedidoDeCorrecao(texto: string, problemas: readonly ProblemaDoTexto[]): string {
  const linhas = texto.split(/\r?\n/);
  return [
    "O sistema não aceitou o texto da página. Corrija só o que está abaixo, sem mudar o resto, e me devolva o texto INTEIRO de novo, num único bloco de código.",
    "",
    ...problemas.map((p) => {
      const trecho = (linhas[p.linha - 1] ?? "").trim().slice(0, 80);
      return `- Linha ${p.linha}${trecho ? ` («${trecho}»)` : ""}: ${p.erro}`;
    }),
  ].join("\n");
}
