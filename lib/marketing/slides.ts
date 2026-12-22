import { lerBlocoDoCrm, NO_DO_CRM } from "@/lib/anotacoes/blocosDoCrm";
import type { Documento, NoDoDocumento } from "@/lib/anotacoes/documento";

/**
 * DE PÁGINA PARA APRESENTAÇÃO: o mesmo documento, repartido em slides.
 *
 * Regras:
 *  - o slide 0 é a CAPA (o título e a descrição da página);
 *  - cada título de nível 1 ou 2 abre um slide novo e o que vem depois vai nele; o de nível 3 fica
 *    dentro do slide, e nunca sozinho no fim dele;
 *  - o que vem antes do primeiro título forma um slide sem título;
 *  - slide cheio é partido (continuação);
 *  - blocos GRANDES (oferta, tabela, calculadora) ganham um slide só para eles — o que passar da
 *    altura da tela rola, sempre a partir do topo;
 *  - o divisor só marca a quebra; ele, o índice e as linhas vazias não aparecem;
 *  - página sem nada escrito vira só a capa.
 */
export interface Slide {
  chave: string;
  tipo: "capa" | "conteudo";
  nos: Documento;
}

/** Quanto cabe num slide: um bloco vale 1; um parágrafo, pelo tamanho. */
export const CABE_NO_SLIDE = 4;
const LETRAS_DE_UM_BLOCO = 400;

const textoDe = (n: NoDoDocumento): string => n.text ?? (n.content ?? []).map(textoDe).join("");
const ehTitulo = (n: NoDoDocumento, niveis: readonly number[]): boolean =>
  n.type === "heading" && niveis.includes(Number(n.attrs?.level));

/** Sozinho, já enche uma tela (vale também dentro de uma coluna). */
function ehGrande(n: NoDoDocumento): boolean {
  if (n.type === "table" || n.type === "contas") return true;
  if (n.type === NO_DO_CRM) {
    const tipo = lerBlocoDoCrm(n.attrs?.dados)?.tipo;
    return tipo === "oferta" || tipo === "calculadora";
  }
  return n.type === "colunas" && (n.content ?? []).some((c) => (c.content ?? []).some(ehGrande));
}

const peso = (n: NoDoDocumento): number =>
  n.type === "paragraph" || n.type === "heading"
    ? Math.min(CABE_NO_SLIDE, Math.max(0.5, textoDe(n).length / LETRAS_DE_UM_BLOCO))
    : 1;

const naoAparece = (n: NoDoDocumento): boolean =>
  n.type === "indice" ||
  ((n.type === "paragraph" || n.type === "heading") && !(n.content ?? []).length);

export function slidesDaPagina(documento: Documento): Slide[] {
  const slides: Slide[] = [{ chave: "capa", tipo: "capa", nos: [] }];
  let aberto: Slide | null = null;
  let cheio = 0;
  const abrir = (nos: Documento): Slide => {
    const novo: Slide = { chave: `s${slides.length}`, tipo: "conteudo", nos };
    slides.push(novo);
    cheio = 0;
    return novo;
  };

  for (const n of documento) {
    if (n.type === "horizontalRule") {
      aberto = null;
      continue;
    }
    if (naoAparece(n)) continue;
    if (ehTitulo(n, [1, 2])) {
      aberto = abrir([n]);
      continue;
    }
    if (ehGrande(n)) {
      // Fica com o título que acabou de abrir; o que vier depois abre outro.
      if (aberto?.nos.every((x) => x.type === "heading")) aberto.nos.push(n);
      else abrir([n]);
      aberto = null;
      continue;
    }
    if (aberto && cheio + peso(n) > CABE_NO_SLIDE && cheio > 0) {
      const ultimo: NoDoDocumento | undefined = aberto.nos.at(-1);
      const vaiJunto = ultimo !== undefined && ehTitulo(ultimo, [3]) && aberto.nos.length > 1;
      if (vaiJunto) aberto.nos.pop();
      aberto = abrir(vaiJunto ? [ultimo] : []);
    }
    aberto ??= abrir([]);
    aberto.nos.push(n);
    cheio += peso(n);
  }
  return slides;
}
