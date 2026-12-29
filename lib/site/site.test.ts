import { describe, expect, it } from "vitest";

import {
  comSite,
  lerSite,
  LIMITES,
  linkDoMapa,
  linkDoWhatsapp,
  mudancaDoSiteSchema,
  telefoneParaLer,
} from "./site";

describe("site da empresa", () => {
  it("nasce fora do ar e não confia no que está gravado", () => {
    expect(lerSite(null)).toEqual({
      ativo: false,
      frase: "",
      sobre: "",
      whatsapp: "",
      endereco: "",
    });
    expect(lerSite({ site: { ativo: "sim", frase: 3, whatsapp: "javascript:1" } })).toMatchObject({
      ativo: false,
      frase: "",
      whatsapp: "",
    });
    expect(lerSite({ site: [] }).ativo).toBe(false);
  });

  it("gravar troca só o que veio e preserva as outras configurações", () => {
    const antes = { branding: { accent_hex: "#112233" }, site: { ativo: true, frase: "Oi" } };
    const depois = comSite(antes, { endereco: "Rua A, 1" });
    expect(depois.branding).toEqual(antes.branding);
    expect(lerSite(depois)).toMatchObject({ ativo: true, frase: "Oi", endereco: "Rua A, 1" });
  });

  it("limpa os textos e recusa os longos demais", () => {
    const lido = mudancaDoSiteSchema.parse({
      frase: "  Corte\n e   barba ",
      sobre: "Um\r\n\r\n\r\n\r\nDois\u0007",
    });
    expect(lido).toEqual({ frase: "Corte e barba", sobre: "Um\n\nDois" });
    expect(mudancaDoSiteSchema.safeParse({ frase: "a".repeat(LIMITES.frase + 1) }).success).toBe(
      false,
    );
  });

  it("WhatsApp: aceita com DDD, aceita vazio e recusa o resto", () => {
    expect(mudancaDoSiteSchema.parse({ whatsapp: "(11) 90000-0000" }).whatsapp).toBe(
      "+5511900000000",
    );
    expect(mudancaDoSiteSchema.parse({ whatsapp: " " }).whatsapp).toBe("");
    expect(mudancaDoSiteSchema.safeParse({ whatsapp: "123" }).success).toBe(false);
  });

  it("pedido vazio é recusado e campo desconhecido não é gravado", () => {
    expect(mudancaDoSiteSchema.safeParse({}).success).toBe(false);
    expect(mudancaDoSiteSchema.safeParse({ organization_id: "x" }).success).toBe(false);
    expect(mudancaDoSiteSchema.parse({ ativo: true, slug: "x" })).toEqual({ ativo: true });
  });

  it("monta os links sem deixar o texto escapar do endereço", () => {
    expect(linkDoWhatsapp("+5511900000000")).toMatch(/^https:\/\/wa\.me\/5511900000000\?text=Ol/);
    expect(linkDoMapa("Rua A & B?x=1#y")).toBe(
      "https://www.google.com/maps/search/?api=1&query=Rua%20A%20%26%20B%3Fx%3D1%23y",
    );
    expect(telefoneParaLer("+5511900000000")).toBe("(11) 90000-0000");
    expect(telefoneParaLer("+551130000000")).toBe("(11) 3000-0000");
  });
});
