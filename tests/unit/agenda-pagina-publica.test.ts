import { describe, expect, it, vi } from "vitest";

import {
  comPaginaPublica,
  marcacaoPublicaSchema,
  paginaPublicaLigada,
  telefoneDoCliente,
} from "@/lib/agenda/pagina-publica";
import { empresaDaPagina } from "@/lib/agenda/pagina-publica-servidor";
import { isPublicPath } from "@/lib/auth/public-paths";

vi.mock("server-only", () => ({}));

const PEDIDO = {
  servico: "11111111-1111-4111-8111-111111111111",
  profissional: "qualquer",
  inicio: "2027-01-04T12:00:00.000Z",
  nome: "Cliente Teste",
  telefone: "(11) 95550-0001",
};

describe("chave da página", () => {
  it("nasce desligada, e só `true` de verdade liga", () => {
    for (const s of [null, {}, [], "x", { pagina_de_agendamento: { ativa: "true" } }])
      expect(paginaPublicaLigada(s)).toBe(false);
    expect(paginaPublicaLigada(comPaginaPublica({}, true))).toBe(true);
  });
  it("ligar e desligar não mexe nas outras configurações", () => {
    const antes = { marca: { accent: "#123456" }, crm_modelo: { tipo: "x" } };
    const depois = comPaginaPublica(comPaginaPublica(antes, true), false);
    expect(depois).toEqual({ ...antes, pagina_de_agendamento: { ativa: false } });
  });
});

describe("WhatsApp do cliente", () => {
  it.each([
    ["(11) 95550-0001", "+5511955500001"],
    ["+55 11 95550-0001", "+5511955500001"],
    ["011 95550-0001", "+5511955500001"],
    ["(55) 95550-0001", "+5555955500001"],
    ["(11) 3333-4444", "+551133334444"],
  ])("%s vira %s", (digitado, esperado) => expect(telefoneDoCliente(digitado)).toBe(esperado));
  it.each(["", "123", "95550-0001", "(11) 15550-00011", "+1 202 555 0100 00"])(
    "%s é recusado",
    (digitado) => expect(telefoneDoCliente(digitado)).toBeNull(),
  );
});

describe("o que o cliente pode mandar", () => {
  it("limpa nome e recado, e joga fora campo que não conhece", () => {
    const lido = marcacaoPublicaSchema.parse({
      ...PEDIDO,
      nome: "  Ana \n Teste ",
      recado: " oi\u0000 ",
      organization_id: "outra",
      owner_user_id: "outro",
    });
    expect(lido).toEqual({
      ...PEDIDO,
      nome: "Ana Teste",
      telefone: "+5511955500001",
      recado: "oi",
    });
  });
  it.each(["a", "1234", "http://x.y", "www.x.y", "<b>oi</b>", "x".repeat(81)])(
    "nome %s é recusado",
    (nome) => expect(marcacaoPublicaSchema.safeParse({ ...PEDIDO, nome }).success).toBe(false),
  );
});

describe("o que abre sem login", () => {
  it("só a página e as duas rotas dela", () => {
    for (const p of [
      "/agendar/barbearia-teste",
      "/api/v1/agendar/barbearia-teste/horarios",
      "/api/v1/agendar/barbearia-teste/marcar",
    ])
      expect(isPublicPath(p)).toBe(true);
    for (const p of [
      "/agendar",
      "/agendar/a/b",
      "/api/v1/agendar/a",
      "/api/v1/agendar/a/clientes",
      "/api/v1/agenda/pagina-publica",
      "/api/v1/agenda/horarios-livres",
      "/api/v1/agenda/profissionais",
    ])
      expect(isPublicPath(p)).toBe(false);
  });
});

describe("a empresa do endereço", () => {
  const banco = (linha: Record<string, unknown> | null) => {
    const consulta = {
      select: () => consulta,
      eq: () => consulta,
      maybeSingle: async () => ({ data: linha, error: null }),
    };
    return { from: vi.fn(() => consulta) } as never;
  };
  const boa = {
    id: "o1",
    slug: "barbearia-teste",
    display_name: "Barbearia Teste",
    status: "active",
    timezone: "America/Sao_Paulo",
    plano: "essencial",
    settings: comPaginaPublica({}, true),
    privacy_policy_url: "javascript:alert(1)",
  };
  it("abre no Essencial, ativa e ligada; link de privacidade estranho some", async () => {
    expect(await empresaDaPagina(banco(boa), "barbearia-teste")).toMatchObject({
      id: "o1",
      politicaDePrivacidade: null,
    });
  });
  it.each([
    ["inexistente", null],
    ["desligada", { ...boa, settings: {} }],
    ["no Completo", { ...boa, plano: "completo" }],
    ["suspensa", { ...boa, status: "suspended" }],
  ])("%s não existe para quem está de fora", async (_caso, linha) => {
    expect(await empresaDaPagina(banco(linha), "barbearia-teste")).toBeNull();
  });
  it("endereço fora do formato nem chega ao banco", async () => {
    const db = banco(boa) as unknown as { from: ReturnType<typeof vi.fn> };
    expect(await empresaDaPagina(db as never, "a' or 1=1")).toBeNull();
    expect(db.from).not.toHaveBeenCalled();
  });
});
