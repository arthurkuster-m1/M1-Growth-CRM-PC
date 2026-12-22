import { describe, expect, it } from "vitest";
import { ATALHOS_DE_TRANSFORMACAO, GATILHO_CITACAO, GATILHO_TOGGLE, NOME_DO_TIPO, TIPO_DO_NUMERO } from "./atalhos";

describe("atalhos do editor", () => {
  it("Ctrl/Cmd+Shift+número cobre 0 a 9, na ordem do Notion", () => {
    expect(Object.entries(TIPO_DO_NUMERO).map(([n, t]) => `${n}:${t}`)).toEqual(["0:texto", "1:h1", "2:h2", "3:h3", "4:tarefas", "5:marcadores", "6:numerada", "7:toggle", "8:codigo", "9:pagina"]);
    for (const t of Object.values(TIPO_DO_NUMERO)) expect(NOME_DO_TIPO[t]).toBeTruthy();
  });
  it("cada transformação tem a tecla com Shift e a alternativa com Alt (para o Mac)", () => {
    const teclas = ATALHOS_DE_TRANSFORMACAO.map((a) => a.tecla);
    expect(teclas).toHaveLength(20); expect(new Set(teclas).size).toBe(20);
    expect(ATALHOS_DE_TRANSFORMACAO.find((a) => a.tecla === "Mod-Shift-7")?.tipo).toBe("toggle"); expect(ATALHOS_DE_TRANSFORMACAO.find((a) => a.tecla === "Mod-Alt-9")?.tipo).toBe("pagina");
  });
  it("\"> \" é toggle e \"\\\" \" é citação (só no começo da linha)", () => {
    expect(GATILHO_TOGGLE.test("> ")).toBe(true); expect(GATILHO_TOGGLE.test(">")).toBe(false); expect(GATILHO_TOGGLE.test("a> ")).toBe(false); expect(GATILHO_TOGGLE.test("  > ")).toBe(true);
    expect(GATILHO_CITACAO.test('" ')).toBe(true); expect(GATILHO_CITACAO.test("“ ")).toBe(true); expect(GATILHO_CITACAO.test('x" ')).toBe(false);
  });
});
