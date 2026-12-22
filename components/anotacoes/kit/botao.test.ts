import { describe, expect, it } from "vitest";
import { normalizarEndereco } from "./botao";

describe("endereço do botão", () => {
  it("completa o que falta", () => {
    expect(normalizarEndereco("exemplo.com")).toBe("https://exemplo.com");
    expect(normalizarEndereco("  www.exemplo.com/pagina?a=1  ")).toBe("https://www.exemplo.com/pagina?a=1");
    expect(normalizarEndereco("ana@exemplo.com")).toBe("mailto:ana@exemplo.com");
  });
  it("aceita os esquemas seguros como estão", () => {
    expect(normalizarEndereco("https://exemplo.com")).toBe("https://exemplo.com");
    expect(normalizarEndereco("http://localhost:5173/x")).toBe("http://localhost:5173/x");
    expect(normalizarEndereco("mailto:ana@exemplo.com")).toBe("mailto:ana@exemplo.com");
    expect(normalizarEndereco("tel:+5511999999999")).toBe("tel:+5511999999999");
  });
  it("recusa o que é perigoso ou não é um endereço", () => {
    for (const ruim of ["", "   ", "javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,<b>x</b>", "vbscript:x", "file:///etc/passwd", "duas palavras.com", "https://semponto"]) {
      expect(normalizarEndereco(ruim), ruim).toBeNull();
    }
  });
});
