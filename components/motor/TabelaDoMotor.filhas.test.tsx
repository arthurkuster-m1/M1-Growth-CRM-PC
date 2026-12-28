import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/hooks/motor/useCelular", () => ({ useCelular: () => false }));

import { TabelaDoMotor, type LinhaFilha } from "./TabelaDoMotor";

type Linha = { id: string; valor: number };
const linhas: Linha[] = [
  { id: "ana", valor: 10 },
  { id: "bia", valor: 20 },
];

function montar(filhasDe?: (l: Linha) => LinhaFilha[] | null) {
  render(
    <TabelaDoMotor<Linha>
      linhas={linhas}
      idDe={(l) => l.id}
      colunas={[
        { id: "nome", titulo: "Nome", largura: 200, celula: (l) => l.id },
        {
          id: "valor",
          titulo: "Valor",
          largura: 100,
          celula: (l) => l.valor,
          total: (ls) => `soma ${ls.reduce((t, l) => t + l.valor, 0)}`,
        },
      ]}
      aoReordenar={() => undefined}
      podeReordenar={false}
      rotuloDaTabela="Clientes"
      {...(filhasDe ? { filhasDe } : {})}
    />,
  );
}
const filhas = () => [...document.querySelectorAll<HTMLElement>("[data-filha]")];

afterEach(cleanup);

describe("TabelaDoMotor — itens filhos", () => {
  it("ficam logo abaixo da mãe, nas colunas dela, e não entram no total", () => {
    const aoClicar = vi.fn();
    montar((l) =>
      l.id === "ana"
        ? [
            { id: "f0", faixa: "Assessoria" },
            { id: "f1", celulas: { valor: "R$ 5" }, aoClicar },
          ]
        : null,
    );
    const ordem = screen.getAllByRole("row").map((r) => r.textContent);
    expect(ordem.slice(1)).toEqual(["ana10", "Assessoria", "R$ 5", "bia20", "soma 30"]);
    const [faixa, filha] = filhas();
    expect(faixa!.dataset.filha).toBe("faixa");
    // As mesmas colunas da mãe: a do nome vazia, a do valor preenchida.
    const mae = screen.getAllByRole("row")[1]!;
    expect(filha!.style.gridTemplateColumns).toBe(mae.style.gridTemplateColumns);
    expect(within(filha!).getAllByRole("cell")).toHaveLength(
      within(mae).getAllByRole("cell").length,
    );
    fireEvent.click(filha!);
    expect(aoClicar).toHaveBeenCalledOnce();
  });

  it("a filha em destaque é trazida para a tela", () => {
    const rolar = vi.fn();
    Element.prototype.scrollIntoView = rolar;
    montar((l) => (l.id === "bia" ? [{ id: "f1", celulas: { nome: "x" }, destaque: true }] : []));
    expect(rolar).toHaveBeenCalledOnce();
  });

  it("sem itens filhos, a tabela é a de sempre", () => {
    montar();
    expect(filhas()).toHaveLength(0);
    expect(screen.getAllByRole("row")).toHaveLength(4);
  });
});
