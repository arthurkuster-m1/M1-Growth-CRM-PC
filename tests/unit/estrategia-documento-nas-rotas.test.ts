// @vitest-environment node
/**
 * As páginas da Estratégia são documentos do editor de anotações: publicar nunca leva a anotação
 * interna, e a tabela de produtos muda a oferta onde ela estiver (até dentro de uma coluna).
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { nosDosBlocos } from "@/lib/anotacoes/converter-blocos";
import type { Documento } from "@/lib/anotacoes/documento";
import { blocoEmBranco } from "@/lib/marketing/blocos";
import { ofertaDoDocumento } from "@/lib/marketing/blocos-no-documento";

const ORG = "11111111-1111-4111-8111-111111111111";
const CHAVE = "produtos-e-ofertas--oferta-abcd1234";
const cena = vi.hoisted(() => ({
  rascunho: null as unknown,
  publicado: null as unknown,
  gravados: [] as { tabela: string; valor: Record<string, unknown> }[],
}));

vi.mock("@/lib/impersonate/support", () => ({ requireSupportWrite: async () => null }));
vi.mock("@/lib/audit", () => ({ audit: async () => undefined }));
vi.mock("@/lib/marketing/sincronizar-ofertas", () => ({
  sincronizarOfertas: async () => undefined,
}));
vi.mock("@/lib/auth/require-role", () => ({
  requireRole: async () => ({
    ok: true,
    org: { orgId: ORG, role: "manager", name: "Empresa" },
    user: { id: "u", idioma: "pt" },
  }),
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    from: (tabela: string) => {
      const linhas =
        tabela === "marketing_pages"
          ? [{ id: "p", module_key: CHAVE, title: "A", published_blocks: cena.publicado }]
          : [{ page_id: "p", blocks: cena.rascunho }];
      const q: Record<string, unknown> = {};
      for (const m of ["select", "eq", "in", "order", "limit", "like"]) q[m] = () => q;
      q.update = (valor: Record<string, unknown>) => {
        cena.gravados.push({ tabela, valor });
        return q;
      };
      q.insert = (valor: Record<string, unknown>[]) => {
        cena.gravados.push(...valor.map((v) => ({ tabela, valor: v })));
        return q;
      };
      q.maybeSingle = async () => ({ data: linhas[0], error: null });
      q.then = (ok: (r: unknown) => unknown) => ok({ data: linhas, error: null });
      return q;
    },
  }),
}));

import { PATCH } from "@/app/api/v1/marketing/ofertas/campos/route";
import { POST as copiar } from "@/app/api/v1/marketing/ofertas/copiar/route";
import { POST as publicar } from "@/app/api/v1/marketing/pages/[key]/publish/route";
import { GET as todas } from "@/app/api/v1/marketing/pages/todas/route";

const OFERTA = blocoEmBranco("oferta", "o");
const NA_COLUNA = nosDosBlocos([
  { id: "t", tipo: "texto", texto: "Ao lado", linha: "l" },
  { ...OFERTA, linha: "l" },
]);
const ANOTACAO = {
  type: "callout",
  attrs: { interna: true },
  content: [{ type: "paragraph", content: [{ type: "text", text: "SEGREDO" }] }],
};

beforeEach(() => {
  cena.gravados = [];
  cena.rascunho = null;
  cena.publicado = null;
});

describe("publicar", () => {
  it("leva o documento sem a anotação interna", async () => {
    cena.rascunho = [...NA_COLUNA, ANOTACAO];
    const r = await publicar(new Request("http://x/") as never, {
      params: Promise.resolve({ key: CHAVE }),
    });
    expect(r.status).toBe(200);
    expect(cena.gravados[0]!.valor.published_blocks).toEqual(NA_COLUNA);
  });
  it("copiar um produto já publicando também não leva; no rascunho da cópia ela fica", async () => {
    cena.rascunho = [...NA_COLUNA, ANOTACAO];
    const r = await copiar(
      new Request("http://x/", {
        method: "POST",
        body: JSON.stringify({ keys: [CHAVE], publicar: true }),
      }) as never,
    );
    expect(r.status).toBeLessThan(300);
    const de = (tabela: string) => cena.gravados.find((g) => g.tabela === tabela)!.valor;
    expect(de("marketing_pages").published_blocks).toEqual(NA_COLUNA);
    expect(JSON.stringify(de("marketing_page_drafts").blocks)).toContain("SEGREDO");
  });
  it("a página continua 'publicada' quando a única diferença é a anotação ou a linha vazia do fim", async () => {
    cena.publicado = NA_COLUNA;
    cena.rascunho = [...NA_COLUNA, ANOTACAO, { type: "paragraph" }];
    const estado = async () => (await (await todas()).json()).data.paginas[0].estado;
    expect(await estado()).toBe("publicada");
    cena.rascunho = [...NA_COLUNA, { type: "horizontalRule" }];
    expect(await estado()).toBe("alteracoes");
    cena.publicado = null;
    cena.rascunho = [{ type: "paragraph" }];
    expect(await estado()).toBe("vazia");
  });
});

it("a tabela de produtos muda a oferta no rascunho e no publicado, na página nova e na antiga", async () => {
  cena.rascunho = NA_COLUNA;
  cena.publicado = [OFERTA];
  const r = await PATCH(
    new Request("http://x/", {
      method: "PATCH",
      body: JSON.stringify({ keys: [CHAVE], mudancas: { carroChefe: true, preco: 1500 } }),
    }) as never,
  );
  expect(r.status).toBe(200);
  const [rascunho, publicado] = cena.gravados.map(
    (g) => (g.valor.blocks ?? g.valor.published_blocks) as Documento,
  );
  for (const d of [rascunho!, publicado!]) {
    expect(ofertaDoDocumento(d)?.carroChefe).toBe(true);
    expect(ofertaDoDocumento(d)?.preco.valor).toMatch(/1\.500/);
  }
  expect(rascunho![0]!.type).toBe("colunas");
  expect(JSON.stringify(rascunho)).toContain("Ao lado");
});
