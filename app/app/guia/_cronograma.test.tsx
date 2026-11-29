import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { CronogramaDoGuia } from "./_cronograma";

describe("CronogramaDoGuia", () => {
  it("mostra a Semana 1 da Fase 1 a partir do dia de início", () => {
    render(<CronogramaDoGuia passosFeitos={new Set()} perfil={null} trilha={null} />);
    fireEvent.change(screen.getByLabelText("Começa em"), { target: { value: "2026-12-01" } });
    expect(screen.getByTestId("semana-1").textContent).toMatch(/01\/12 a 07\/12/);
  });

  it("trocar de fase mostra as rotinas da Aquisição", () => {
    render(<CronogramaDoGuia passosFeitos={new Set()} perfil={null} trilha={null} />);
    fireEvent.click(screen.getByRole("button", { name: /2\. Aquisição/ }));
    expect(screen.getByLabelText("Rotinas")).toBeTruthy();
  });

  it("ação já pronta aparece marcada", () => {
    render(
      <CronogramaDoGuia
        passosFeitos={new Set()}
        perfil={null}
        trilha={
          {
            disponivel: true,
            respostas: {},
            feitas: ["F1.ON.03"],
            motores: [],
            inicios: {},
          } as never
        }
      />,
    );
    expect(screen.getAllByText(/\(pronta\)/).length).toBeGreaterThan(0);
  });
});
