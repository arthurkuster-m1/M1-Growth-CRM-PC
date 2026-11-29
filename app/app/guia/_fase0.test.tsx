import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RespostaDaTrilha } from "@/hooks/guia/useTrilhaDoGuia";
import { OBRIGATORIAS } from "@/lib/guia/onboarding";

const get = vi.fn();
const put = vi.fn();
vi.mock("@/lib/api/client", () => ({
  apiClient: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) },
}));

import { Fase0DoGuia } from "./_fase0";

const vazia: RespostaDaTrilha = {
  disponivel: true,
  respostas: {},
  liberadoEm: null,
  exigida: false,
  feitas: [],
  tarefasDisponivel: true,
  tarefas: {},
  inicios: {},
  motoresDisponivel: true,
  motores: [],
  faltando: OBRIGATORIAS.map((p) => p.id),
  alvo: {
    cacCents: null,
    vendasNecessarias: null,
    leadsNecessarios: null,
    investimentoNecessarioCents: null,
  },
};

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <Fase0DoGuia />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  get.mockReset();
  put.mockReset();
  put.mockResolvedValue({ data: { liberadoEm: null, faltando: [] } });
});

describe("Fase 0 do Guia", () => {
  it("mostra quantas obrigatórias faltam e o que segura a liberação", async () => {
    get.mockResolvedValue({ data: vazia });
    montar();
    expect(await screen.findByRole("heading", { name: "Perguntas iniciais" })).toBeInTheDocument();
    expect(screen.getByText(`0 de ${OBRIGATORIAS.length} obrigatórias`)).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(`Faltam ${OBRIGATORIAS.length} perguntas para liberar o app`)),
    ).toBeInTheDocument();
  });

  it("sem a migration 0708 avisa e não quebra", async () => {
    get.mockResolvedValue({ data: { ...vazia, disponivel: false } });
    montar();
    expect(await screen.findByRole("alert")).toHaveTextContent(/migration 0708/);
  });

  it("'Não sei' aparece nas perguntas comuns e some nas obrigatórias", async () => {
    get.mockResolvedValue({ data: vazia });
    montar();
    const bloco = await screen.findByRole("region", { name: "Antes da reunião" });
    const obrigatoria = within(bloco)
      .getByLabelText(/^Nome da empresa/)
      .closest("div.grid") as HTMLElement;
    expect(within(obrigatoria).queryByLabelText("Não sei")).not.toBeInTheDocument();
    const comum = within(bloco).getByLabelText(/^Site/).closest("div.grid") as HTMLElement;
    expect(within(comum).getByLabelText("Não sei")).toBeInTheDocument();
  });

  it("marcar um modelo de venda salva só essa resposta (D1 aceita vários)", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    await user.click(await screen.findByRole("button", { name: /Como vende/ }));
    const bloco = screen.getByRole("region", { name: "Como vende" });
    await user.click(within(bloco).getByRole("checkbox", { name: "Reunião ou ligação" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
        respostas: { D1: { valor: ["reuniao"] } },
      }),
    );
  });

  it("escolha única salva o valor da opção", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    await user.click(await screen.findByRole("button", { name: /Sobre a empresa/ }));
    const bloco = screen.getByRole("region", { name: "Sobre a empresa" });
    await user.click(within(bloco).getByRole("radio", { name: "Clínica ou saúde" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
        respostas: { C2: { valor: "clinica" } },
      }),
    );
  });

  it("o bloco 'Antes da reunião' grava quem respondeu (agência ou cliente)", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    const bloco = await screen.findByRole("region", { name: "Antes da reunião" });
    await user.click(within(bloco).getByRole("radio", { name: "Cliente" }));
    const campo = within(bloco).getByLabelText(/^Nome da empresa/);
    await user.type(campo, "Aurora");
    await user.tab();
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
        respostas: { A1: { valor: "Aurora", por: "cliente" } },
      }),
    );
  });

  it("dinheiro digitado em reais vai em centavos", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    await user.click(await screen.findByRole("button", { name: /Números e orçamento/ }));
    const bloco = screen.getByRole("region", { name: "Números e orçamento" });
    await user.type(within(bloco).getByLabelText(/Verba disponível por mês/), "1.500,50");
    await user.tab();
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
        respostas: { K9: { valor: 150_050 } },
      }),
    );
  });

  it("quando tudo o que molda foi respondido, diz que o app está liberado", async () => {
    get.mockResolvedValue({ data: { ...vazia, faltando: [], liberadoEm: "2026-11-28T12:00:00Z" } });
    montar();
    expect(await screen.findByText(/Tudo respondido/)).toBeInTheDocument();
  });

  it("o botão de exigir as perguntas liga a trava", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    const caixa = await screen.findByRole("checkbox", {
      name: /Exigir estas perguntas antes de liberar o app/,
    });
    expect(caixa).not.toBeChecked();
    await user.click(caixa);
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/exigida", { exigida: true }),
    );
  });

  it("mostra o alvo do período com o CAC calculado", async () => {
    get.mockResolvedValue({
      data: {
        ...vazia,
        alvo: {
          cacCents: 40_000,
          vendasNecessarias: 50,
          leadsNecessarios: 1000,
          investimentoNecessarioCents: 2_000_000,
        },
      },
    });
    montar();
    const alvo = await screen.findByLabelText("O alvo do período");
    expect(within(alvo).getByText(/400,00/)).toBeInTheDocument();
    expect(within(alvo).getByText("1.000")).toBeInTheDocument();
  });
});
