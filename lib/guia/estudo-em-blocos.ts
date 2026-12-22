/**
 * DO ESTUDO PARA A PÁGINA DA ESTRATÉGIA — funções PURAS. O texto de um estudo (Markdown simples:
 * títulos, listas e parágrafos) vira os blocos de uma página de Marketing, para entrar como
 * RASCUNHO. O primeiro bloco é sempre o aviso "gerado por IA / revise antes de publicar".
 */
import { emBranco, lerDocumento } from "@/lib/anotacoes/documento";
import { MAXIMO_DE_BLOCOS, blocosSchema, type Bloco } from "@/lib/marketing/blocos";

import type { EstudoId } from "./estudos";

/** Qual página da Estratégia cada estudo preenche (os que não têm página ficam só no Guia). */
export const PAGINA_DO_ESTUDO: Partial<Record<EstudoId, string>> = {
  funil: "mapeamento-do-funil",
  persona: "estudo-de-persona",
  concorrencia: "analise-de-concorrencia",
};

const limpar = (t: string) =>
  t
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .trim();
const corta = (t: string, max: number) =>
  t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;

export function estudoEmBlocos(markdown: string, aviso: string): Bloco[] {
  const blocos: Bloco[] = [];
  let n = 0;
  const id = () => `ia${(n++).toString(36)}`;
  blocos.push({ id: id(), tipo: "destaque", tom: "atencao", texto: corta(aviso, 5000) });

  let paragrafo: string[] = [];
  let itens: string[] = [];
  let numerada = false;
  const fechaParagrafo = () => {
    const t = limpar(paragrafo.join(" "));
    paragrafo = [];
    if (t) blocos.push({ id: id(), tipo: "texto", texto: corta(t, 5000) });
  };
  const fechaLista = () => {
    for (let i = 0; i < itens.length; i += 40) {
      blocos.push({
        id: id(),
        tipo: "lista",
        estilo: numerada ? "numerada" : "marcadores",
        itens: itens.slice(i, i + 40),
      });
    }
    itens = [];
  };

  for (const bruta of markdown.replace(/\r/g, "").split("\n")) {
    const linha = bruta.trim();
    const titulo = /^(#{1,6})\s+(.+)$/.exec(linha);
    const marcador = /^[-*•]\s+(.+)$/.exec(linha);
    const numero = /^\d+[.)]\s+(.+)$/.exec(linha);
    if (titulo) {
      fechaParagrafo();
      fechaLista();
      const nivel = Math.min(3, Math.max(1, titulo[1]!.length)) as 1 | 2 | 3;
      blocos.push({ id: id(), tipo: "titulo", nivel, texto: corta(limpar(titulo[2]!), 200) });
    } else if (marcador || numero) {
      fechaParagrafo();
      const novaNumerada = !!numero;
      if (itens.length > 0 && novaNumerada !== numerada) fechaLista();
      numerada = novaNumerada;
      itens.push(corta(limpar((marcador ?? numero)![1]!), 200));
    } else if (linha === "") {
      fechaParagrafo();
      fechaLista();
    } else if (/^(-{3,}|\*{3,})$/.test(linha)) {
      fechaParagrafo();
      fechaLista();
    } else {
      fechaLista();
      paragrafo.push(linha);
    }
  }
  fechaParagrafo();
  fechaLista();
  return blocosSchema.parse(blocos.slice(0, MAXIMO_DE_BLOCOS));
}

/** A página tem algum conteúdo no rascunho (então não se sobrescreve sem confirmar)? */
export const rascunhoTemConteudo = (blocos: unknown): boolean => !emBranco(lerDocumento(blocos));
