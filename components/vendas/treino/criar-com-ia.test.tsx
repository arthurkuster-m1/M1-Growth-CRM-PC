import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { CHAVE_DA_IA, montarBanco } from "@/lib/vendas/banco";
import { SITUACOES } from "@/lib/vendas/situacoes";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { BancoDeObjecoes } from "./BancoDeObjecoes";
import { Treino } from "./Treino";

const OFERTAS = [
  { chave: "o1", titulo: "Plano mensal" },
  { chave: "o2", titulo: "Consultoria" },
];
const ID = "00000000-0000-4000-8000-000000000001";
let podeEditar: boolean;
let ofertas: typeof OFERTAS;
let situacoes: object[];
let semBanco: boolean;
beforeEach(() => {
  podeEditar = true;
  ofertas = OFERTAS;
  semBanco = false;
  situacoes = [
    {
      situacao: { ...SITUACOES[0], id: ID, titulo: "Cena nova" },
      oferta: "Plano mensal",
      aprovada: false,
    },
  ];
  const { itens } = montarBanco({
    linhas: [
      {
        chave: `${CHAVE_DA_IA}1`,
        tipo: "tempo",
        objecao: "E se passar do prazo?",
        significado: "",
        resposta: "O prazo está no plano.",
        pergunta: "",
        evitar: "",
        oferta: "o1",
        aprovada: false,
        oculta: false,
      },
    ],
    ofertas: [],
    ouvidas: [],
  });
  api.get.mockReset().mockImplementation(async (url: string) => ({
    data: url.endsWith("/objecoes")
      ? { itens, escondidas: [], ofertas, podeEditar, semBanco: false }
      : url.endsWith("/situacoes")
        ? { situacoes, semBanco }
        : { respostas: [], semBanco: false },
  }));
  api.post.mockReset().mockResolvedValue({ data: { criadas: 6 } });
});
const abrir = (tela: React.ReactElement) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {tela}
    </QueryClientProvider>,
  );

it("cria a partir da oferta escolhida e fecha a janela", async () => {
  abrir(<BancoDeObjecoes />);
  fireEvent.click(await screen.findByRole("button", { name: "Criar com IA" }));
  const janela = within(screen.getByRole("dialog"));
  fireEvent.click(janela.getByRole("button", { name: "Consultoria" }));
  fireEvent.click(janela.getByRole("button", { name: /^Criar até 6/ }));
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(api.post).toHaveBeenCalledWith(
    "/api/v1/treino-de-vendas/criar",
    { oque: "cartoes", oferta: "o2" },
    { timeoutMs: 125_000 },
  );
});

it("sem oferta publicada, leva para as ofertas", async () => {
  ofertas = [];
  abrir(<BancoDeObjecoes />);
  fireEvent.click(await screen.findByRole("button", { name: "Criar com IA" }));
  expect(screen.getByRole("link", { name: "Ir para as ofertas" })).toHaveAttribute(
    "href",
    "/app/marketing/estrategia/produtos-e-ofertas",
  );
});

it("aprova o cartão na própria linha, com o texto como está", async () => {
  abrir(<BancoDeObjecoes />);
  fireEvent.click(await screen.findByRole("button", { name: /E se passar do prazo/ }));
  screen.getByText(/Criada pela IA/);
  fireEvent.click(screen.getByRole("button", { name: "Aprovar" }));
  await vi.waitFor(() =>
    expect(api.post).toHaveBeenCalledWith(
      "/api/v1/treino-de-vendas/objecoes",
      expect.objectContaining({
        acao: "salvar",
        chave: `${CHAVE_DA_IA}1`,
        resposta: "O prazo está no plano.",
        oferta: "o1",
      }),
    ),
  );
});

it("o vendedor não cria com a IA nem vê a lista do gerente", async () => {
  podeEditar = false;
  const { unmount } = abrir(<BancoDeObjecoes />);
  await screen.findByRole("button", { name: "Sugerir objeção" });
  expect(screen.queryByRole("button", { name: "Criar com IA" })).toBeNull();
  unmount();
  abrir(<Treino />);
  await screen.findByRole("button", { name: /^Cliente com IA/ });
  expect(screen.queryByText("Situações da sua empresa")).toBeNull();
});

it("a situação só conta no treino depois de aprovada", async () => {
  abrir(<Treino />);
  fireEvent.click(await screen.findByRole("button", { name: /^Cena nova/ }));
  screen.getByText(`${SITUACOES.length} situações`, { exact: false });
  expect(screen.getAllByText("O melhor caminho")).toHaveLength(3);
  situacoes = situacoes.map((s) => ({ ...s, aprovada: true }));
  fireEvent.click(screen.getByRole("button", { name: "Aprovar" }));
  await screen.findByText(`${SITUACOES.length + 1} situações`, { exact: false });
  expect(api.post).toHaveBeenCalledWith("/api/v1/treino-de-vendas/situacoes", {
    acao: "aprovar",
    id: ID,
  });
  fireEvent.click(screen.getByRole("button", { name: "Apagar" }));
  expect(api.post).toHaveBeenCalledTimes(1);
  fireEvent.click(screen.getByRole("button", { name: "Apagar mesmo?" }));
  await vi.waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
});

it("sem a tabela, o Treino segue com as da agência e diz o que falta", async () => {
  semBanco = true;
  situacoes = [];
  abrir(<Treino />);
  await screen.findByText(/0751/);
  screen.getByText(`${SITUACOES.length} situações`, { exact: false });
  expect(screen.queryByRole("button", { name: "Criar com IA" })).toBeNull();
});
