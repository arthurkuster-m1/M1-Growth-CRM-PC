import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/types";
import { montarBanco } from "@/lib/vendas/banco";
import { LICOES } from "@/lib/vendas/metodos";
import { CLIENTES } from "@/lib/vendas/simulacao";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { Treino } from "./Treino";

let impedimento: string | null;
beforeEach(() => {
  impedimento = null;
  Element.prototype.scrollIntoView = vi.fn();
  api.get.mockReset().mockImplementation(async (url: string) => ({
    data: url.endsWith("/objecoes")
      ? { itens: montarBanco({ linhas: [], ofertas: [], ouvidas: [] }).itens, ofertas: [] }
      : url.endsWith("/simulacao")
        ? { impedimento }
        : { respostas: [], situacoes: [], semBanco: false },
  }));
  api.post.mockReset();
});
const abrir = async () => {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Treino />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: /^Cliente com IA/ }));
};
const dizer = (texto: string) => {
  fireEvent.change(screen.getByLabelText("Sua mensagem"), { target: { value: texto } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar" }));
};

it("sem a IA ligada, explica quem liga e não deixa começar", async () => {
  impedimento = "sem_chave";
  await abrir();
  await screen.findByText(/Quem liga é a agência/);
  fireEvent.change(screen.getByLabelText("O que você está vendendo?"), {
    target: { value: "Plano mensal" },
  });
  expect(screen.getByRole("button", { name: "Começar a conversa" })).toBeDisabled();
});

it("conversa, tenta de novo quando a IA cai sem repetir a fala, e mostra como foi", async () => {
  await abrir();
  fireEvent.click(screen.getByRole("button", { name: /^Já se decepcionou/ }));
  fireEvent.change(screen.getByLabelText("O que você está vendendo?"), {
    target: { value: "Plano mensal" },
  });
  await vi.waitFor(() =>
    expect(screen.getByRole("button", { name: "Começar a conversa" })).toBeEnabled(),
  );
  fireEvent.click(screen.getByRole("button", { name: "Começar a conversa" }));
  screen.getByText(CLIENTES[1].abertura);

  api.post.mockRejectedValueOnce(
    new ApiError(502, "ia_falhou", undefined, "r", "A IA não respondeu."),
  );
  dizer("O que aconteceu da outra vez?");
  await screen.findByText("A IA não respondeu.");
  api.post.mockResolvedValueOnce({ data: { texto: "Sumiram depois que paguei.", fim: null } });
  fireEvent.click(screen.getByRole("button", { name: "Tentar de novo" }));
  await screen.findByText("Sumiram depois que paguei.");
  expect(screen.getAllByText("O que aconteceu da outra vez?")).toHaveLength(1);
  expect(screen.queryByRole("button", { name: /ver como fui/ })).toBeNull();

  api.post.mockResolvedValueOnce({ data: { texto: "Entendi.", fim: null } });
  dizer("Aqui você fala comigo toda semana.");
  await screen.findByText("Entendi.");
  api.post.mockResolvedValueOnce({ data: { texto: "Quinta às 10h, fechado.", fim: "fechou" } });
  dizer("Marcamos quinta às 10h?");
  await screen.findByText("O cliente topou o próximo passo.");
  expect(screen.queryByLabelText("Sua mensagem")).toBeNull();

  api.post.mockResolvedValueOnce({
    data: {
      avaliacao: {
        nota: "bem",
        resumo: "Você perguntou antes de oferecer.",
        bom: [{ fala: "O que aconteceu da outra vez?", porque: "Abriu o assunto." }],
        melhorar: [
          { fala: "", porque: "Faltou resumir.", melhor: "Então o que pesou foi sumirem?" },
        ],
        licao: LICOES[0]!.id,
      },
    },
  });
  fireEvent.click(screen.getByRole("button", { name: "Terminar e ver como fui" }));
  await screen.findByRole("heading", { name: "Você foi bem" });
  screen.getByText("Então o que pesou foi sumirem?");
  expect(screen.getByRole("link", { name: /^Rever a lição/ })).toHaveAttribute(
    "href",
    `/app/vendas/metodos?licao=${LICOES[0]!.id}`,
  );
  const [, corpo] = api.post.mock.calls.at(-1)!;
  expect(corpo.acao).toBe("avaliar");
  expect(corpo.conversa).toHaveLength(7);
  expect(corpo.cenario).toMatchObject({ cliente: "desconfiado", oferta: null });
  expect(corpo.cenario.objecoes).toHaveLength(2);
});
