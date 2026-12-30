/**
 * O TREINO: quais objeções entram na rodada, as opções da múltipla escolha e o progresso. Tudo sai das respostas
 * gravadas (`vendas_treinos`): 0 = não sabia, 1 = quase, 2 = sabia. Funções PURAS; o sorteio vem de fora.
 */
import { z } from "zod";

import { respostaCompleta, type ItemDoBanco } from "./banco";
import { ERROS_COMUNS } from "./base-de-objecoes";
import { IDS_DAS_OBJECOES, type TipoDeObjecao } from "./objecoes";

export const JOGOS = ["cartoes", "escolha", "roteiro", "situacoes"] as const;
export type Jogo = (typeof JOGOS)[number];
export type Resultado = 0 | 1 | 2;

export const respostaDoTreinoSchema = z.object({
  jogo: z.enum(JOGOS),
  item: z.string().trim().min(1).max(300),
  tipo: z.enum(IDS_DAS_OBJECOES).nullable().default(null),
  resultado: z.union([z.literal(0), z.literal(1), z.literal(2)]),
});
export interface RespostaDoTreino extends z.infer<typeof respostaDoTreinoSchema> {
  /** ISO. */
  em: string;
}

export const TAMANHO_DA_RODADA = 10;
/** Quantos dias esperar até ver de novo, por acertos seguidos em dias diferentes. */
const ESPERA_EM_DIAS = [0, 1, 3, 7, 14, 30] as const;
const DIA = 86_400_000;

export const diaDe = (iso: string | number): string => new Date(iso).toLocaleDateString("sv-SE");

export interface MemoriaDoItem {
  nivel: number;
  vistoEm: string;
}

/** O quanto a pessoa já sabe de cada objeção. Acertar duas vezes no mesmo dia conta uma. */
export function memoria(respostas: readonly RespostaDoTreino[]): Map<string, MemoriaDoItem> {
  const saida = new Map<string, MemoriaDoItem & { subiuEm?: string }>();
  for (const r of [...respostas].sort((a, b) => a.em.localeCompare(b.em))) {
    if (r.jogo === "roteiro") continue;
    const antes = saida.get(r.item) ?? { nivel: 0, vistoEm: r.em };
    const dia = diaDe(r.em);
    if (r.resultado === 0) saida.set(r.item, { nivel: 0, vistoEm: r.em });
    else if (r.resultado === 1)
      saida.set(r.item, { nivel: Math.min(antes.nivel, 1), vistoEm: r.em });
    else {
      const sobe = antes.subiuEm !== dia;
      const nivel = Math.min(antes.nivel + (sobe ? 1 : 0), ESPERA_EM_DIAS.length - 1);
      saida.set(r.item, { nivel: Math.max(nivel, 1), vistoEm: r.em, subiuEm: dia });
    }
  }
  return saida;
}

/** Sorteio repetível: a mesma semente dá a mesma ordem. */
export function sorteador(semente: number): () => number {
  let s = semente >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function embaralhar<T>(lista: readonly T[], sorteio: () => number): T[] {
  const saida = [...lista];
  for (let i = saida.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1));
    [saida[i], saida[j]] = [saida[j]!, saida[i]!];
  }
  return saida;
}

/** Primeiro as que errou, depois as nunca vistas, as que já venceram e, se faltar, as mais antigas. */
export function escolherRodada<T extends { chave: string }>(
  itens: readonly T[],
  respostas: readonly RespostaDoTreino[],
  agora: number,
  sorteio: () => number,
  quantas = TAMANHO_DA_RODADA,
): T[] {
  const m = memoria(respostas);
  const grupo = (i: T): number => {
    const e = m.get(i.chave);
    if (!e) return 1;
    if (e.nivel === 0) return 0;
    const vence = new Date(e.vistoEm).getTime() + ESPERA_EM_DIAS[e.nivel]! * DIA;
    return vence <= agora ? 2 : 3;
  };
  const visto = (i: T) => m.get(i.chave)?.vistoEm ?? "";
  return embaralhar(itens, sorteio)
    .map((i) => ({ i, g: grupo(i) }))
    .sort((a, b) => a.g - b.g || (a.g >= 2 ? visto(a.i).localeCompare(visto(b.i)) : 0))
    .slice(0, quantas)
    .map(({ i }) => i);
}

export interface Opcao {
  texto: string;
  certa: boolean;
  porque: string;
  /** O que o cliente faz depois dessa escolha (só nas situações). */
  reacao?: string;
}

/** Quatro caminhos: a resposta aprovada e três erros comuns daquele tipo de objeção. */
export function opcoesDaObjecao(item: ItemDoBanco, sorteio: () => number): Opcao[] {
  const comuns = embaralhar(ERROS_COMUNS[item.tipo], sorteio).slice(0, 3);
  return embaralhar(
    [
      {
        texto: respostaCompleta(item),
        certa: true,
        porque: "Reconhece o que a pessoa disse e devolve a conversa com uma pergunta.",
      },
      ...comuns.map((e) => ({ ...e, certa: false })),
    ].map((o) =>
      o.certa && !item.pergunta.trim()
        ? { ...o, porque: "É a resposta aprovada pela sua empresa." }
        : o,
    ),
    sorteio,
  );
}

export const taxaDeAcerto = (rs: readonly RespostaDoTreino[]): number =>
  rs.filter((r) => r.resultado === 2).length / rs.length;

/** O tipo de objeção com menor acerto (mínimo de 3 respostas e abaixo de 80%). */
export function tipoMaisFraco(respostas: readonly RespostaDoTreino[]): TipoDeObjecao | null {
  const fracos = IDS_DAS_OBJECOES.map((tipo) => ({
    tipo,
    rs: respostas.filter((r) => r.tipo === tipo),
  }))
    .filter(({ rs }) => rs.length >= 3 && taxaDeAcerto(rs) < 0.8)
    .sort((a, b) => taxaDeAcerto(a.rs) - taxaDeAcerto(b.rs));
  return fracos[0]?.tipo ?? null;
}

export interface ResumoDoTreino {
  /** Dias seguidos treinando, contando hoje ou ontem como último. */
  diasSeguidos: number;
  hoje: number;
  /** % de "sabia" nos últimos 30 dias; `null` sem resposta nenhuma. */
  acerto: number | null;
  treinarMais: TipoDeObjecao | null;
}

export function resumoDoTreino(
  respostas: readonly RespostaDoTreino[],
  agora: number,
): ResumoDoTreino {
  const dias = new Set(respostas.map((r) => diaDe(r.em)));
  const data = new Date(agora);
  const dia = () => data.toLocaleDateString("sv-SE");
  const hoje = dia();
  if (!dias.has(hoje)) data.setDate(data.getDate() - 1);
  let diasSeguidos = 0;
  while (dias.has(dia())) {
    diasSeguidos++;
    data.setDate(data.getDate() - 1);
  }
  const recentes = respostas.filter(
    (r) => r.jogo !== "roteiro" && new Date(r.em).getTime() >= agora - 30 * DIA,
  );
  return {
    diasSeguidos,
    hoje: respostas.filter((r) => diaDe(r.em) === hoje).length,
    acerto: recentes.length ? Math.round(taxaDeAcerto(recentes) * 100) : null,
    treinarMais: tipoMaisFraco(recentes),
  };
}
