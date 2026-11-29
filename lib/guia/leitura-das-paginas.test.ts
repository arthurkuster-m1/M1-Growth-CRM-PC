import { describe, expect, it } from "vitest";

import { passoPorId } from "./catalogo";
import { sinaisVazios } from "./sinais-de-teste";
import type { Sinais } from "./tipos";

const comPaginas = (paginas: Record<string, string | null>): Sinais => ({
  ...sinaisVazios(),
  paginas: { ok: true, valor: paginas },
});
const estado = (id: string, s: Sinais) => passoPorId(id)!.detectar!(s, null).estado;

describe("o Guia lê o que já foi feito nas páginas da Estratégia", () => {
  const PUBLICADA = "2026-11-20T12:00:00Z";

  it("página publicada = feito; só rascunho = em andamento; despublicada = volta a faltar", () => {
    expect(estado("P10", comPaginas({ "mapeamento-do-funil": PUBLICADA }))).toBe("feito");
    expect(estado("P10", comPaginas({ "mapeamento-do-funil": null }))).toBe("em_andamento");
    expect(estado("P10", comPaginas({}))).toBe("falta");
  });

  it("posicionamento e identidade da marca seguem a mesma regra", () => {
    const s = comPaginas({ "posicionamento-zmot": PUBLICADA, "identidade-da-marca": null });
    expect(estado("P11", s)).toBe("feito");
    expect(estado("P12", s)).toBe("em_andamento");
  });

  it("persona, concorrência e ofertas: a página do módulo publicada já vale (sem exigir subpáginas)", () => {
    const s = comPaginas({
      "estudo-de-persona": PUBLICADA,
      "analise-de-concorrencia": PUBLICADA,
      "produtos-e-ofertas": PUBLICADA,
    });
    expect(estado("P21", s)).toBe("feito");
    expect(estado("P22", s)).toBe("feito");
    expect(estado("P24", s)).toBe("feito");
  });

  it("as subpáginas continuam valendo: 3 concorrentes publicados, 1 persona publicada", () => {
    const s = comPaginas({
      "analise-de-concorrencia--concorrente-aaaa": PUBLICADA,
      "analise-de-concorrencia--concorrente-bbbb": PUBLICADA,
      "analise-de-concorrencia--concorrente-cccc": PUBLICADA,
      "estudo-de-persona--persona-aaaa": PUBLICADA,
    });
    expect(estado("P22", s)).toBe("feito");
    expect(estado("P21", s)).toBe("feito");
  });

  it("módulo despublicado e sem subpáginas publicadas volta a pendência", () => {
    const s = comPaginas({ "estudo-de-persona": null });
    expect(estado("P21", s)).toBe("em_andamento");
    expect(estado("P21", comPaginas({}))).toBe("falta");
  });

  it("a estratégia de marketing (geração de demanda) vem das subpáginas publicadas", () => {
    expect(
      estado("P50", comPaginas({ "estrategia-de-marketing--estrategia-pago": PUBLICADA })),
    ).toBe("feito");
    expect(estado("P50", comPaginas({ "estrategia-de-marketing--estrategia-pago": null }))).toBe(
      "em_andamento",
    );
  });
});
