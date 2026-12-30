import { describe, expect, it } from "vitest";

import { paginaDoFormulario } from "./origem-da-campanha";

describe("paginaDoFormulario — a página do formulário que não disse de qual veio", () => {
  const a = { id: "a", url: "https://www.site-a.test/oferta" };
  const b = { id: "b", url: "https://site-b.test/" };
  const b2 = { id: "b2", url: "https://site-b.test/outra" };

  it("campanha com uma página só: é ela, mesmo sem link ou com o envio vindo de outro endereço", () => {
    expect(paginaDoFormulario([{ id: "x", url: "" }], null)).toBe("x");
    expect(paginaDoFormulario([a], "https://previa.test")).toBe("a");
  });
  it("com várias, só a única daquele site", () => {
    expect(paginaDoFormulario([a, b], "https://site-a.test")).toBe("a");
    expect(paginaDoFormulario([a, b, b2], "https://site-b.test")).toBeNull();
    expect(paginaDoFormulario([a, b], null)).toBeNull();
    expect(paginaDoFormulario([], "https://site-a.test")).toBeNull();
  });
});
