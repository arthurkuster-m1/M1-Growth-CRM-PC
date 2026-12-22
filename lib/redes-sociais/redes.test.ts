import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { instagram, lerMidia, motivoDaMeta } from "./instagram";
import { FalhaDaRede } from "./tipos";
import { lerCanal, lerVideo, segundosDaDuracao, youtube } from "./youtube";

const pedidos: { url: URL; cabecalhos: Record<string, string> }[] = [];
let responder: (u: URL) => { status?: number; corpo: unknown };
beforeEach(() => {
  pedidos.length = 0;
  vi.stubGlobal("fetch", async (url: string, init: { headers: Record<string, string> }) => {
    const u = new URL(url);
    pedidos.push({ url: u, cabecalhos: init.headers });
    const r = responder(u);
    return new Response(JSON.stringify(r.corpo), { status: r.status ?? 200 });
  });
});
afterEach(() => vi.unstubAllGlobals());

const erro = (code: number) => ({ status: 400, corpo: { error: { code, message: "x" } } });
const midia = (id: string, timestamp: string) => ({
  id,
  caption: "Oi",
  media_type: "VIDEO",
  media_product_type: "REELS",
  permalink: `https://www.instagram.com/reel/c${id}/`,
  timestamp,
});

describe("Instagram", () => {
  it("o token vai no cabeçalho, nunca no endereço", async () => {
    responder = () => ({
      corpo: {
        data: [
          { name: "Loja", instagram_business_account: { id: "17", username: "loja" } },
          { name: "Página sem Instagram" },
        ],
      },
    });
    expect(await instagram.contas("SEGREDO", "")).toEqual([{ id: "17", nome: "@loja" }]);
    expect(pedidos[0]!.url.href).not.toContain("SEGREDO");
    expect(pedidos[0]!.cabecalhos.Authorization).toBe("Bearer SEGREDO");
  });

  it("para na página inteira mais antiga, mas um post fixado velho não corta a lista", async () => {
    const paginas = [
      [midia("1", "2020-01-01T00:00:00+0000"), midia("2", "2026-12-20T00:00:00+0000")],
      [midia("3", "2026-12-10T00:00:00+0000")],
      [midia("4", "2026-01-01T00:00:00+0000")],
      [midia("5", "2025-01-01T00:00:00+0000")],
    ];
    responder = (u) => {
      const i = Number(u.searchParams.get("after") ?? 0);
      return { corpo: { data: paginas[i], paging: { next: "x", cursors: { after: `${i + 1}` } } } };
    };
    const posts = await instagram.listar("s", "17", new Date("2026-12-01"));
    expect(posts.map((p) => p.codigo)).toEqual(["c2", "c3"]);
    expect(pedidos).toHaveLength(3);
  });

  it("junta curtidas e estatísticas; métrica recusada cai para o conjunto básico", async () => {
    responder = (u) => {
      if (!u.pathname.endsWith("/insights"))
        return { corpo: { like_count: 5, comments_count: 2, id: "1" } };
      if (u.searchParams.get("metric")!.includes("views")) return erro(100);
      return {
        corpo: {
          data: [
            { name: "reach", values: [{ value: 90 }] },
            { name: "saved", values: [{ value: 3 }] },
          ],
        },
      };
    };
    const { lidos, falha } = await instagram.numeros("s", ["1"]);
    expect(falha).toBeNull();
    expect(lidos.get("1")).toEqual({
      visualizacoes: null,
      alcance: 90,
      curtidas: 5,
      comentarios: 2,
      compartilhamentos: null,
      salvamentos: 3,
    });
  });

  it("post apagado é pulado; token vencido para tudo e conta por quê", async () => {
    responder = (u) => (u.pathname.includes("/1") ? erro(100) : { corpo: { like_count: 1 } });
    const pulou = await instagram.numeros("s", ["1", "2"]);
    expect([pulou.falha, [...pulou.lidos.keys()]]).toEqual([null, ["2"]]);
    pedidos.length = 0;
    responder = () => erro(190);
    const parou = await instagram.numeros(
      "s",
      Array.from({ length: 30 }, (_, i) => `${i + 1}`),
    );
    expect(parou.falha).toBe("chave");
    expect(pedidos.length).toBe(5);
    await expect(instagram.contas("s", "")).rejects.toBeInstanceOf(FalhaDaRede);
  });

  it("sem permissão de estatística, ficam as curtidas e o aviso", async () => {
    responder = (u) => (u.pathname.endsWith("/insights") ? erro(10) : { corpo: { like_count: 7 } });
    const r = await instagram.numeros("s", ["1"]);
    expect([r.falha, r.lidos.get("1")?.curtidas]).toEqual(["permissao", 7]);
  });

  it("reconhece os motivos e recusa mídia sem endereço", () => {
    expect([190, 4, 10, 200, 100].map((code) => motivoDaMeta(400, { code }))).toEqual([
      "chave",
      "limite",
      "permissao",
      "permissao",
      "rede",
    ]);
    expect(lerMidia({ id: "1", timestamp: "2026-12-01T00:00:00+0000" })).toBeNull();
  });
});

