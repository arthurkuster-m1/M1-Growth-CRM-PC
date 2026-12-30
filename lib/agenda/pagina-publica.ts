/**
 * A PÁGINA PÚBLICA DE AGENDAMENTO (`/agendar/<empresa>`), a parte sem banco: a chave liga/desliga, o
 * endereço e o que o cliente pode mandar.
 *
 * Mora em `organizations.settings.pagina_de_agendamento` e nasce DESLIGADA: nada da empresa aparece
 * na internet antes de alguém dela ligar.
 */
import { z } from "zod";

import type { PeriodoDoEvento } from "@/lib/agenda/evento-do-tipo";
import { canonicalPhoneBR } from "@/lib/channels/phone-variants";

const CHAVE = "pagina_de_agendamento";

const objeto = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

export function paginaPublicaLigada(settings: unknown): boolean {
  return objeto(objeto(settings)[CHAVE]).ativa === true;
}

/** O `settings` inteiro de volta, só com esta chave trocada. */
export function comPaginaPublica(settings: unknown, ativa: boolean): Record<string, unknown> {
  const atual = objeto(settings);
  return { ...atual, [CHAVE]: { ...objeto(atual[CHAVE]), ativa } };
}

export const caminhoDaPaginaPublica = (slug: string): string => `/agendar/${slug}`;

/** `90` → `1 h 30 min`. */
export function duracaoPorExtenso(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return [h ? `${h} h` : "", m ? `${m} min` : ""].filter(Boolean).join(" ");
}

/** Quantos dias a página busca de cada vez. */
export const DIAS_POR_VEZ = 14;

/** Horários futuros que um mesmo WhatsApp pode segurar pela página. */
export const MAXIMO_DE_HORARIOS_POR_CLIENTE = 3;

export const QUALQUER_PROFISSIONAL = "qualquer";
const profissional = z.union([z.string().uuid(), z.literal(QUALQUER_PROFISSIONAL)]);

export const consultaDeHorariosSchema = z.object({
  servico: z.string().uuid(),
  profissional,
  de: z.string().date(),
});

/** Celular ou fixo do Brasil, com DDD. Devolve no formato do cadastro (`+55…`) ou `null`. */
export function telefoneDoCliente(texto: string): string | null {
  const digitos = texto.replace(/\D/g, "").replace(/^0+/, "");
  const nacional = digitos.length >= 12 && digitos.startsWith("55") ? digitos.slice(2) : digitos;
  if (!/^[1-9][1-9](9\d{8}|[2-5]\d{7})$/.test(nacional)) return null;
  return canonicalPhoneBR(`+55${nacional}`);
}

const semQuebras = (v: string) => v.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim();

export const marcacaoPublicaSchema = z.object({
  servico: z.string().uuid(),
  profissional,
  inicio: z.string().datetime({ offset: true }),
  nome: z
    .string()
    .max(200)
    .transform(semQuebras)
    .pipe(
      z
        .string()
        .min(2, "Escreva o seu nome.")
        .max(80, "O nome pode ter até 80 letras.")
        .regex(/\p{L}/u, "Escreva o seu nome.")
        // O nome vai para o aviso no celular da equipe: não pode ser usado para mandar link.
        .refine((n) => !/[<>]|:\/\/|www\./i.test(n), "Escreva só o seu nome."),
    ),
  telefone: z
    .string()
    .max(40)
    .transform((v, ctx) => {
      const numero = telefoneDoCliente(v);
      if (!numero) {
        ctx.addIssue({ code: "custom", message: "Confira o WhatsApp, com o DDD." });
        return z.NEVER;
      }
      return numero;
    }),
  recado: z.string().max(600).transform(semQuebras).pipe(z.string().max(300)).optional(),
  /** Campo-isca: escondido na tela, só robô preenche. */
  site: z.string().max(300).optional(),
});
export type MarcacaoPublica = z.output<typeof marcacaoPublicaSchema>;

export interface ProfissionalPublico {
  id: string;
  nome: string;
}

export interface ServicoPublico {
  id: string;
  nome: string;
  minutos: number;
  preco_centavos: number | null;
  /** Até quantos dias à frente dá para marcar. */
  janela_em_dias: number;
  /** Os dias em que ele acontece, quando é um evento; `null` = toda semana. */
  evento?: PeriodoDoEvento[] | null;
  profissionais: ProfissionalPublico[];
}

/** O que a página mostra depois de marcar. Nada sobre o cadastro do cliente. */
export interface MarcacaoFeita {
  inicio: string;
  fim: string;
  servico: string;
  profissional: string;
}
