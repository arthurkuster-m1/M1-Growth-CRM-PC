import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const banco = vi.hoisted(() => ({
  padrao: [] as unknown[] | null,
  empresas: {} as Record<string, unknown[]>,
  erro: null as unknown,
}));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (tabela: string) => ({
      select: () => {
        if (tabela === "plataforma_guia_acoes") {
          return Promise.resolve({ data: banco.padrao, error: banco.erro });
        }
        return {
          eq: (_c: string, orgId: string) =>
            Promise.resolve({ data: banco.empresas[orgId] ?? [], error: banco.erro }),
        };
      },
    }),
  }),
}));

import {
  catalogoDaEmpresa,
  comCatalogoDaEmpresa,
  esquecerCatalogoGuardado,
} from "./catalogo-guardado";
import { ACOES, ACOES_BASE, acaoPorId, itemDaTrilhaExiste } from "./trilha";

const linha = (extra: Record<string, unknown>) => ({
  custom: false,
  oculta: false,
  fase: null,
  area: null,
  titulo: null,
  tipo: null,
  quem: null,
  prazo: null,
  onde: null,
  href: null,
  dica: null,
  passo: null,
  motor: null,
  rapida: null,
  configuracoes: null,
  ordem: 1,
  posicao: null,
  ...extra,
});

describe("catálogo do Guia no servidor (padrão da agência + ajustes por empresa)", () => {
  beforeEach(() => {
    esquecerCatalogoGuardado();
    banco.padrao = [];
    banco.empresas = {};
    banco.erro = null;
  });
  afterEach(() => esquecerCatalogoGuardado());

  it("sem edições, é o catálogo em código", async () => {
    const r = await catalogoDaEmpresa("org-a");
    expect(r.edicoes).toBe(0);
    expect(r.catalogo).toHaveLength(ACOES_BASE.length);
  });

  it("o padrão da agência vale para todas as empresas", async () => {
    banco.padrao = [linha({ id: "F1.ON.03", titulo: "Título do padrão" })];
    for (const org of ["org-a", "org-b"]) {
      const { catalogo } = await catalogoDaEmpresa(org);
      expect(catalogo.find((x) => x.id === "F1.ON.03")?.titulo).toBe("Título do padrão");
    }
  });

  it("o ajuste de UMA empresa vale só nela; as outras seguem o padrão", async () => {
    banco.padrao = [linha({ id: "F1.ON.03", titulo: "Título do padrão" })];
    banco.empresas["org-a"] = [
      linha({ id: "F1.ON.03", titulo: "Só da empresa A" }),
      linha({ id: "F1.ON.04", oculta: true }),
    ];
    const a = (await catalogoDaEmpresa("org-a")).catalogo;
    const b = (await catalogoDaEmpresa("org-b")).catalogo;
    expect(a.find((x) => x.id === "F1.ON.03")?.titulo).toBe("Só da empresa A");
    expect(a.some((x) => x.id === "F1.ON.04")).toBe(false);
    expect(b.find((x) => x.id === "F1.ON.03")?.titulo).toBe("Título do padrão");
    expect(b.some((x) => x.id === "F1.ON.04")).toBe(true);
  });

  it("melhoria no padrão chega na empresa que não mexeu naquele campo", async () => {
    banco.padrao = [linha({ id: "F1.ON.03", dica: "Dica nova do padrão" })];
    banco.empresas["org-a"] = [linha({ id: "F1.ON.03", titulo: "Título da A" })];
    const x = (await catalogoDaEmpresa("org-a")).catalogo.find((y) => y.id === "F1.ON.03")!;
    expect(x.titulo).toBe("Título da A");
    expect(x.dica).toBe("Dica nova do padrão");
  });

  it("a empresa pode esconder uma tarefa nova do padrão e criar a sua", async () => {
    banco.padrao = [
      linha({
        id: "F1.MK.50",
        custom: true,
        fase: 1,
        area: "marketing",
        titulo: "Do padrão",
        tipo: "ciencia",
        quem: "ambos",
        prazo: { sobDemanda: true },
      }),
    ];
    banco.empresas["org-a"] = [
      linha({ id: "F1.MK.50", oculta: true }),
      linha({
        id: "F1.MK.51",
        custom: true,
        fase: 1,
        area: "marketing",
        titulo: "Só da A",
        tipo: "arte",
        quem: "cliente",
        prazo: { dias: [2, 3] },
      }),
    ];
    const a = (await catalogoDaEmpresa("org-a")).catalogo;
    expect(a.some((x) => x.id === "F1.MK.50")).toBe(false);
    expect(a.some((x) => x.id === "F1.MK.51")).toBe(true);
    const b = (await catalogoDaEmpresa("org-b")).catalogo;
    expect(b.some((x) => x.id === "F1.MK.50")).toBe(true);
    expect(b.some((x) => x.id === "F1.MK.51")).toBe(false);
  });

  it("falha de leitura (falta migration) volta ao catálogo em código, sem derrubar", async () => {
    banco.padrao = null;
    banco.erro = { code: "42P01" };
    const r = await catalogoDaEmpresa("org-a");
    expect(r.edicoes).toBe(0);
    expect(r.catalogo).toHaveLength(ACOES_BASE.length);
  });

  it("ACOES responde pelo catálogo da requisição, isolado entre requisições simultâneas", async () => {
    banco.empresas["org-a"] = [linha({ id: "F1.ON.04", oculta: true })];
    const requisicao = (org: string) =>
      comCatalogoDaEmpresa(org, async () => {
        await new Promise((r) => setTimeout(r, Math.random() * 15));
        return {
          org,
          tem: acaoPorId("F1.ON.04") !== undefined,
          marca: itemDaTrilhaExiste("F1.ON.04"),
        };
      });
    const r = await Promise.all(["org-a", "org-b", "org-a", "org-c", "org-b"].map(requisicao));
    for (const x of r) {
      expect(x.tem, x.org).toBe(x.org !== "org-a");
      expect(x.marca, x.org).toBe(x.org !== "org-a");
    }
    // fora de qualquer requisição, vale o catálogo em código
    expect(ACOES).toHaveLength(ACOES_BASE.length);
  });

  it("comCatalogoDaEmpresa põe em vigor só dentro da função", async () => {
    banco.empresas["org-a"] = [linha({ id: "F1.ON.04", oculta: true })];
    const dentro = await comCatalogoDaEmpresa(
      "org-a",
      async () => acaoPorId("F1.ON.04") === undefined,
    );
    expect(dentro).toBe(true);
    expect(acaoPorId("F1.ON.04")).toBeDefined();
  });
});
