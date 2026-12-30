/**
 * TREINAR O ROTEIRO: a pessoa lê em voz alta, apaga uma palavra, lê de novo completando o espaço, e segue até não
 * sobrar nenhuma. O roteiro é o da Agenda (a página de atendimento de cada tipo), nunca uma cópia. Funções PURAS.
 */
import { ROTEIRO_DE_VENDAS } from "@/lib/agenda/atendimentos";
import {
  blocosDoModelo,
  type ModeloDeAtendimentoDoTipo,
} from "@/lib/agenda/modelos-de-atendimento";
import { semAnotacoes, type Documento, type NoDoDocumento } from "@/lib/anotacoes/documento";

import { embaralhar, sorteador } from "./treino";

export interface EtapaDoRoteiro {
  titulo: string;
  falas: string[];
}

const textoDe = (n: NoDoDocumento): string =>
  n.type === "text"
    ? (n.text ?? "")
    : n.type === "hardBreak"
      ? " "
      : (n.content ?? []).map(textoDe).join("");
/** Os blocos que são uma linha de texto; o resto (lista, tópico, colunas…) se abre. */
const LINHAS = new Set(["paragraph", "detailsSummary", "codeBlock"]);

export function etapasDoDocumento(documento: Documento): EtapaDoRoteiro[] {
  const etapas: EtapaDoRoteiro[] = [];
  const andar = (nos: readonly NoDoDocumento[]) => {
    for (const n of nos) {
      if (n.type === "heading") etapas.push({ titulo: textoDe(n).trim(), falas: [] });
      else if (LINHAS.has(n.type)) {
        const fala = textoDe(n).replace(/\s+/g, " ").trim();
        if (!fala) continue;
        if (etapas.length === 0) etapas.push({ titulo: "", falas: [] });
        etapas.at(-1)!.falas.push(fala);
      } else if (n.content) andar(n.content);
    }
  };
  andar(semAnotacoes(documento));
  // Título sem fala (como o espaço de Anotações) não se treina.
  return etapas.filter((e) => e.falas.length > 0);
}

export const etapasDoModelo = (m: ModeloDeAtendimentoDoTipo): EtapaDoRoteiro[] =>
  etapasDoDocumento(blocosDoModelo(m));

/** Ninguém escreveu as falas ainda: o que aparece são as dicas do padrão. */
export const ehRoteiroPadrao = (m: ModeloDeAtendimentoDoTipo): boolean =>
  !m.blocos_do_modelo &&
  m.modelo === "vendas" &&
  JSON.stringify(m.roteiro) === JSON.stringify(ROTEIRO_DE_VENDAS);

export interface Pedaco {
  texto: string;
  /** A posição da palavra no roteiro; `null` = pontuação, espaço ou [campo], que nunca se apaga. */
  palavra: number | null;
}

