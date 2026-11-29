import { describe, expect, it, vi } from "vitest";

vi.mock("./passos-feitos", () => ({ lerPassosFeitos: vi.fn() }));
vi.mock("./trilha-guardado", () => ({ lerTrilhaGuardada: vi.fn(), lerMotoresLigados: vi.fn() }));

import { aprovarRascunho } from "./cronograma-rascunho-guardado";

/** Um supabase de mentira: guarda o que foi inserido e devolve o que se combinou por tabela. */
function banco(tabelas: Record<string, unknown[]>, inseridos: Record<string, unknown[]>) {
  return {
    from(nome: string) {
      const q: Record<string, unknown> = {};
      const retorno = () => Promise.resolve({ data: tabelas[nome] ?? [], error: null });
      for (const m of ["select", "eq", "order", "limit"]) q[m] = () => q;
      q.maybeSingle = () =>
        Promise.resolve({ data: (tabelas[nome] ?? [])[0] ?? null, error: null });
      q.insert = (linhas: unknown[]) => {
        inseridos[nome] = [...(inseridos[nome] ?? []), ...linhas];
        return Promise.resolve({ error: null });
      };
      q.upsert = (linha: unknown) => {
        inseridos[nome] = [...(inseridos[nome] ?? []), linha];
        return Promise.resolve({ error: null });
      };
      q.delete = () => ({
        eq: () => ({ eq: retorno, then: (f: (v: unknown) => unknown) => retorno().then(f) }),
      });
      q.then = (f: (v: unknown) => unknown) => retorno().then(f);
      return q;
    },
  };
}

const linha = (acao_id: string, semana_fim = 1) => ({
  acao_id,
  acao: `Ação ${acao_id}`,
  semana_inicio: 1,
  semana_fim,
  fase: "Estruturação",
  notas: `Quem: agência. Guia ${acao_id}`,
  ordem: 0,
});

describe("aprovar o rascunho do cronograma", () => {
  it("leva as barras ao cronograma real e amplia a janela", async () => {
    const inseridos: Record<string, unknown[]> = {};
    const sb = banco(
      {
        guia_cronograma_rascunho: [linha("F1.ON.03", 3), linha("F1.ON.04", 12)],
        marketing_cronograma_itens: [],
        marketing_cronograma_config: [{ total_semanas: 8 }],
      },
      inseridos,
    );
    const r = await aprovarRascunho(sb as never, { orgId: "o", userId: "u" });
    expect(r).toEqual({ ok: true, criados: 2 });
    const itens = inseridos.marketing_cronograma_itens as Array<{
      status: string;
      organization_id: string;
    }>;
    expect(itens).toHaveLength(2);
    expect(itens.every((i) => i.status === "planejado" && i.organization_id === "o")).toBe(true);
    expect(inseridos.marketing_cronograma_config).toMatchObject([{ total_semanas: 12 }]);
  });

  it("não repete a barra que já veio do Guia", async () => {
    const inseridos: Record<string, unknown[]> = {};
    const sb = banco(
      {
        guia_cronograma_rascunho: [linha("F1.ON.03"), linha("F1.ON.04")],
        marketing_cronograma_itens: [{ notas: "Quem: agência. Guia F1.ON.03" }],
        marketing_cronograma_config: [{ total_semanas: 8 }],
      },
      inseridos,
    );
    const r = await aprovarRascunho(sb as never, { orgId: "o", userId: "u" });
    expect(r).toEqual({ ok: true, criados: 1 });
    expect(inseridos.marketing_cronograma_config).toBeUndefined();
  });

  it("sem rascunho não cria nada", async () => {
    const sb = banco({ guia_cronograma_rascunho: [] }, {});
    expect(await aprovarRascunho(sb as never, { orgId: "o", userId: "u" })).toEqual({
      ok: false,
      motivo: "vazio",
    });
  });
});
