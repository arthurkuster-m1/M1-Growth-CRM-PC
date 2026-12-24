import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import type { Alerta } from "@/lib/financas/mes";

import { AlertasMes } from "./AlertasMes";

const ALERTAS: Alerta[] = [
  {
    id: "falta-pagar-c1",
    grupo: "falta_pagar",
    tom: "error",
    nome: "Nubank",
    valor: 1500,
    vence: "2026-12-10",
    vencida: true,
    texto: "Fatura Nubank: falta pagar (vence 10/12).",
    para: "/financas/faturas?cartao=c1&mes=2026-12",
  },
  {
    id: "perto-teto",
    grupo: "proximo",
    tom: "warning",
    nome: "Teto do mês",
    valor: 200,
    uso: 0.95,
    teto: 4000,
    base: "mês",
    texto: "O teto do mês está acabando.",
  },
];

beforeEach(() => window.localStorage.clear());

describe("alertas das Finanças", () => {
  it("fechado mostra só o resumo; aberto, uma linha por assunto com link e contexto", () => {
    render(<AlertasMes alertas={ALERTAS} />);
    expect(screen.getByTestId("alertas-resumo").textContent).toBe(
      "1 fatura a pagar1 perto do limite",
    );
    expect(screen.queryByRole("link")).toBeNull();
    fireEvent.click(screen.getByTestId("alertas-toggle"));
    const fatura = screen.getByRole("link", { name: /^Fatura Nubank Venceu/ });
    expect(fatura.getAttribute("href")).toBe("/app/financas/faturas?cartao=c1&mes=2026-12");
    fireEvent.click(screen.getByRole("button", { name: "Ver os detalhes: Teto do mês" }));
    expect(screen.getByRole("img", { name: "95% do limite usado" })).toBeTruthy();
    expect(screen.getByText("O teto do mês está acabando.")).toBeTruthy();
  });

  it("sem alerta não desenha nada", () => {
    const { container } = render(<AlertasMes alertas={[]} />);
    expect(container.innerHTML).toBe("");
  });
});
