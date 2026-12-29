/**
 * O PERFIL DO CLIENTE: o formato que a rota aceita (Zod) e a conversão entre a linha de
 * `guia_perfil` (snake_case) e o objeto do código.
 */
import { z } from "zod";

import {
  contextoDasRespostas,
  respondida,
  ticketDoCarroChefe,
  type RespostasDaFase0,
} from "./onboarding";
import { alvoDoPeriodo } from "./meta";
import { MODELOS_DE_VENDA, NICHOS, OBJETIVOS, type Perfil, type PerfilGravado } from "./tipos";

/** Link opcional: vazio vira "sem link"; o resto precisa ser um endereço http(s). */
const link = z
  .string()
  .trim()
  .max(500)
  .nullish()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https?:\/\/\S+$/i.test(v), { message: "Endereço inválido." });

export const perfilSchema = z.object({
  nicho: z.enum(NICHOS),
  modelos: z
    .array(z.enum(MODELOS_DE_VENDA))
    .max(MODELOS_DE_VENDA.length)
    .transform((m) => [...new Set(m)]),
  jaTemOferta: z.boolean().default(false),
  objetivo: z
    .enum(OBJETIVOS)
    .nullish()
    .transform((v) => v ?? null),
  ticketMedioCents: z
    .number()
    .int()
    .min(0)
    .max(100_000_000_000)
    .nullish()
    .transform((v) => v ?? null),
  metaLeadsMes: z
    .number()
    .int()
    .min(0)
    .max(1_000_000)
    .nullish()
    .transform((v) => v ?? null),
  siteUrl: link,
  instagramUrl: link,
  googleNegocioUrl: link,
});

export type PerfilDeEntrada = z.infer<typeof perfilSchema>;

/** A linha do banco → o perfil gravado. */
export function perfilDaLinha(l: Record<string, unknown>): PerfilGravado {
  return {
    nicho: l.nicho as PerfilGravado["nicho"],
    modelos: (l.modelos as PerfilGravado["modelos"]) ?? [],
    jaTemOferta: l.ja_tem_oferta === true,
    objetivo: (l.objetivo as PerfilGravado["objetivo"]) ?? null,
    ticketMedioCents:
      l.ticket_medio_cents === null || l.ticket_medio_cents === undefined
        ? null
        : Number(l.ticket_medio_cents),
    metaLeadsMes:
      l.meta_leads_mes === null || l.meta_leads_mes === undefined ? null : Number(l.meta_leads_mes),
    siteUrl: (l.site_url as string | null) ?? null,
    instagramUrl: (l.instagram_url as string | null) ?? null,
    googleNegocioUrl: (l.google_negocio_url as string | null) ?? null,
  };
}

/** O perfil gravado → a linha a gravar (a org e o autor entram na rota, de fonte confiável). */
export function linhaDoPerfil(p: PerfilDeEntrada): Record<string, unknown> {
  return {
    nicho: p.nicho,
    modelos: p.modelos,
    ja_tem_oferta: p.jaTemOferta,
    objetivo: p.objetivo,
    ticket_medio_cents: p.ticketMedioCents,
    meta_leads_mes: p.metaLeadsMes,
    site_url: p.siteUrl,
    instagram_url: p.instagramUrl,
    google_negocio_url: p.googleNegocioUrl,
  };
}

/** O que o diagnóstico precisa do perfil gravado. */
export function perfilParaDiagnostico(p: PerfilGravado): Perfil {
  return {
    nicho: p.nicho,
    modelos: p.modelos,
    jaTemOferta: p.jaTemOferta,
    canaisOnline: [p.siteUrl, p.instagramUrl, p.googleNegocioUrl].filter(Boolean).length,
  };
}

/** Reais digitados ("350" ou "1.250,50") → centavos; vazio → null; ilegível → `undefined`. */
export function centavosDoTexto(texto: string): number | null | undefined {
  const limpo = texto.trim();
  if (limpo === "") return null;
  const n = Number(limpo.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : undefined;
}

const NICHO_DA_RESPOSTA: Record<string, PerfilGravado["nicho"]> = {
  clinica: "clinica",
  imobiliaria: "imobiliaria",
  servico: "servico",
  loja: "loja",
  infoproduto: "infoproduto",
  // O diagnóstico só tem 5 nichos; advocacia e "outro" seguem o caminho de serviços.
  advocacia: "servico",
  outro: "servico",
};
const MODELO_DA_RESPOSTA: Record<string, PerfilGravado["modelos"][number]> = {
  reuniao: "agendamento",
  presencial: "agendamento",
  whatsapp: "whatsapp",
  checkout: "checkout",
  loja: "checkout",
};

/**
 * O Perfil do negócio saído das perguntas iniciais. Sem o nicho (C2) não há perfil: `null`. O que as
 * respostas não dizem fica como estava em `atual`; canal marcado como "não temos" fica sem link.
 */
export function perfilDasRespostas(
  respostas: RespostasDaFase0,
  atual: PerfilGravado | null,
): PerfilGravado | null {
  const texto = (id: string) =>
    respondida(respostas[id]) && typeof respostas[id]?.valor === "string"
      ? (respostas[id].valor as string)
      : null;
  const nicho = NICHO_DA_RESPOSTA[texto("C2") ?? ""];
  if (!nicho) return null;
  const canal = (id: string, antes: string | null | undefined) => {
    if (respostas[id]?.naoTem) return null;
    const v = texto(id);
    if (!v) return antes ?? null;
    if (/^https?:\/\/\S+$/i.test(v)) return v;
    const arroba = /^@?([\w.]+)$/.exec(v)?.[1];
    return id === "A4a" && arroba ? `https://www.instagram.com/${arroba}` : (antes ?? null);
  };
  const d1 = respondida(respostas.D1) ? (respostas.D1!.valor as string[]) : null;
  const leads = alvoDoPeriodo(respostas).leadsNecessarios;
  return {
    nicho,
    modelos: d1
      ? [...new Set(d1.map((x) => MODELO_DA_RESPOSTA[x]).filter((x) => x !== undefined))]
      : (atual?.modelos ?? []),
    jaTemOferta: atual?.jaTemOferta === true || contextoDasRespostas(respostas).tipo === "rapida",
    objetivo: atual?.objetivo ?? null,
    ticketMedioCents: ticketDoCarroChefe(respostas) ?? atual?.ticketMedioCents ?? null,
    metaLeadsMes: leads === null ? (atual?.metaLeadsMes ?? null) : Math.min(1_000_000, leads),
    siteUrl: canal("A3", atual?.siteUrl),
    instagramUrl: canal("A4a", atual?.instagramUrl),
    googleNegocioUrl: canal("A4f", atual?.googleNegocioUrl),
  };
}
