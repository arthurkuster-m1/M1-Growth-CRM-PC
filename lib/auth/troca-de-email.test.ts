import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({ env: { INTERNAL_SECRET: "segredo-de-teste" } }));

import {
  codigoConfere,
  criarPedidoDeTroca,
  lerPedidoDeTroca,
  VALIDADE_DA_TROCA_SEGUNDOS,
} from "./troca-de-email";

const USUARIO = "3f2b8a52-6a0e-4a39-9d53-0d6d1f5b7c11";
const OUTRO = "7d1c0f0e-52a4-4a0b-8f0e-2b8f6f3f9a22";
const conta = { usuario: USUARIO, email: "antigo@exemplo.com" };
const criar = () =>
  criarPedidoDeTroca({ usuario: USUARIO, de: "antigo@exemplo.com", para: "Novo@Exemplo.com" });

afterEach(() => vi.useRealTimers());

describe("pedido de troca de e-mail", () => {
  it("o código certo confere, o errado não", () => {
    const { codigo, cookie } = criar();
    const pedido = lerPedidoDeTroca(cookie, conta)!;
    expect(codigo).toMatch(/^\d{6}$/);
    expect(pedido.para).toBe("novo@exemplo.com");
    expect(codigoConfere(pedido, codigo)).toBe(true);
    expect(codigoConfere(pedido, codigo === "000000" ? "000001" : "000000")).toBe(false);
    expect(codigoConfere(pedido, "")).toBe(false);
  });

  it("o código não aparece no cookie", () => {
    const { codigo, cookie } = criar();
    const corpo = JSON.parse(Buffer.from(cookie.split(".")[0]!, "base64url").toString("utf8"));
    expect(Object.values(corpo)).not.toContain(codigo);
  });

  it("recusa cookie mexido, de outra pessoa, vencido ou já usado", () => {
    const { cookie } = criar();
    const [corpo, assinatura] = cookie.split(".") as [string, string];
    const mexido = Buffer.from(
      Buffer.from(corpo, "base64url")
        .toString("utf8")
        .replace("novo@exemplo.com", "vitima@exemplo.com"),
    ).toString("base64url");
    expect(lerPedidoDeTroca(`${mexido}.${assinatura}`, conta)).toBeNull();
    expect(lerPedidoDeTroca(undefined, conta)).toBeNull();
    expect(lerPedidoDeTroca(cookie, { ...conta, usuario: OUTRO })).toBeNull();
    // Depois da troca o e-mail da conta já é outro: o mesmo código não vale de novo.
    expect(lerPedidoDeTroca(cookie, { ...conta, email: "novo@exemplo.com" })).toBeNull();
    vi.useFakeTimers();
    vi.setSystemTime(Date.now() + (VALIDADE_DA_TROCA_SEGUNDOS + 1) * 1000);
    expect(lerPedidoDeTroca(cookie, conta)).toBeNull();
  });
});
