import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const gerar = vi.fn().mockResolvedValue({ pagina: null, paginaMotivo: null });
const enviar = vi.fn().mockResolvedValue({ pagina: "estudo-de-persona" });
const dados = vi.hoisted(() => ({
  temChave: true,
  paginas: {} as Record<string, { publicadaEm: string | null }>,
}));

vi.mock("@/hooks/guia/useEstudosDoGuia", () => ({
  useEstudosDoGuia: () => ({
    isLoading: false,
    isError: false,
    data: {
      disponivel: true,
      paginas: dados.paginas,
      temChave: dados.temChave,
      pesquisaNaWeb: true,
      custoDoMesCents: 250,
      prompts: {
        funil: "PROMPT-FUNIL",
        persona: "p",
        concorrencia: "c",
        cronograma: "k",
        mercado: "m",
      },
      estudos: [
        {
          estudo: "persona",
          modo: "ia",
          texto: "Texto da IA",
          geradoPorIa: true,
          geradoEm: "2026-11-29T15:00:00Z",
          provider: "anthropic",
          modelo: "m",
          atualizadoEm: "2026-11-29T15:00:00Z",
        },
      ],
    },
  }),
  useSalvarEstudo: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useGerarEstudoComIa: () => ({ mutateAsync: gerar, isPending: false }),
  useEnviarEstudoParaPagina: () => ({ mutateAsync: enviar, isPending: false }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { EstudosDoGuia } from "./_estudos";

describe("EstudosDoGuia", () => {
  beforeEach(() => {
    dados.temChave = true;
    dados.paginas = {};
    gerar.mockClear();
    enviar.mockClear();
  });

  it("mostra o custo do mês e a etiqueta de rascunho de IA", () => {
    render(<EstudosDoGuia />);
    expect(screen.getByText(/R\$ 2,50/)).toBeTruthy();
    expect(screen.getByText(/Rascunho gerado por IA em 29\/11\/2026/)).toBeTruthy();
  });

  it("modo com prompt mostra o prompt pronto", () => {
    render(<EstudosDoGuia />);
    const caixa = screen.getByTestId("estudo-funil");
    fireEvent.click(caixa.querySelector('button[aria-pressed="false"]:nth-of-type(2)')!);
    expect(screen.getByLabelText("Prompt de Mapeamento do funil")).toHaveProperty(
      "value",
      "PROMPT-FUNIL",
    );
  });

  it("modo com IA chama a geração; sem chave o botão fica desligado", () => {
    render(<EstudosDoGuia />);
    const caixa = screen.getByTestId("estudo-funil");
    fireEvent.click(caixa.querySelectorAll("button")[2]!);
    fireEvent.click(screen.getAllByText("Preencher com IA")[0]!);
    expect(gerar).toHaveBeenCalledWith({ estudo: "funil", comPesquisa: false });
  });

  it("sem chave da agência, avisa e não deixa gerar", () => {
    dados.temChave = false;
    render(<EstudosDoGuia />);
    fireEvent.click(screen.getByTestId("estudo-funil").querySelectorAll("button")[2]!);
    expect((screen.getAllByText("Preencher com IA")[0] as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByText(/ainda não liberou uma chave/).length).toBeGreaterThan(0);
  });

  it("envia o estudo como rascunho para a página da Estratégia (só os que têm página)", () => {
    render(<EstudosDoGuia />);
    const botoes = screen.getAllByText("Enviar para a Estratégia");
    // funil, persona e concorrência têm página; mercado e cronograma não
    expect(botoes).toHaveLength(3);
    const daPersona = within(screen.getByTestId("estudo-persona")).getByText(
      "Enviar para a Estratégia",
    );
    expect((daPersona as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(daPersona);
    expect(enviar).toHaveBeenCalledWith({ estudo: "persona", substituir: false });
  });

  it("estudo com página publicada na Estratégia conta como feito e não pede para preencher", () => {
    dados.paginas = { funil: { publicadaEm: "2026-11-20T12:00:00Z" } };
    render(<EstudosDoGuia />);
    const funil = within(screen.getByTestId("estudo-funil"));
    expect(funil.getByText("Feito na Estratégia")).toBeTruthy();
    expect(funil.queryByText("Preencher com IA")).toBeNull();
    expect(funil.getByText("Abrir a página")).toBeTruthy();
    // despublicada (só rascunho): volta a ser pendência normal
    dados.paginas = { funil: { publicadaEm: null } };
    render(<EstudosDoGuia />);
    expect(screen.getAllByText("Feito na Estratégia")).toHaveLength(1);
  });
});
