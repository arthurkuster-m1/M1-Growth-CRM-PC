import { beforeEach, describe, expect, it, vi } from "vitest";

const ORG = "11111111-1111-4111-8111-111111111111";
const cena = vi.hoisted(() => ({
  agencia: false,
  lidas: [] as string[],
  gravados: [] as Array<{ tabela: string; valores: unknown }>,
  dados: {} as Record<string, unknown>,
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/audit", () => ({ audit: async () => undefined }));
vi.mock("@/lib/agencia/cliente-da-requisicao", () => ({
  clienteDaRequisicao: async () => null,
  ehRecusa: () => false,
}));
vi.mock("@/lib/auth/require-role", () => ({
  requireRole: async (papel: string) =>
    papel === "manager" && !cena.agencia
      ? { ok: false, response: new Response(null, { status: 403 }) }
      : {
          ok: true,
          user: { id: "u", full_name: "Ana", idioma: "pt-BR", is_platform_admin: false },
          org: { orgId: ORG, role: cena.agencia ? "manager" : "viewer" },
        },
}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (tabela: string) => {
      cena.lidas.push(tabela);
      let valores: unknown = null;
      const resposta = (um: boolean) => {
        if (valores) {
          const lista = (Array.isArray(valores) ? valores : [valores]) as object[];
          return { data: lista.map((v, i) => ({ id: `novo-${i}`, ...v })), error: null };
        }
        const d = cena.dados[tabela] ?? (um ? null : []);
        return { data: um && Array.isArray(d) ? (d.at(-1) ?? null) : d, error: null };
      };
      const gravar = (v: unknown) => {
        valores = v;
        cena.gravados.push({ tabela, valores: v });
        return q;
      };
      const q: Record<string, unknown> = {
        maybeSingle: async () => resposta(true),
        then: (ok: (r: unknown) => unknown) => Promise.resolve(resposta(false)).then(ok),
        insert: gravar,
        upsert: gravar,
      };
      for (const m of ["select", "eq", "not", "order", "limit"]) q[m] = () => q;
      return q;
    },
  }),
}));

import { POST as importar } from "@/app/api/v1/marketing/conteudo/playbook/importar/route";
import { GET } from "@/app/api/v1/marketing/conteudo/playbook/route";

const LINHA = { id: "l1", nome: "Provas", position: "1" };
const ler = async () => (await (await GET()).json()).data;
const trazer = (corpo: unknown) =>
  importar(
    new Request("http://x/", { method: "POST", body: JSON.stringify(corpo) }) as Parameters<
      typeof importar
    >[0],
  );
const VAZIO = { linhas: [], ganchos: [], formatos: {}, grade: [], metas: {} };

beforeEach(() => {
  cena.agencia = false;
  cena.lidas = [];
  cena.gravados = [];
  cena.dados = {
    conteudo_linhas: [LINHA],
    conteudo_ganchos: [{ id: "g1", texto: "Segredo", position: "1" }],
    conteudo_playbook: { visivel: false, formatos: {}, grade: [], metas: {} },
  };
});

describe("o que o cliente recebe do Playbook", () => {
  it("nada, enquanto a agência não liga", async () => {
    const d = await ler();
    expect(d).toMatchObject({ linhas: [], ganchos: [], pode_editar: false });
    expect(cena.lidas).toEqual(["conteudo_playbook"]);
  });
  it("ligado, vê as linhas; os ganchos nem são lidos", async () => {
    cena.dados.conteudo_playbook = { visivel: true };
    const d = await ler();
    expect(d.linhas).toEqual([{ ...LINHA, position: 1 }]);
    expect(d.ganchos).toEqual([]);
    expect(cena.lidas).not.toContain("conteudo_ganchos");
  });
  it("a agência recebe tudo", async () => {
    cena.agencia = true;
    expect(await ler()).toMatchObject({ pode_editar: true, ganchos: [{ texto: "Segredo" }] });
  });
});

describe("importar", () => {
  it("o cliente não importa", async () => {
    expect((await trazer(VAZIO)).status).toBe(403);
    expect(cena.gravados).toEqual([]);
  });

  it("só acrescenta: não repete gancho nem linha, e não troca o que já está preenchido", async () => {
    cena.agencia = true;
    const meta = { alcance: { h24: 10, d7: null } };
    cena.dados.conteudo_playbook = { visivel: true, formatos: {}, grade: [], metas: meta };
    const r = await trazer({
      ...VAZIO,
      ganchos: [
        { texto: "SEGREDO", linha: "" },
        { texto: "Novo", linha: "provas" },
        { texto: "Outro", linha: "Bastidores" },
      ],
      metas: { alcance: { h24: 999, d7: 999 }, salvamentos: { h24: 5, d7: 6 } },
    });
    expect(r.status).toBe(200);
    const [linhas, ganchos, playbook] = cena.gravados.map((g) => g.valores) as [
      Record<string, unknown>[],
      Record<string, unknown>[],
      Record<string, unknown>,
    ];
    expect(linhas).toEqual([expect.objectContaining({ nome: "Bastidores", organization_id: ORG })]);
    expect(ganchos).toEqual([
      expect.objectContaining({ texto: "Novo", linha_id: "l1", organization_id: ORG, position: 2 }),
      expect.objectContaining({ texto: "Outro", linha_id: "novo-0", position: 3 }),
    ]);
    expect(playbook).toMatchObject({
      organization_id: ORG,
      metas: { ...meta, salvamentos: { h24: 5, d7: 6 } },
    });
    expect(playbook).not.toHaveProperty("visivel");
  });

  it("a grade colada vira o plano do calendário, só em quem ainda não tem um", async () => {
    cena.agencia = true;
    const item = { linha: "Provas", formato: "video_curto", canais: ["instagram"] };
    const corpo = { ...VAZIO, grade: [1, 7].map((dia) => ({ ...item, dia })) };
    const planos = () => cena.gravados.filter((g) => g.tabela === "conteudo_planos");
    expect((await trazer(corpo)).status).toBe(200);
    expect(planos()).toHaveLength(1);
    expect(planos()[0]!.valores).toMatchObject({
      organization_id: ORG,
      itens: [
        { dia: 1, linha_id: "l1", formato: "video_curto" },
        { dia: 0, linha_id: "l1" },
      ],
    });
    cena.dados.conteudo_planos = [{ id: "ja" }];
    await trazer(corpo);
    expect(planos()).toHaveLength(1);
  });
});