/** `[nome da pessoa]` muda a cada venda: fica sempre à vista. */
const PARTES = /\[[^\]]*\]|[\p{L}\p{N}]+(?:['’\-.,][\p{L}\p{N}]+)*/gu;

export function pedacosDasEtapas(etapas: readonly EtapaDoRoteiro[]): {
  etapas: { titulo: string; falas: Pedaco[][] }[];
  total: number;
} {
  let total = 0;
  const separar = (fala: string): Pedaco[] => {
    const saida: Pedaco[] = [];
    let fim = 0;
    for (const m of fala.matchAll(PARTES)) {
      if (m.index > fim) saida.push({ texto: fala.slice(fim, m.index), palavra: null });
      saida.push({ texto: m[0], palavra: m[0].startsWith("[") ? null : total++ });
      fim = m.index + m[0].length;
    }
    if (fim < fala.length) saida.push({ texto: fala.slice(fim), palavra: null });
    return saida;
  };
  return {
    etapas: etapas.map((e) => ({ titulo: e.titulo, falas: e.falas.map(separar) })),
    total,
  };
}

/** Muda quando o texto muda: o treino guardado de um roteiro antigo não serve para o novo. */
export function marcaDoTexto(etapas: readonly EtapaDoRoteiro[]): string {
  let h = 5381;
  for (const c of etapas.flatMap((e) => e.falas).join("\n"))
    h = ((h * 33) ^ c.codePointAt(0)!) >>> 0;
  return h.toString(36);
}

/** A ordem em que as palavras somem. A mesma semente dá a mesma ordem: dá para continuar outro dia. */
export const ordemDeApagar = (total: number, semente: number): number[] =>
  embaralhar(
    Array.from({ length: total }, (_, i) => i),
    sorteador(semente),
  );

// ─── o roteiro pronto ─────────────────────────────────────────────────────────────────────────

export const ROTEIRO_PRONTO: readonly EtapaDoRoteiro[] = [
  {
    titulo: "Abertura",
    falas: [
      "Oi, [nome], tudo bem? Obrigado por separar esse tempo. A ideia é simples: primeiro eu entendo o seu momento, depois te digo se consigo ajudar. Se fizer sentido, te mostro como. Pode ser assim?",
    ],
  },
  {
    titulo: "Motivo",
    falas: ["Me conta: o que fez você marcar essa conversa justamente agora?"],
  },
  {
    titulo: "Diagnóstico",
    falas: [
      "Como isso funciona hoje aí? E qual parte mais te incomoda?",
      "O que você já tentou para resolver? O que funcionou e o que faltou?",
    ],
  },
  {
    titulo: "Impacto",
    falas: [
      "Quando isso acontece, o que você perde: dinheiro, tempo ou cliente?",
      "Se nada mudar nos próximos seis meses, como fica?",
    ],
  },
  {
    titulo: "Resumo",
    falas: [
      "Deixa eu ver se entendi. Hoje você está em [situação], quer chegar em [objetivo], e o que trava é [problema]. É isso, ou esqueci alguma coisa?",
    ],
  },
  {
    titulo: "Solução",
    falas: [
      "Pelo que você me contou, eu consigo ajudar. São três passos: [passo 1], [passo 2] e [passo 3].",
      "Isso resolve o que você falou no começo. Faz sentido para você até aqui?",
    ],
  },
  {
    titulo: "Investimento",
    falas: [
      "O investimento é de [valor], e já inclui tudo o que eu te mostrei. Você prefere pagar à vista ou parcelado?",
    ],
  },
  {
    titulo: "Objeção",
    falas: ["Entendo. Me ajuda a ver direito: o que mais pesa na sua decisão agora?"],
  },
  {
    titulo: "Fechamento",
    falas: [
      "Ótimo, então vamos começar. Vou te mandar o contrato agora e já deixo marcado o nosso primeiro encontro em [data]. Ficou alguma dúvida?",
    ],
  },
];

/** O roteiro com falas, no formato do editor da Agenda. */
export const documentoDoRoteiroPronto = (): Documento =>
  ROTEIRO_PRONTO.flatMap((e): Documento => [
    { type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: e.titulo }] },
    ...e.falas.map((text) => ({ type: "paragraph", content: [{ type: "text", text }] })),
  ]);

// ─── os roteiros na tela ──────────────────────────────────────────────────────────────────────

export interface RoteirosDaAgenda {
  modelos: Record<string, ModeloDeAtendimentoDoTipo>;
  tipos: { id: string; nome: string }[];
}
export interface RoteiroNaTela {
  id: string;
  nome: string;
  modelo: ModeloDeAtendimentoDoTipo | null;
  /** Ninguém escreveu o da empresa: o que aparece é o modelo pronto. */
  pronto: boolean;
  etapas: readonly EtapaDoRoteiro[];
}

/** Os roteiros da empresa, o de vendas primeiro. Nunca vem vazio: sem nenhum, é o modelo pronto. */
export function roteirosDe({ modelos, tipos }: RoteirosDaAgenda): RoteiroNaTela[] {
  const saida = tipos.flatMap(({ id, nome }): RoteiroNaTela[] => {
    const modelo = modelos[id];
    if (!modelo) return [];
    const pronto = ehRoteiroPadrao(modelo);
    const etapas = pronto ? ROTEIRO_PRONTO : etapasDoModelo(modelo);
    if (etapas.length === 0 && modelo.modelo !== "vendas") return [];
    return [{ id, nome, modelo, pronto, etapas }];
  });
  if (saida.length > 0)
    return saida.sort(
      (a, b) => Number(b.modelo?.modelo === "vendas") - Number(a.modelo?.modelo === "vendas"),
    );
  return [
    { id: "pronto", nome: "Reunião de vendas", modelo: null, pronto: true, etapas: ROTEIRO_PRONTO },
  ];
}
