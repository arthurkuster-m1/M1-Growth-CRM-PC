/** A troca de e-mail e de senha em Meu perfil: o que barra, em que ordem, e o que é gravado. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  jar: new Map<string, string>(),
  getUser: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  refreshSession: vi.fn(),
  updateUserById: vi.fn(),
  conferir: vi.fn(),
  mfa: vi.fn(),
  pessoa: vi.fn(),
  configurado: vi.fn(),
  enviar: vi.fn(),
  limitado: vi.fn(),
  audit: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
  cookies: async () => ({
    get: (n: string) => (m.jar.has(n) ? { value: m.jar.get(n) } : undefined),
    set: (n: string, v: string) => void m.jar.set(n, v),
    delete: (n: string) => void m.jar.delete(n),
  }),
}));
vi.mock("@/lib/env", () => ({
  env: { INTERNAL_SECRET: "segredo-de-teste", NEXT_PUBLIC_APP_URL: "https://app.exemplo.com" },
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: {
      getUser: m.getUser,
      updateUser: m.updateUser,
      signOut: m.signOut,
      refreshSession: m.refreshSession,
    },
  }),
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({ auth: { admin: { updateUserById: m.updateUserById } } }),
}));
vi.mock("@/lib/auth/server", () => ({ mfaEmDivida: m.mfa, loadAuthUser: m.pessoa }));
vi.mock("@/lib/auth/senha-atual", () => ({ conferirSenhaAtual: m.conferir }));
vi.mock("@/lib/auth/rate-limit", () => ({
  AUTH_LIMITS: { email_change: {}, email_change_code: {} },
  authRateLimited: m.limitado,
}));
vi.mock("@/lib/email/roteador", () => ({ emailConfigurado: m.configurado, sendEmail: m.enviar }));
vi.mock("@/lib/branding/saida", () => ({
  NEUTROS_DE_SAIDA: { fundo: "#fff", texto: "#000", suave: "#777" },
  marcaDaSaida: async () => ({ nome: "App", accent: "#000", accentFg: "#fff", logoUrl: null }),
}));
vi.mock("@/lib/audit", () => ({ audit: m.audit, hashEmail: (e: string) => `hash:${e.length}` }));

import { confirmarTrocaDeEmail, pedirTrocaDeEmail } from "./trocarEmail";
import { trocarSenha } from "./trocarSenha";

const ID = "3f2b8a52-6a0e-4a39-9d53-0d6d1f5b7c11";
const pedido = { email_novo: "Novo@Exemplo.com", senha_atual: "atual" };
const codigoEnviado = () => /(\d{6})/.exec(m.enviar.mock.calls[0]![0].text)![1]!;

beforeEach(() => {
  vi.clearAllMocks();
  m.jar.clear();
  m.getUser.mockResolvedValue({ data: { user: { id: ID, email: "antigo@exemplo.com" } } });
  m.updateUser.mockResolvedValue({ error: null });
  m.signOut.mockResolvedValue({ error: null });
  m.updateUserById.mockResolvedValue({ error: null });
  m.conferir.mockResolvedValue("ok");
  m.mfa.mockResolvedValue(false);
  m.pessoa.mockResolvedValue({ is_platform_admin: false, platform_admin_scope: null });
  m.configurado.mockResolvedValue(true);
  m.enviar.mockResolvedValue({ ok: true });
  m.limitado.mockResolvedValue(false);
});

describe("trocar e-mail", () => {
  it("manda o código ao endereço novo e só troca depois do código certo", async () => {
    expect(await pedirTrocaDeEmail(pedido)).toEqual({
      ok: true,
      etapa: "codigo_enviado",
      email: "novo@exemplo.com",
    });
    expect(m.enviar.mock.calls[0]![0].to).toBe("novo@exemplo.com");
    expect(m.updateUserById).not.toHaveBeenCalled();

    const certo = codigoEnviado();
    const errado = certo === "000000" ? "000001" : "000000";
    expect(await confirmarTrocaDeEmail(errado)).toEqual({ ok: false, error: "codigo_errado" });
    expect(m.updateUserById).not.toHaveBeenCalled();

    expect(await confirmarTrocaDeEmail(certo)).toMatchObject({ ok: true, etapa: "trocado" });
    expect(m.updateUserById).toHaveBeenCalledWith(ID, {
      email: "novo@exemplo.com",
      email_confirm: true,
    });
    expect(m.refreshSession).toHaveBeenCalled();
    expect(m.jar.size).toBe(0);
    // O endereço antigo é avisado.
    expect(m.enviar.mock.calls[1]![0].to).toBe("antigo@exemplo.com");
  });

  it("senha errada ou segunda etapa pendente: nada é enviado", async () => {
    m.conferir.mockResolvedValue("senha_errada");
    expect(await pedirTrocaDeEmail(pedido)).toEqual({ ok: false, error: "senha_errada" });
    m.mfa.mockResolvedValue(true);
    expect(await pedirTrocaDeEmail(pedido)).toEqual({ ok: false, error: "segunda_etapa" });
    expect(await confirmarTrocaDeEmail("123456")).toEqual({ ok: false, error: "segunda_etapa" });
    expect(m.enviar).not.toHaveBeenCalled();
    expect(m.updateUserById).not.toHaveBeenCalled();
  });

  it("muitas tentativas do código são barradas até com o código certo", async () => {
    await pedirTrocaDeEmail(pedido);
    m.limitado.mockResolvedValue(true);
    expect(await confirmarTrocaDeEmail(codigoEnviado())).toEqual({
      ok: false,
      error: "muitos_pedidos",
    });
    expect(m.updateUserById).not.toHaveBeenCalled();
  });

  it("sem envio de e-mail, só o dono da instalação troca, e com a senha", async () => {
    m.configurado.mockResolvedValue(false);
    expect(await pedirTrocaDeEmail(pedido)).toEqual({ ok: false, error: "email_nao_configurado" });
    m.pessoa.mockResolvedValue({
      is_platform_admin: true,
      platform_admin_scope: "support_readonly",
    });
    expect(await pedirTrocaDeEmail(pedido)).toEqual({ ok: false, error: "email_nao_configurado" });

    m.pessoa.mockResolvedValue({ is_platform_admin: true, platform_admin_scope: "full" });
    m.conferir.mockResolvedValueOnce("senha_errada");
    expect(await pedirTrocaDeEmail(pedido)).toEqual({ ok: false, error: "senha_errada" });
    expect(m.updateUserById).not.toHaveBeenCalled();
    expect(await pedirTrocaDeEmail(pedido)).toMatchObject({ ok: true, etapa: "trocado" });
  });

  it("diz quando o e-mail já é de outra conta", async () => {
    await pedirTrocaDeEmail(pedido);
    m.updateUserById.mockResolvedValue({ error: { code: "email_exists", message: "x" } });
    expect(await confirmarTrocaDeEmail(codigoEnviado())).toEqual({
      ok: false,
      error: "email_em_uso",
    });
  });
});

describe("trocar senha", () => {
  const troca = {
    senha_atual: "Antiga#1",
    senha_nova: "NovaSenha#2",
    senha_confirma: "NovaSenha#2",
  };

  it("troca e encerra as sessões dos outros aparelhos", async () => {
    expect(await trocarSenha(troca)).toEqual({ ok: true });
    expect(m.conferir).toHaveBeenCalledWith("antigo@exemplo.com", "Antiga#1");
    expect(m.updateUser.mock.calls[0]![0].password).toBe("NovaSenha#2");
    expect(m.signOut).toHaveBeenCalledWith({ scope: "others" });
  });

  it("não troca com a senha atual errada, senha fraca, repetida ou segunda etapa pendente", async () => {
    m.conferir.mockResolvedValue("senha_errada");
    expect(await trocarSenha(troca)).toEqual({ ok: false, error: "senha_errada" });
    expect(await trocarSenha({ ...troca, senha_nova: "fraca", senha_confirma: "fraca" })).toEqual({
      ok: false,
      error: "dados_invalidos",
    });
    expect(
      await trocarSenha({ ...troca, senha_nova: "Antiga#1", senha_confirma: "Antiga#1" }),
    ).toEqual({ ok: false, error: "dados_invalidos" });
    m.mfa.mockResolvedValue(true);
    expect(await trocarSenha(troca)).toEqual({ ok: false, error: "segunda_etapa" });
    expect(m.updateUser).not.toHaveBeenCalled();
  });
});
