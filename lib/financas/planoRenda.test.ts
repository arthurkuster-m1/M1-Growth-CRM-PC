import { describe, expect, it } from "vitest";
import { calcularPlano, type LinhaPlano } from "./planoRenda";

const l = (nome: string, v: number, status: LinhaPlano["status"]): LinhaPlano => ({
  id: nome,
  nome,
  valor_cents: v * 100,
  status,
  ordem: 0,
});
describe("calcularPlano", () => {
  const linhas = [
    l("Cliente A", 5000, "manter"),
    l("Cliente B", 1000, "manter"),
    l("Cliente C", 2000, "manter"),
    l("Cliente D", 2000, "manter"),
    l("Novo 1", 1500, "adicionar"),
    l("Novo 2", 1500, "adicionar"),
    l("Novo 3", 1500, "adicionar"),
  ];
  it("exemplo do pedido: 3 clientes de R$ 1.500", () => {
    const r = calcularPlano(linhas, 14000_00);
    expect(r).toMatchObject({
      total: 14500_00,
      garantido: 10000_00,
      ticket: 1500_00,
      falta: 4000_00,
      clientes: 3,
    });
  });
  it("já bateu a meta → 0 clientes", () => expect(calcularPlano(linhas, 5000_00).clientes).toBe(0));
  it("sem linha 'adicionar' → clientes null", () =>
    expect(calcularPlano(linhas.slice(0, 4), 15000_00).clientes).toBeNull());
});
