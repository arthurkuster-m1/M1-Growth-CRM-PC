import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const gerar = vi.fn();
const aprovar = vi.fn().mockResolvedValue({ criados: 2 });
const descartar = vi.fn();
const estado = vi.hoisted(() => ({
  rascunho: { disponivel: true, itens: [] as unknown[] },
}));

vi.mock("@/hooks/guia/useDiagnosticoDoGuia", () => ({
  useDiagnosticoDoGuia: () => ({ data: undefined }),
}));
vi.mock("@/hooks/guia/useTrilhaDoGuia", () => ({ useTrilhaDoGuia: () => ({ data: undefined }) }));
vi.mock("@/hooks/guia/useRascunhoDoCronograma", () => ({
  useRascunhoDoCronograma: () => ({ data: estado.rascunho }),
  useAcoesDoRascunho: () => ({
    gerar: { mutate: gerar, isPending: false },
    aprovar: { mutateAsync: aprovar, isPending: false },
    descartar: { mutate: descartar, isPending: false },
  }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { CronogramaDaTrilha } from "./CronogramaDaTrilha";

const item = (acaoId: string, acao: string, semana: number) => ({
  acaoId,
  acao,
  semanaInicio: semana,
  semanaFim: semana,
  fase: "Estruturação",
  notas: "",
  ordem: semana,
});

describe("Rascunho do cronograma", () => {
  beforeEach(() => {
    gerar.mockClear();
    aprovar.mockClear();
    descartar.mockClear();
    estado.rascunho = { disponivel: true, itens: [] };
  });

  it("sem rascunho: avisa e oferece gerar; não oferece aprovar", () => {
    render(<CronogramaDaTrilha />);
    const caixa = within(screen.getByTestId("rascunho-do-cronograma"));
    expect(caixa.getByText(/Ainda não há rascunho/)).toBeTruthy();
    fireEvent.click(caixa.getByText("Gerar rascunho"));
    expect(gerar).toHaveBeenCalled();
    expect(caixa.queryByText("Aprovar e levar ao cronograma")).toBeNull();
  });

  it("com rascunho: lista por semana, deixa tirar uma barra e aprovar", () => {
    estado.rascunho = {
      disponivel: true,
      itens: [item("F1.ON.03", "Mapear o funil", 1), item("F1.VE.04", "Configurar o CRM", 2)],
    };
    render(<CronogramaDaTrilha />);
    const caixa = within(screen.getByTestId("rascunho-do-cronograma"));
    expect(caixa.getByText("Semana 1")).toBeTruthy();
    expect(caixa.getByText("Semana 2")).toBeTruthy();
    fireEvent.click(caixa.getByLabelText("Tirar do rascunho: Mapear o funil"));
    expect(descartar).toHaveBeenCalledWith("F1.ON.03");
    fireEvent.click(caixa.getByText("Aprovar e levar ao cronograma"));
    expect(aprovar).toHaveBeenCalled();
    expect(caixa.getByText("Gerar de novo")).toBeTruthy();
  });

  it("sem a migration 0715 avisa e não deixa gerar", () => {
    estado.rascunho = { disponivel: false, itens: [] };
    render(<CronogramaDaTrilha />);
    const caixa = within(screen.getByTestId("rascunho-do-cronograma"));
    expect(caixa.getByText(/migration 0715/)).toBeTruthy();
    expect((caixa.getByText("Gerar rascunho") as HTMLButtonElement).disabled).toBe(true);
  });
});
