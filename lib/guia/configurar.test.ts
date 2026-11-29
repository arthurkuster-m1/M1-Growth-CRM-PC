import { describe, expect, it } from "vitest";

import { passoPorId } from "./catalogo";
import {
  CONFIGURACOES_DO_GUIA,
  configuracaoDoPasso,
  configuracaoPorChave,
  hrefDaConfiguracao,
} from "./configurar";

describe("páginas de configuração do Guia", () => {
  it("chaves e passos não se repetem", () => {
    expect(new Set(CONFIGURACOES_DO_GUIA.map((c) => c.chave)).size).toBe(
      CONFIGURACOES_DO_GUIA.length,
    );
    expect(new Set(CONFIGURACOES_DO_GUIA.map((c) => c.passo)).size).toBe(
      CONFIGURACOES_DO_GUIA.length,
    );
  });

  it("todo passo existe no catálogo do Guia e a chave é segura para endereço", () => {
    for (const c of CONFIGURACOES_DO_GUIA) {
      expect(passoPorId(c.passo), c.passo).toBeTruthy();
      expect(c.chave).toMatch(/^[a-z-]+$/);
    }
  });

  it("acha pela chave e pelo passo, e monta o endereço", () => {
    expect(configuracaoPorChave("marca")?.passo).toBe("P00.3");
    expect(configuracaoDoPasso("P42")?.chave).toBe("horarios");
    expect(configuracaoDoPasso("P99")).toBeUndefined();
    expect(configuracaoDoPasso(undefined)).toBeUndefined();
    expect(hrefDaConfiguracao("empresa")).toBe("/app/guia/configurar/empresa");
  });
});
