// @vitest-environment node
/**
 * O cliente não lê a peça crua no banco (0728): o servidor lê por ele, só o que já foi enviado, na
 * empresa conferida, e entrega sem as anotações. E os modelos de roteiro são só da agência.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const ORG = "11111111-1111-4111-8111-111111111111";
const OUTRA = "22222222-2222-4222-8222-222222222222";
const ID = "44444444-4444-4444-8444-444444444444";

type Leitura = { banco: string; tabela: string; filtros: Record<string, unknown> };
const cena = vi.hoisted(() => ({
  papel: "agent",
  suporte: null as unknown,
  lidas: [] as Leitura[],
  modelos: {} as Record<string, unknown[]>,
}));

const PECA = {
  id: ID,
  titulo: "Reel",
  status: "em_revisao",
  position: "1",
  instrucoes: "recado para a IA",
  origem: "agencia",
  blocos: [
    { type: "paragraph", content: [{ type: "text", text: "Fala" }] },
    {
      type: "callout",
      attrs: { icone: "📝", interna: true },
      content: [{ type: "paragraph", content: [{ type: "text", text: "SEGREDO" }] }],
    },
  ],
};

function banco(nome: string) {
  return {
    from: (tabela: string) => {
      const leitura: Leitura = { banco: nome, tabela, filtros: {} };
      cena.lidas.push(leitura);
      const linhas = () => {
        if (tabela === "conteudo_pecas") {
          return leitura.filtros.status === "ajuste_pedido" ? [] : [PECA];
        }
        if (tabela === "conteudo_modelos_de_roteiro") return cena.modelos[nome] ?? [];
        return [];
      };
      const q: Record<string, unknown> = {};
      const filtrar = (c: string, v: unknown) => {
        leitura.filtros[c] = v;
        return q;
      };
      for (const m of ["select", "order", "limit", "range"]) q[m] = () => q;
      q.eq = filtrar;
      q.in = filtrar;
      q.maybeSingle = async () => ({ data: linhas()[0] ?? null, error: null });
      q.then = (ok: (r: unknown) => unknown) => ok({ data: linhas(), error: null });
      return q;
    },
  };
}

vi.mock("@/lib/auth/require-role", () => ({
  requireRole: async (minimo: string) => {
    if (minimo === "manager" && cena.papel !== "manager")
      return { ok: false, response: new Response(null, { status: 403 }) };
    return {
      ok: true,
      org: { orgId: ORG, role: cena.papel },
      user: { id: "u", idioma: "pt", support: cena.suporte },
    };
  },
}));
vi.mock("@/lib/agencia/cliente-da-requisicao", () => ({
  clienteDaRequisicao: async () => null,
  ehRecusa: () => false,
}));
vi.mock("@/lib/agencia/acesso", () => ({
  clientesDaAgencia: async () => [
    { id: ORG, name: "Aberta" },
    { id: OUTRA, name: "Padaria" },
  ],
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: async () => banco("da-pessoa") }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => banco("do-servidor") }));

import { GET as abrir } from "@/app/api/v1/marketing/conteudo/pecas/[id]/route";
import { GET as listar } from "@/app/api/v1/marketing/conteudo/pecas/route";
import { GET as modelos } from "@/app/api/v1/marketing/conteudo/modelos-de-roteiro/route";

const abrirPeca = async () =>
  (await abrir(new Request("http://x/") as never, { params: Promise.resolve({ id: ID }) })).text();
const das = (tabela: string) => cena.lidas.filter((l) => l.tabela === tabela);

beforeEach(() => {
  cena.papel = "agent";
  cena.suporte = null;
  cena.lidas = [];
  cena.modelos = {};
});

describe("a leitura do cliente", () => {
  it("abre a peça sem a anotação nem os campos internos, pelo servidor e com os filtros", async () => {
    const texto = await abrirPeca();
    expect(texto).toContain("Fala");
    expect(texto).not.toMatch(/SEGREDO|recado para a IA/);
    expect(das("conteudo_pecas")).toEqual([
      expect.objectContaining({
        banco: "do-servidor",
        filtros: expect.objectContaining({
          organization_id: ORG,
          id: ID,
          status: expect.not.arrayContaining(["ideia", "rascunho", "ajuste_pedido"]),
        }),
      }),
    ]);
  });
  it("a lista também: sempre a empresa conferida e nunca ideia ou rascunho", async () => {
    expect((await listar()).status).toBe(200);
    for (const l of [...das("conteudo_pecas"), ...das("conteudo_config")]) {
      expect(l.banco).toBe("do-servidor");
      expect(l.filtros.organization_id).toBe(ORG);
    }
    expect(das("conteudo_pecas")[0]!.filtros.status).not.toContain("rascunho");
  });
  it("a agência continua lendo com a própria sessão, e vê a anotação", async () => {
    cena.papel = "manager";
    expect(await abrirPeca()).toContain("SEGREDO");
    expect(das("conteudo_pecas").every((l) => l.banco === "da-pessoa")).toBe(true);
  });
});

describe("os modelos de roteiro", () => {
  const MODELOS = {
    "da-pessoa": [{ id: "a", nome: "Daqui", blocos: [] }],
    "do-servidor": [{ id: "b", nome: "De lá", blocos: [], organization_id: OUTRA }],
  };
  it("o cliente não recebe", async () => {
    expect((await modelos()).status).toBe(403);
    expect(cena.lidas).toEqual([]);
  });
  it("a agência recebe os da empresa aberta e os das outras que atende, com o nome delas", async () => {
    cena.papel = "manager";
    cena.modelos = MODELOS;
    const { data } = await (await modelos()).json();
    expect(data.modelos).toMatchObject([
      { nome: "Daqui", empresa: null },
      { nome: "De lá", empresa: "Padaria" },
    ]);
    expect(cena.lidas[1]!.filtros.organization_id).toEqual([OUTRA]);
  });
  it("em suporte, só os da empresa aberta", async () => {
    cena.papel = "manager";
    cena.suporte = { id: "s" };
    cena.modelos = MODELOS;
    const { data } = await (await modelos()).json();
    expect(data.modelos).toHaveLength(1);
    expect(cena.lidas).toHaveLength(1);
  });
});
