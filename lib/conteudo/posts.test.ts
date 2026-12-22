import { describe, expect, it } from "vitest";

import {
  engajamentoDoPost,
  janelasDaLeitura,
  juntarNumeros,
  lerLinkDoPost,
  lerPost,
  ordenarPosts,
  resultadosDosPosts,
  tituloDoPost,
} from "./posts";

const post = (id: string, publicado_em: string | null, n: Record<string, number>) =>
  lerPost({ id, canal: "instagram", url: "https://x", publicado_em, numeros: n });

describe("lerLinkDoPost", () => {
  it.each([
    ["https://www.instagram.com/reel/C8aB-x_1/?igsh=abc", "instagram", "C8aB-x_1"],
    ["https://instagram.com/reels/C8aBx1/", "instagram", "C8aBx1"],
    ["https://www.instagram.com/empresa/p/C8aBx1/", "instagram", "C8aBx1"],
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10s", "youtube", "dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ?si=x", "youtube", "dQw4w9WgXcQ"],
    ["https://youtube.com/shorts/dQw4w9WgXcQ", "youtube", "dQw4w9WgXcQ"],
    ["https://www.tiktok.com/@a/video/123?lang=pt", "tiktok", "tiktok.com/@a/video/123"],
    ["https://m.facebook.com/story.php?story_fbid=1&id=2&ref=x", "facebook", null],
    ["https://meublog.com.br/artigo/", "blog", "meublog.com.br/artigo"],
  ])("%s", (url, canal, codigo) => {
    const r = lerLinkDoPost(url);
    expect(r?.canal).toBe(canal);
    if (codigo) expect(r?.codigo).toBe(codigo);
    else expect(r?.codigo).toBe("facebook.com/story.php?story_fbid=1&id=2");
  });

  it("perfil, canal, http e texto solto não são post", () => {
    for (const x of [
      "https://www.instagram.com/empresa/",
      "https://www.youtube.com/@canal",
      "https://www.youtube.com/watch?v=curto",
      "http://www.instagram.com/p/abc/",
      "https://x.com/",
      "https://naoinstagram.com.evil/",
      "oi",
    ])
      expect(lerLinkDoPost(x), x).toBeNull();
  });

  it("endereço parecido não se passa pela rede", () => {
    expect(lerLinkDoPost("https://fakeinstagram.com/p/abc")?.canal).toBe("blog");
  });
});

describe("números", () => {
  it("cada foto fecha na hora certa, com uma hora de folga", () => {
    const agora = new Date("2026-12-22T12:00:00Z");
    expect(janelasDaLeitura("2026-12-21T11:30:00Z", agora)).toEqual({ "24h": true, "7d": true });
    expect(janelasDaLeitura("2026-12-21T10:30:00Z", agora)).toEqual({ "24h": false, "7d": true });
    expect(janelasDaLeitura("2026-12-15T10:30:00Z", agora)).toEqual({ "24h": false, "7d": false });
  });

  it("número que a rede deixou de mandar não apaga o que se sabia", () => {
    const r = juntarNumeros({ alcance: 50, curtidas: 1 }, { curtidas: 2, alcance: null } as never);
    expect([r.alcance, r.curtidas, r.salvamentos]).toEqual([50, 2, null]);
  });

  it("dois posts da mesma peça na mesma rede somam; janela sem foto não vira zero", () => {
    const base = { peca_id: "a", canal: "instagram" as const };
    const r = resultadosDosPosts([
      { ...base, numeros_24h: { alcance: 10 }, numeros_7d: { alcance: 100, curtidas: 3 } },
      { ...base, numeros_24h: null, numeros_7d: { alcance: 50 } },
    ]);
    expect(r.map((x) => [x.janela, x.alcance, x.curtidas, x.automatico])).toEqual([
      ["24h", 10, 0, true],
      ["7d", 150, 3, true],
    ]);
  });

  it("sem alcance, o engajamento usa as visualizações; sem os dois, não há", () => {
    expect(engajamentoDoPost(post("a", null, { alcance: 100, curtidas: 10 }))).toBe(0.1);
    expect(engajamentoDoPost(post("a", null, { visualizacoes: 200, curtidas: 10 }))).toBe(0.05);
    expect(engajamentoDoPost(post("a", null, { curtidas: 10 }))).toBeNull();
  });

  it("ordena com os sem número no fim e o mais novo no empate", () => {
    const l = [
      post("semnada", "2026-12-20", {}),
      post("velho", "2026-12-01", { visualizacoes: 9 }),
      post("novo", "2026-12-10", { visualizacoes: 9 }),
      post("zero", "2026-12-02", { visualizacoes: 0 }),
    ];
    expect(ordenarPosts(l, "vistos").map((p) => p.id)).toEqual([
      "novo",
      "velho",
      "zero",
      "semnada",
    ]);
    expect(ordenarPosts(l, "recentes")[0]!.id).toBe("semnada");
  });

  it("o título é a primeira linha escrita", () => {
    expect(tituloDoPost("\n  \n Olá \nresto")).toBe("Olá");
    expect(tituloDoPost("")).toBe("");
  });
});
