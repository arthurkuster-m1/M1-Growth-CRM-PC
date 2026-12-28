import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

import { z } from "zod";

import { env } from "@/lib/env";

/**
 * O pedido de troca de e-mail em andamento.
 *
 * Mora num cookie `httpOnly` ASSINADO, e não numa tabela: vale 15 minutos, é de uma pessoa só, e
 * sobrevive a ela sair do app para ler o código no e-mail. O código em si nunca vai no cookie, só a
 * assinatura dele, feita com o segredo do servidor: quem lê o próprio cookie não descobre o código.
 *
 * Não dá para usar duas vezes: o pedido guarda o e-mail ANTIGO, e quem confirma confere que ele
 * ainda é o e-mail da conta.
 */
export const COOKIE_DA_TROCA_DE_EMAIL = "troca_de_email";
export const VALIDADE_DA_TROCA_SEGUNDOS = 15 * 60;

const pedidoSchema = z.object({
  usuario: z.string().uuid(),
  de: z.string().email(),
  para: z.string().email(),
  sal: z.string().min(16),
  prova: z.string().min(1),
  exp: z.number().int().positive(),
});

export type PedidoDeTroca = z.infer<typeof pedidoSchema>;

function assinar(proposito: "pedido" | "codigo", texto: string): string {
  return createHmac("sha256", env.INTERNAL_SECRET)
    .update(`troca-de-email:${proposito}:${texto}`)
    .digest("base64url");
}

function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function provaDoCodigo(p: Pick<PedidoDeTroca, "usuario" | "de" | "para" | "sal">, codigo: string) {
  return assinar("codigo", JSON.stringify([p.usuario, p.de, p.para, p.sal, codigo]));
}

export function criarPedidoDeTroca(dados: { usuario: string; de: string; para: string }): {
  codigo: string;
  cookie: string;
} {
  const codigo = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const base = {
    usuario: dados.usuario,
    de: dados.de.trim().toLowerCase(),
    para: dados.para.trim().toLowerCase(),
    sal: randomBytes(16).toString("base64url"),
  };
  const pedido: PedidoDeTroca = {
    ...base,
    prova: provaDoCodigo(base, codigo),
    exp: Math.floor(Date.now() / 1000) + VALIDADE_DA_TROCA_SEGUNDOS,
  };
  const corpo = Buffer.from(JSON.stringify(pedido), "utf8").toString("base64url");
  return { codigo, cookie: `${corpo}.${assinar("pedido", corpo)}` };
}

/** O pedido do cookie, só se for desta pessoa, ainda valer e o e-mail da conta não tiver mudado. */
export function lerPedidoDeTroca(
  cookie: string | undefined,
  conta: { usuario: string; email: string },
): PedidoDeTroca | null {
  const [corpo, assinatura, sobra] = (cookie ?? "").split(".");
  if (!corpo || !assinatura || sobra !== undefined) return null;
  if (!iguais(assinatura, assinar("pedido", corpo))) return null;
  let cru: unknown;
  try {
    cru = JSON.parse(Buffer.from(corpo, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const lido = pedidoSchema.safeParse(cru);
  if (!lido.success) return null;
  const pedido = lido.data;
  if (pedido.exp * 1000 <= Date.now()) return null;
  if (pedido.usuario !== conta.usuario) return null;
  if (pedido.de !== conta.email.trim().toLowerCase()) return null;
  return pedido;
}

export function codigoConfere(pedido: PedidoDeTroca, codigo: string): boolean {
  return /^\d{6}$/.test(codigo) && iguais(pedido.prova, provaDoCodigo(pedido, codigo));
}
