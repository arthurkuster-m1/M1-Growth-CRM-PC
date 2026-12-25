import { describe, expect, it } from "vitest";

import { cobrancasPorCliente } from "./vendas-cobrancas";

const p = (contact_id: string, due_on: string, amount_cents = 150_000, venda = "Assessoria") => ({
  organization_id: "org",
  contact_id,
  venda,
  due_on,
  amount_cents,
});
// O Intl separa "R$" do número com espaço fixo.
const limpo = (s: string) => s.replace(/\u00a0/g, " ");

describe("cobranças por cliente", () => {
  it("um aviso por cliente, com as parcelas em ordem de vencimento", () => {
    const r = cobrancasPorCliente(
      [p("ana", "2026-12-20"), p("ana", "2026-11-20", 100_000, "Site"), p("bia", "2026-12-24")],
      "2026-12-25",
    );
    expect(r).toHaveLength(2);
    const ana = r.find((c) => c.contact_id === "ana")!;
    expect(limpo(ana.titulo)).toBe("2 parcelas vencidas: R$ 2.500,00");
    expect(limpo(ana.corpo).split("\n").slice(0, 2)).toEqual([
      "Site · R$ 1.000,00 · venceu em 20/11/2026",
      "Assessoria · R$ 1.500,00 · venceu em 20/12/2026",
    ]);
    expect(limpo(r.find((c) => c.contact_id === "bia")!.titulo)).toBe(
      "Parcela vencida: R$ 1.500,00",
    );
  });

  it("na véspera e no dia avisa sem alarme; depois de amanhã ainda não avisa", () => {
    const [hoje] = cobrancasPorCliente([p("ana", "2026-12-31")], "2026-12-31");
    expect([limpo(hoje!.titulo), hoje!.gravidade]).toEqual([
      "Parcela vence hoje: R$ 1.500,00",
      "warn",
    ]);
    const [amanha] = cobrancasPorCliente([p("ana", "2027-01-01")], "2026-12-31");
    expect(limpo(amanha!.titulo)).toBe("Parcela vence amanhã: R$ 1.500,00");
    expect(cobrancasPorCliente([p("ana", "2027-01-02")], "2026-12-31")).toEqual([]);
  });

  it("com vencida, o título soma só as vencidas e a lista traz também a que vence hoje", () => {
    const [c] = cobrancasPorCliente([p("ana", "2026-12-24"), p("ana", "2026-12-25")], "2026-12-25");
    expect(limpo(c!.titulo)).toBe("Parcela vencida: R$ 1.500,00");
    expect(c!.gravidade).toBe("critical");
    expect(c!.corpo).toContain("vence em 25/12/2026");
  });
});
