import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const resposta = vi.hoisted(() => ({ data: [] as unknown[] | null, error: null as unknown }));
vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => Promise.resolve({ data: resposta.data, error: resposta.error }) }),
  }),
}));

import { esquecerCatalogoGuardado, garantirCatalogo } from "./catalogo-guardado";
import { ACOES, ACOES_BASE, acaoPorId, itemDaTrilhaExiste, restaurarCatalogoBase } from "./trilha";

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
  ...extra,
});

describe("catálogo do Guia no servidor", () => {
  beforeEach(() => {
    esquecerCatalogoGuardado();
    resposta.data = [];
    resposta.error = null;
  });
  afterEach(() => {
    esquecerCatalogoGuardado();
    restaurarCatalogoBase();
  });

  it("sem edições, fica o catálogo em código", async () => {
    expect(await garantirCatalogo()).toBe(0);
    expect(ACOES).toHaveLength(ACOES_BASE.length);
  });

  it("com edições, põe em vigor: título novo, tarefa excluída e tarefa nova (e a marca dela vale)", async () => {
    resposta.data = [
      linha({ id: "F1.ON.03", titulo: "Mapear o funil (editado)", href: "/app/guia" }),
      linha({ id: "F1.ON.04", oculta: true }),
      linha({
        id: "F1.MK.50",
        custom: true,
        fase: 1,
        area: "marketing",
        titulo: "Gravar vídeo",
        tipo: "arte",
        quem: "cliente",
        prazo: { dias: [4, 6] },
        configuracoes: [{ id: "F1.MK.50.c1", texto: "Roteiro" }],
      }),
    ];
    expect(await garantirCatalogo()).toBe(3);
    expect(acaoPorId("F1.ON.03")?.titulo).toBe("Mapear o funil (editado)");
    expect(acaoPorId("F1.ON.04")).toBeUndefined();
    expect(acaoPorId("F1.MK.50")?.propria).toBe(true);
    expect(itemDaTrilhaExiste("F1.MK.50")).toBe(true);
    expect(itemDaTrilhaExiste("F1.MK.50.c1")).toBe(true);
    expect(itemDaTrilhaExiste("F1.ON.04")).toBe(false);
  });

  it("falha de leitura (ex.: falta a migration 0716) volta ao catálogo em código, sem derrubar", async () => {
    resposta.data = null;
    resposta.error = { code: "42P01" };
    expect(await garantirCatalogo()).toBe(0);
    expect(ACOES).toHaveLength(ACOES_BASE.length);
  });

  it("voltar a não ter edições desfaz o que estava em vigor", async () => {
    resposta.data = [linha({ id: "F1.ON.04", oculta: true })];
    await garantirCatalogo();
    expect(acaoPorId("F1.ON.04")).toBeUndefined();
    resposta.data = [];
    esquecerCatalogoGuardado();
    await garantirCatalogo();
    expect(acaoPorId("F1.ON.04")).toBeDefined();
  });
});
