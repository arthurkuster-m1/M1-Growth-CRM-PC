import { describe, expect, it } from "vitest";

import {
  alterarChaveSchema,
  atribuicaoSchema,
  novaChaveSchema,
  provedorTemPesquisa,
  resumoDosClientes,
  rotuloDoProvedor,
  situacaoDoCliente,
} from "./tipos";

const chave = "sk-ant-api03-ABCDEFGHIJKLMNOPQRSTUVWXYZ";

describe("cadastro de chave", () => {
  it("aceita um provedor conhecido, com nome e chave", () => {
    expect(
      novaChaveSchema.safeParse({ provider: "anthropic", label: "Claude principal", apiKey: chave })
        .success,
    ).toBe(true);
  });
  it("recusa provedor desconhecido, nome vazio e chave curta ou com espaço", () => {
    expect(
      novaChaveSchema.safeParse({ provider: "meu-modelo", label: "x", apiKey: chave }).success,
    ).toBe(false);
    expect(
      novaChaveSchema.safeParse({ provider: "openai", label: "  ", apiKey: chave }).success,
    ).toBe(false);
    expect(
      novaChaveSchema.safeParse({ provider: "openai", label: "x", apiKey: "curta" }).success,
    ).toBe(false);
    expect(
      novaChaveSchema.safeParse({
        provider: "openai",
        label: "x",
        apiKey: "sk-uma chave com espaço 123456",
      }).success,
    ).toBe(false);
  });
  it("recusa campo desconhecido (não deixa passar nada além do combinado)", () => {
    expect(
      novaChaveSchema.safeParse({
        provider: "openai",
        label: "x",
        apiKey: chave,
        organizationId: "z",
      }).success,
    ).toBe(false);
  });
  it("o teto é opcional, em centavos, nunca negativo", () => {
    expect(
      novaChaveSchema.safeParse({
        provider: "openai",
        label: "x",
        apiKey: chave,
        tetoMensalCents: 10000,
      }).success,
    ).toBe(true);
    expect(
      novaChaveSchema.safeParse({
        provider: "openai",
        label: "x",
        apiKey: chave,
        tetoMensalCents: null,
      }).success,
    ).toBe(true);
    expect(
      novaChaveSchema.safeParse({
        provider: "openai",
        label: "x",
        apiKey: chave,
        tetoMensalCents: -1,
      }).success,
    ).toBe(false);
  });
});

describe("alterar chave", () => {
  it("aceita ativar, renomear e mudar o teto; não aceita trocar o texto da chave", () => {
    expect(alterarChaveSchema.safeParse({ ativa: false }).success).toBe(true);
    expect(
      alterarChaveSchema.safeParse({ label: "Novo nome", tetoMensalCents: null }).success,
    ).toBe(true);
    expect(alterarChaveSchema.safeParse({ apiKey: chave }).success).toBe(false);
    expect(alterarChaveSchema.safeParse({}).success).toBe(false);
  });
});

describe("atribuir chave a cliente", () => {
  it("pede uma empresa (uuid) e uma chave (uuid) ou nulo para tirar", () => {
    const u = "11111111-1111-4111-8111-111111111111";
    expect(atribuicaoSchema.safeParse({ organizationId: u, chaveId: u }).success).toBe(true);
    expect(atribuicaoSchema.safeParse({ organizationId: u, chaveId: null }).success).toBe(true);
    expect(atribuicaoSchema.safeParse({ organizationId: "x", chaveId: u }).success).toBe(false);
  });
});

describe("situação do cliente", () => {
  const chaves = [
    { id: "a", ativa: true },
    { id: "b", ativa: false },
  ];
  it("sem chave, com chave desligada ou ok", () => {
    expect(situacaoDoCliente({ chaveId: null }, chaves)).toBe("sem_chave");
    expect(situacaoDoCliente({ chaveId: "b" }, chaves)).toBe("chave_inativa");
    expect(situacaoDoCliente({ chaveId: "a" }, chaves)).toBe("ok");
  });
  it("chave que sumiu conta como inativa (nunca como ok)", () => {
    expect(situacaoDoCliente({ chaveId: "zzz" }, chaves)).toBe("chave_inativa");
  });
  it("o resumo conta cada situação", () => {
    const clientes = [
      { organizationId: "1", nome: "A", chaveId: "a", custoMesCents: 0 },
      { organizationId: "2", nome: "B", chaveId: "b", custoMesCents: 0 },
      { organizationId: "3", nome: "C", chaveId: null, custoMesCents: 0 },
      { organizationId: "4", nome: "D", chaveId: "a", custoMesCents: 0 },
    ];
    expect(resumoDosClientes(clientes, chaves)).toEqual({ ok: 2, sem_chave: 1, chave_inativa: 1 });
  });
});

describe("rótulos", () => {
  it("nome do provedor para a tela", () => {
    expect(rotuloDoProvedor("anthropic")).toBe("Anthropic (Claude)");
    expect(rotuloDoProvedor("outro")).toBe("outro");
  });
});

describe("pesquisa na web e modelo", () => {
  it("só a OpenRouter fica sem busca própria", () => {
    expect(provedorTemPesquisa("anthropic")).toBe(true);
    expect(provedorTemPesquisa("google")).toBe(true);
    expect(provedorTemPesquisa("openrouter")).toBe(false);
  });
  it("a chave aceita um modelo opcional, e o modelo pode ser trocado depois", () => {
    expect(
      novaChaveSchema.safeParse({
        provider: "openai",
        label: "x",
        apiKey: chave,
        modelo: "gpt-4.1",
      }).success,
    ).toBe(true);
    expect(alterarChaveSchema.safeParse({ modelo: null }).success).toBe(true);
    expect(alterarChaveSchema.safeParse({ modelo: "" }).success).toBe(false);
  });
});