describe("YouTube", () => {
  it("acha o canal pelo @, pelo link ou pelo ID", () => {
    const id = `UC${"a".repeat(22)}`;
    expect(lerCanal("https://www.youtube.com/@meu.canal/videos")).toEqual({
      forHandle: "@meu.canal",
    });
    expect(lerCanal("meucanal")).toEqual({ forHandle: "@meucanal" });
    expect(lerCanal(`https://youtube.com/channel/${id}`)).toEqual({ id });
    expect(lerCanal("um canal qualquer")).toBeNull();
  });

  it("lista os envios desde a data, separa o curto do longo e pula a estreia", async () => {
    const v = (id: string, d: string) => ({ contentDetails: { videoId: id, videoPublishedAt: d } });
    const ids = ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"];
    responder = (u) =>
      u.pathname.endsWith("playlistItems")
        ? {
            corpo: {
              items: [...ids.map((i) => v(i, "2026-12-10T00:00:00Z")), v("velho", "2020-01-01")],
            },
          }
        : {
            corpo: {
              items: ids.map((id, i) => ({
                id,
                snippet: {
                  title: `T${i}`,
                  publishedAt: "2026-12-10T00:00:00Z",
                  liveBroadcastContent: i === 2 ? "upcoming" : "none",
                },
                contentDetails: { duration: i === 0 ? "PT58S" : "PT1H2M" },
              })),
            },
          };
    const posts = await youtube.listar("CHAVE", `UC${"x".repeat(22)}`, new Date("2026-12-01"));
    expect(posts.map((p) => [p.codigo, p.formato])).toEqual([
      ["aaaaaaaaaaa", "video_curto"],
      ["bbbbbbbbbbb", "video_longo"],
    ]);
    expect(pedidos[0]!.url.searchParams.get("playlistId")).toBe(`UU${"x".repeat(22)}`);
    expect(pedidos[1]!.url.searchParams.get("id")).toBe(ids.join(","));
    expect(pedidos.every((p) => !p.url.href.includes("CHAVE"))).toBe(true);
    expect(pedidos[0]!.cabecalhos["X-Goog-Api-Key"]).toBe("CHAVE");
  });

  it("os números vêm como texto; curtida escondida fica sem número; 50 por chamada", async () => {
    responder = (u) => ({
      corpo: {
        items: u.searchParams
          .get("id")!
          .split(",")
          .map((id) => ({ id, statistics: { viewCount: "1200", commentCount: "0" } })),
      },
    });
    const ids = Array.from({ length: 60 }, (_, i) => `v${i}`);
    const { lidos } = await youtube.numeros("s", ids);
    expect(pedidos).toHaveLength(2);
    expect(lidos.size).toBe(60);
    expect(lidos.get("v0")).toMatchObject({ visualizacoes: 1200, comentarios: 0, curtidas: null });
  });

  it("chave errada, cota gasta e duração estranha", async () => {
    responder = () => ({ status: 400, corpo: { error: { message: "API key not valid. X" } } });
    expect((await youtube.numeros("s", ["a"])).falha).toBe("chave");
    responder = () => ({
      status: 403,
      corpo: { error: { errors: [{ reason: "quotaExceeded" }] } },
    });
    expect((await youtube.numeros("s", ["a"])).falha).toBe("limite");
    expect([segundosDaDuracao("P1DT1S"), segundosDaDuracao("x")]).toEqual([86_401, null]);
    expect(lerVideo({ id: "x" })).toBeNull();
  });
});
