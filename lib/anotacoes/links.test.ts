import { describe, expect, it } from "vitest";
import { dadosDoLink, linkDaLinha, linksDeVideoColados, miniaturaDoYoutube, siteDoLink, youtubeId } from "@/lib/anotacoes/links";

describe("links das anotações", () => {
  it("só vale quando a linha inteira é um link", () => {
    expect(linkDaLinha("  https://youtube.com/shorts/_a6ikyHAwt8?is=DQqzDHah13ED-db1 ")).toBe("https://youtube.com/shorts/_a6ikyHAwt8?is=DQqzDHah13ED-db1");
    expect(linkDaLinha("olha isso https://youtube.com/x")).toBeNull();
    expect(linkDaLinha("javascript:alert(1)")).toBeNull();
    expect(linkDaLinha("")).toBeNull();
  });
  it("acha o id do vídeo em todos os formatos do YouTube", () => {
    expect(youtubeId("https://youtube.com/shorts/_a6ikyHAwt8?is=x")).toBe("_a6ikyHAwt8");
    expect(youtubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://youtu.be/dQw4w9WgXcQ?si=abc")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://m.youtube.com/live/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://exemplo.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(youtubeId("https://youtube.com/watch?v=curto")).toBeNull();
  });
  it("dados sem rede", () => {
    expect(dadosDoLink("https://youtu.be/dQw4w9WgXcQ")).toEqual({ site: "YouTube", miniatura: miniaturaDoYoutube("dQw4w9WgXcQ") });
    expect(dadosDoLink("https://www.g1.globo.com/a/b")).toEqual({ site: "g1.globo.com", miniatura: "" });
    expect(siteDoLink("lixo")).toBe("lixo");
  });
});

describe("colar links de vídeo", () => {
  it("só quando tudo o que foi colado são links do YouTube", () => {
    expect(linksDeVideoColados("https://youtu.be/dQw4w9WgXcQ")).toEqual(["https://youtu.be/dQw4w9WgXcQ"]);
    expect(linksDeVideoColados("https://youtu.be/dQw4w9WgXcQ\n\nhttps://youtube.com/shorts/_a6ikyHAwt8?is=x\n")).toHaveLength(2);
    expect(linksDeVideoColados("https://exemplo.com/a")).toBeNull();
    expect(linksDeVideoColados("veja https://youtu.be/dQw4w9WgXcQ")).toBeNull();
    expect(linksDeVideoColados("https://youtu.be/dQw4w9WgXcQ\nhttps://exemplo.com")).toBeNull();
    expect(linksDeVideoColados("  ")).toBeNull();
  });
});
