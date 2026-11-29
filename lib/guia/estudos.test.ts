import { describe, expect, it } from "vitest";

import { raioXDasRespostas } from "./raio-x";
import { ESTUDOS, estudoPesquisa, etiquetaDaIa, linksDoTexto, promptDoEstudo } from "./estudos";

describe("estudos", () => {
  const campos = raioXDasRespostas({}, { nicho: "Clínica de estética" });
  it("o prompt traz o estudo e o Raio-X; campo vazio diz não informado", () => {
    const p = promptDoEstudo("persona", campos);
    expect(p).toMatch(/Persona e cliente ideal/);
    expect(p).toMatch(/Clínica de estética/);
    expect(p).toMatch(/\(não informado\)/);
    expect(p).toMatch(/não invente/i);
  });
  it("todo estudo tem prompt próprio", () => {
    const ps = new Set(ESTUDOS.map((e) => promptDoEstudo(e.id, campos)));
    expect(ps.size).toBe(ESTUDOS.length);
  });
  it("a etiqueta diz que é rascunho de IA e a data", () => {
    expect(etiquetaDaIa("2026-11-29T15:00:00Z")).toBe("Rascunho gerado por IA em 29/11/2026");
  });

  it("links: acha endereços, não repete e tira o ponto final", () => {
    expect(
      linksDoTexto("Concorrentes: https://a.com.br, www.b.com. e https://a.com.br de novo"),
    ).toEqual(["https://a.com.br", "www.b.com"]);
    expect(linksDoTexto("sem link nenhum")).toEqual([]);
  });

  it("pesquisa: só concorrência e mercado pesquisam; o prompt leva os links dos concorrentes", () => {
    expect(estudoPesquisa("concorrencia")).toBe(true);
    expect(estudoPesquisa("mercado")).toBe(true);
    expect(estudoPesquisa("funil")).toBe(false);
    const c = raioXDasRespostas({}, { concorrentes: "Rival https://rival.com.br" });
    const colar = promptDoEstudo("concorrencia", c, "colar");
    expect(colar).toMatch(/Pesquisa na internet/);
    expect(colar).toMatch(/- https:\/\/rival\.com\.br/);
    expect(promptDoEstudo("concorrencia", c, "ferramenta")).toMatch(/ferramenta de busca/);
    expect(promptDoEstudo("concorrencia", c, "nao")).not.toMatch(/Pesquisa na internet/);
    expect(promptDoEstudo("funil", c, "colar")).not.toMatch(/Pesquisa na internet/);
  });

  it("o complemento de mercado tem a etiqueta própria", () => {
    expect(etiquetaDaIa("2026-11-29T15:00:00Z", "mercado")).toBe("Sugerido pela IA em 29/11/2026");
    expect(etiquetaDaIa("2026-11-29T15:00:00Z", "persona")).toBe(
      "Rascunho gerado por IA em 29/11/2026",
    );
  });

  it("cronograma: leva a base das regras e pede só ajuste de prioridade", () => {
    const p = promptDoEstudo("cronograma", campos, "nao", "### Semana 1\n- X");
    expect(p).toMatch(/Cronograma base/);
    expect(p).toMatch(/### Semana 1/);
    expect(p).toMatch(/não remova nem invente/);
    expect(promptDoEstudo("funil", campos, "nao", "### Semana 1")).not.toMatch(/Cronograma base/);
  });
});
