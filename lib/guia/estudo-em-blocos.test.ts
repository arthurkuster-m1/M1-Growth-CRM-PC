import { describe, expect, it } from "vitest";

import { PAGINA_DO_ESTUDO, estudoEmBlocos, rascunhoTemConteudo } from "./estudo-em-blocos";

describe("estudo em blocos", () => {
  const md = [
    "# Funil",
    "Texto **solto** aqui",
    "continua",
    "",
    "## Etapas",
    "- Primeiro contato",
    "- Venda",
    "",
    "1. Medir",
    "2. Ajustar",
  ].join("\n");
  const b = estudoEmBlocos(md, "Rascunho gerado por IA em 29/11/2026 — revise antes de publicar.");

  it("começa com o aviso de IA (tom atenção)", () => {
    expect(b[0]).toMatchObject({ tipo: "destaque", tom: "atencao" });
  });
  it("títulos, parágrafos e listas viram os blocos certos, sem os asteriscos", () => {
    expect(b[1]).toMatchObject({ tipo: "titulo", nivel: 1, texto: "Funil" });
    expect(b[2]).toMatchObject({ tipo: "texto", texto: "Texto solto aqui continua" });
    expect(b[3]).toMatchObject({ tipo: "titulo", nivel: 2 });
    expect(b[4]).toMatchObject({
      tipo: "lista",
      estilo: "marcadores",
      itens: ["Primeiro contato", "Venda"],
    });
    expect(b[5]).toMatchObject({ tipo: "lista", estilo: "numerada", itens: ["Medir", "Ajustar"] });
  });
  it("respeita os tetos: item longo é cortado e lista grande é dividida", () => {
    const grande = Array.from({ length: 45 }, (_, i) => `- item ${i} ${"x".repeat(300)}`).join(
      "\n",
    );
    const r = estudoEmBlocos(grande, "aviso");
    const listas = r.filter((x) => x.tipo === "lista");
    expect(listas).toHaveLength(2);
    expect(listas[0]!.tipo === "lista" && listas[0]!.itens[0]!.length).toBeLessThanOrEqual(200);
  });
  it("só funil, persona e concorrência têm página; ids dos blocos não se repetem", () => {
    expect(Object.keys(PAGINA_DO_ESTUDO).sort()).toEqual(["concorrencia", "funil", "persona"]);
    expect(new Set(b.map((x) => x.id)).size).toBe(b.length);
  });
  it("rascunho vazio não conta como conteúdo", () => {
    expect(rascunhoTemConteudo([])).toBe(false);
    expect(rascunhoTemConteudo(null)).toBe(false);
    expect(rascunhoTemConteudo(b)).toBe(true);
  });
});
