import { describe, expect, it } from "vitest";

import { abaDoGuia, comRetornoAoGuia } from "./retorno";

describe("comRetornoAoGuia", () => {
  it("põe o Voltar apontando para a aba de onde a pessoa saiu", () => {
    expect(comRetornoAoGuia("/app/agenda")).toBe("/app/agenda?voltar=%2Fapp%2Fguia&vnome=Guia");
    expect(comRetornoAoGuia("/app/team?aba=atendimento", "ideias")).toBe(
      "/app/team?aba=atendimento&voltar=%2Fapp%2Fguia%3Faba%3Dideias&vnome=Ideias%20do%20Guia",
    );
  });

  it("o destino do Voltar é um caminho seguro do próprio app", async () => {
    const { caminhoSeguro } = await import("@/lib/navigation/voltar");
    for (const aba of ["caminho", "fase0", "ideias", "estudos", "dossie"] as const) {
      const url = new URL(comRetornoAoGuia("/app/x", aba), "http://x");
      expect(caminhoSeguro(url.searchParams.get("voltar"))).toBe(true);
    }
  });
});

describe("abaDoGuia", () => {
  it("lê a aba do endereço e cai na primeira se for desconhecida", () => {
    expect(abaDoGuia("ideias")).toBe("ideias");
    expect(abaDoGuia("dossie")).toBe("dossie");
    expect(abaDoGuia("estudos")).toBe("estudos");
    // endereços antigos caem no Caminho (a Trilha virou parte dele)
    expect(abaDoGuia("guia")).toBe("caminho");
    expect(abaDoGuia("plano")).toBe("caminho");
    expect(abaDoGuia("visao")).toBe("caminho");
    expect(abaDoGuia("cronograma")).toBe("caminho");
    expect(abaDoGuia("fase0")).toBe("fase0");
    expect(abaDoGuia("hack")).toBe("caminho");
    expect(abaDoGuia(null)).toBe("caminho");
    expect(abaDoGuia(undefined)).toBe("caminho");
  });
});
