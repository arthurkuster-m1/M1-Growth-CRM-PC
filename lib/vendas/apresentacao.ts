/**
 * A APRESENTAÇÃO DA REUNIÃO: os slides de um tipo de reunião. Cada slide é uma imagem já guardada; a etapa do roteiro
 * em que ele abre vai junto. Mora em `organizations.settings.apresentacao_por_tipo`. Funções PURAS.
 */
import { z } from "zod";

import { normalizar } from "./banco";

export const LIMITE_DE_SLIDES = 80;
/** O nome que o servidor dá ao slide que subiu. Só ele entra: assim, trocar os slides nunca apaga outro arquivo. */
const ARQUIVO_DE_SLIDE = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}-slide-\d{3}\.(?:webp|jpg)$/;

export const apresentacaoSchema = z
  .object({
    nome: z.string().trim().min(1).max(160),
    slides: z
      .array(
        z
          .object({
            arquivo: z.string().regex(ARQUIVO_DE_SLIDE),
            /** O título da etapa que começa neste slide. */
            etapa: z.string().trim().min(1).max(200).nullable(),
          })
          .strict(),
      )
      .min(1)
      .max(LIMITE_DE_SLIDES),
  })
  .strict();
export type Apresentacao = z.infer<typeof apresentacaoSchema>;
export type SlideDaReuniao = Apresentacao["slides"][number];

export const lerApresentacao = (bruto: unknown): Apresentacao | null =>
  apresentacaoSchema.safeParse(bruto).data ?? null;

const mesma = (a: string | null, b: string) => a !== null && normalizar(a) === normalizar(b);

/** Onde a etapa começa; `null` = ela não troca o slide. */
export function slideDaEtapa(slides: readonly SlideDaReuniao[], etapa: string): number | null {
  const i = etapa ? slides.findIndex((s) => mesma(s.etapa, etapa)) : -1;
  return i < 0 ? null : i;
}

/** Uma etapa começa num slide só: marcar em outro tira do anterior. */
export const marcarEtapa = (
  slides: readonly SlideDaReuniao[],
  indice: number,
  etapa: string | null,
): SlideDaReuniao[] =>
  slides.map((s, i) =>
    i === indice ? { ...s, etapa } : etapa && mesma(s.etapa, etapa) ? { ...s, etapa: null } : s,
  );

/** Os slides mudaram: a ligação com o roteiro continua, pela posição. */
export const trocarSlides = (
  antes: Apresentacao | null,
  nome: string,
  arquivos: readonly string[],
): Apresentacao => ({
  nome: nome.trim().slice(0, 160) || "Apresentação",
  slides: arquivos.map((arquivo, i) => ({ arquivo, etapa: antes?.slides[i]?.etapa ?? null })),
});

export const arquivosQueSairam = (antes: Apresentacao | null, depois: Apresentacao | null) => {
  const ficam = new Set(depois?.slides.map((s) => s.arquivo));
  return (antes?.slides ?? []).map((s) => s.arquivo).filter((a) => !ficam.has(a));
};

// ─── a conversa entre o guia e a janela que o cliente vê ──────────────────────────────────────

/** O que passa de uma janela para a outra, no mesmo navegador. O nome do cliente nunca vai. */
export type Recado =
  | { de: "guia"; tipo: "estado"; slides: string[]; atual: number }
  | { de: "guia"; tipo: "cade" }
  | { de: "tela"; tipo: "oi" }
  | { de: "tela"; tipo: "tchau" }
  | { de: "tela"; tipo: "ir"; atual: number };
export const canalDaApresentacao = (reuniao: string) => `m1:apresentacao:${reuniao}`;
export const enderecoDaApresentacao = (reuniao: string) => `/apresentar/${reuniao}`;
