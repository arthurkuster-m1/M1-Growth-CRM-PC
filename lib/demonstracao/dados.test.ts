import { describe, expect, it } from "vitest";

import { chaveDoDia } from "@/lib/inicio/datas";

import { dadosDaDemonstracao, FUSO_DA_DEMONSTRACAO } from "./dados";

const HORAS = ["2026-12-29T03:30:00Z", "2026-12-29T17:10:00Z", "2027-03-01T02:59:00Z"];

describe("empresa de demonstração", () => {
  it.each(HORAS)("nenhum profissional atende dois ao mesmo tempo (%s)", (iso) => {
    const { atendimentos } = dadosDaDemonstracao(new Date(iso));
    for (const a of atendimentos) {
      const cruza = atendimentos.filter(
        (b) => b !== a && b.profissional === a.profissional && b.inicio < a.fim && b.fim > a.inicio,
      );
      expect(cruza).toEqual([]);
    }
  });

  it.each(HORAS)("tem agenda hoje e nada do futuro aparece como atendido (%s)", (iso) => {
    const agora = new Date(iso);
    const { atendimentos } = dadosDaDemonstracao(agora);
    const dia = (d: Date) => chaveDoDia(d, FUSO_DA_DEMONSTRACAO);
    expect(atendimentos.filter((a) => dia(a.inicio) === dia(agora))).toHaveLength(8);
    for (const a of atendimentos) {
      if (a.situacao === "completed" || a.situacao === "no_show") {
        expect(a.fim.getTime()).toBeLessThan(agora.getTime());
      }
    }
  });

  it("telefones de mentira, todos diferentes", () => {
    const fones = dadosDaDemonstracao(new Date()).clientes.map((c) => c.telefone);
    expect(new Set(fones).size).toBe(fones.length);
    for (const f of fones) expect(f).toMatch(/^\+551190000\d{4}$/);
  });
});
