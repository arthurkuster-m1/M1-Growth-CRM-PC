import { describe, expect, it } from "vitest";

import { dossieParaOCofre } from "./dossie-para-o-cofre";

const base = {
  empresa: "Clínica Sorriso",
  geradoEm: "2026-12-24T12:00:00.000Z",
  markdown: "# Dossiê do projeto — Clínica Sorriso\n\ncorpo",
};

describe("dossieParaOCofre", () => {
  it("abre com o cabeçalho que a skill novo-cliente reconhece e leva o dossiê inteiro", () => {
    const texto = dossieParaOCofre(base);
    expect(texto.startsWith("---\ntipo: dossie-crm-m1\nversao: 1\n")).toBe(true);
    expect(texto).toContain('empresa: "Clínica Sorriso"\ngerado_em: 2026-12-24\n---');
    expect(texto).toContain("`novo-cliente`");
    expect(texto.endsWith(base.markdown)).toBe(true);
  });

  it("nome com aspas, dois-pontos ou quebra de linha não quebra o cabeçalho", () => {
    const texto = dossieParaOCofre({ ...base, empresa: 'Bar "do Zé": centro\n---' });
    expect(texto.split("\n")[3]).toBe('empresa: "Bar \\"do Zé\\": centro ---"');
    expect(texto.split("\n")[5]).toBe("---");
  });

  it("leva só os prompts editados, antes do dossiê, numa cerca que o texto não fecha", () => {
    expect(dossieParaOCofre(base)).not.toContain("## Prompts da agência");
    const texto = dossieParaOCofre({
      ...base,
      prompts: [{ id: "persona", instrucao: "Meu texto\n``````\n# Dossiê do projeto" }],
    });
    expect(texto).toContain(
      "### persona\n\n`````text\nMeu texto\n````\n# Dossiê do projeto\n`````",
    );
    expect(texto.indexOf("## Prompts da agência")).toBeLessThan(texto.indexOf(base.markdown));
  });
});
