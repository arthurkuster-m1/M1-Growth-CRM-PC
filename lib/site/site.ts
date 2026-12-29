/**
 * O SITE DE UMA PÁGINA da empresa (`/site/<empresa>`), a parte sem banco: o que a empresa escreve e
 * como isso é lido e gravado.
 *
 * Mora em `organizations.settings.site` e nasce FORA DO AR. O logo e a cor não ficam aqui: são os da
 * empresa (Configurações › Sua empresa). Os serviços são os da Agenda.
 */
import { z } from "zod";

import { telefoneDoCliente } from "@/lib/agenda/pagina-publica";

const CHAVE = "site";

const objeto = (v: unknown): Record<string, unknown> =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

export interface TextosDoSite {
  frase: string;
  sobre: string;
  /** No formato do cadastro (`+55…`); vazio = sem botão. */
  whatsapp: string;
  endereco: string;
}
export interface SiteDaOrganizacao extends TextosDoSite {
  ativo: boolean;
}

export const LIMITES = { frase: 120, sobre: 1500, endereco: 200 } as const;

const linha = (limite: number) =>
  z
    .string()
    .max(limite * 2)
    .transform((v) => v.replace(/[\p{Cc}\s]+/gu, " ").trim())
    .pipe(z.string().max(limite));

export const mudancaDoSiteSchema = z
  .object({
    ativo: z.boolean(),
    frase: linha(LIMITES.frase),
    // Texto corrido: mantém as quebras de linha, sem abrir buracos.
    sobre: z
      .string()
      .max(LIMITES.sobre * 2)
      .transform((v) =>
        v
          .replace(/\r\n?/g, "\n")
          .replace(/[^\P{Cc}\n]/gu, " ")
          .replace(/\n{3,}/g, "\n\n")
          .trim(),
      )
      .pipe(z.string().max(LIMITES.sobre)),
    whatsapp: z
      .string()
      .max(40)
      .transform((v, ctx) => {
        if (!v.trim()) return "";
        const numero = telefoneDoCliente(v);
        if (!numero) {
          ctx.addIssue({ code: "custom", message: "Confira o WhatsApp, com o DDD." });
          return z.NEVER;
        }
        return numero;
      }),
    endereco: linha(LIMITES.endereco),
  })
  .partial()
  .refine((m) => Object.keys(m).length > 0);
export type MudancaDoSite = z.output<typeof mudancaDoSiteSchema>;

/** Lê sem confiar no que está gravado: campo estranho vale vazio. */
export function lerSite(settings: unknown): SiteDaOrganizacao {
  const bruto = objeto(objeto(settings)[CHAVE]);
  const texto = (k: string) => (typeof bruto[k] === "string" ? bruto[k] : "");
  return {
    ativo: bruto.ativo === true,
    frase: texto("frase"),
    sobre: texto("sobre"),
    whatsapp: telefoneDoCliente(texto("whatsapp")) ?? "",
    endereco: texto("endereco"),
  };
}

/** O `settings` inteiro de volta, só com esta chave trocada. */
export function comSite(settings: unknown, mudanca: MudancaDoSite): Record<string, unknown> {
  return { ...objeto(settings), [CHAVE]: { ...lerSite(settings), ...mudanca } };
}

export const caminhoDoSite = (slug: string): string => `/site/${slug}`;

export const linkDoWhatsapp = (numero: string): string =>
  `https://wa.me/${numero.replace(/\D/g, "")}?text=${encodeURIComponent("Olá! Vim pelo site.")}`;

export const linkDoMapa = (endereco: string): string =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`;

/** `+5511999998888` → `(11) 99999-8888`. */
export function telefoneParaLer(numero: string): string {
  const d = numero.replace(/^\+55/, "");
  return `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}`;
}

export interface ServicoDoSite {
  id: string;
  nome: string;
  minutos: number;
  preco_centavos: number | null;
}
