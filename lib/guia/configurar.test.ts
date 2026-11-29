import { describe, expect, it } from "vitest";

import { passoPorId } from "./catalogo";
import {
  CONFIGURACOES_DO_GUIA,
  configuracoesDoPasso,
  configuracaoPorChave,
  hrefDaConfiguracao,
} from "./configurar";

describe("páginas de configuração do Guia", () => {
  it("chaves e passos não se repetem", () => {
    expect(new Set(CONFIGURACOES_DO_GUIA.map((c) => c.chave)).size).toBe(
      CONFIGURACOES_DO_GUIA.length,
    );
    // um passo pode ter mais de uma página (P42: horários e agenda), mas a mesma dupla não se repete
    const pares = CONFIGURACOES_DO_GUIA.flatMap((c) => c.passos.map((p) => `${c.chave}|${p}`));
    expect(new Set(pares).size).toBe(pares.length);
  });

  it("todo passo existe no catálogo do Guia e a chave é segura para endereço", () => {
    for (const c of CONFIGURACOES_DO_GUIA) {
      for (const p of c.passos) expect(passoPorId(p), p).toBeTruthy();
      expect(c.chave).toMatch(/^[a-z-]+$/);
    }
  });

  it("acha pela chave e pelo passo, e monta o endereço", () => {
    expect(configuracaoPorChave("marca")?.passos).toEqual(["P00.3"]);
    expect(configuracoesDoPasso("P42").map((c) => c.chave)).toEqual(["horarios", "agenda"]);
    expect(configuracoesDoPasso("P43").map((c) => c.chave)).toEqual(["agenda"]);
    expect(configuracoesDoPasso("P34").map((c) => c.chave)).toEqual(["conexoes"]);
    expect(configuracoesDoPasso("P99")).toEqual([]);
    expect(configuracoesDoPasso(undefined)).toEqual([]);
    expect(hrefDaConfiguracao("empresa")).toBe("/app/guia/configurar/empresa");
  });
});
