import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/types";
import { montarBanco } from "@/lib/vendas/banco";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const quem = vi.hoisted(() => ({ role: "agent", plano: true }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useActiveOrgSeguro: () => ({ role: quem.role }),
  useUsuarioSeguro: () => ({ is_platform_admin: false }),
}));
vi.mock("@/hooks/auth/usePlano", () => ({ usePlanoAbre: () => quem.plano }));

import { ResponderObjecao } from "./RespostaNaHora";

const NOVA = {
  tipo: "outra",
  objecao: "Tem fidelidade?",
  significado: "",
  resposta: "Boa pergunta. Vou confirmar e já te falo.",
  pergunta: "",
  evitar: "",
  oferta: "o1",
};
let ofertas: { chave: string; titulo: string }[];
beforeEach(() => {
  quem.role = "agent";
  quem.plano = true;
  ofertas = [{ chave: "o1", titulo: "Plano mensal" }];
  const { itens } = montarBanco({ linhas: [], ofertas: [], ouvidas: [] });
  api.get.mockReset().mockImplementation(async () => ({
    data: { itens, escondidas: [], ofertas, podeEditar: false, semBanco: false },
  }));
  api.post.mockReset();
});
const montar = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ResponderObjecao />
    </QueryClientProvider>,
  );
const abrir = async () => {
  montar();
  fireEvent.click(screen.getByRole("button", { name: "Responder objeção" }));
  await screen.findByText("Ou toque no assunto");
};
const ouvir = (texto: string) =>
  fireEvent.change(screen.getByLabelText("O que o cliente falou"), { target: { value: texto } });

it("a resposta aprovada aparece aberta enquanto se escreve, sem chamar a IA", async () => {
  await abrir();
  ouvir("achei caro");
  expect(screen.getByRole("button", { name: /^“Está caro/ })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  screen.getByText("O que responder");
  expect(api.post).not.toHaveBeenCalled();
});

it("pelo assunto, mostra as daquele tipo", async () => {
  await abrir();
  fireEvent.click(screen.getByRole("button", { name: "Preço" }));
  fireEvent.click(screen.getByRole("button", { name: /^“Está caro/ }));
  screen.getByText("O que responder");
  expect(screen.queryByRole("button", { name: /^“Isso funciona/ })).toBeNull();
});

it("sem nada parecido, a IA sugere com aviso, e o vendedor manda para o gerente", async () => {
  await abrir();
  ouvir("tem fidelidade?");
  screen.getByText("Nenhuma resposta aprovada fala disso ainda.");
  api.post.mockResolvedValueOnce({ data: { pronta: null, nova: NOVA } });
  fireEvent.click(screen.getByRole("button", { name: "Pedir uma resposta à IA" }));
  await screen.findByText(NOVA.resposta);
  screen.getByText(/Ninguém da empresa aprovou/);
  expect(api.post).toHaveBeenCalledWith(
    "/api/v1/treino-de-vendas/na-hora",
    { ouviu: "tem fidelidade?", oferta: "o1" },
    { timeoutMs: 38_000 },
  );
  api.post.mockResolvedValueOnce({ data: { chave: "minha:1" } });
  fireEvent.click(screen.getByRole("button", { name: "Enviar para o gerente" }));
  await screen.findByRole("button", { name: "Enviada para o gerente" });
  expect(api.post).toHaveBeenLastCalledWith("/api/v1/treino-de-vendas/objecoes", {
    acao: "salvar",
    chave: null,
    ...NOVA,
  });
  // Mudou o que ouviu: a sugestão antiga sai da tela.
  ouvir("outra coisa");
  expect(screen.queryByText(NOVA.resposta)).toBeNull();
});

it("a IA caiu ou está desligada: o motivo fica na janela", async () => {
  await abrir();
  ouvir("tem fidelidade?");
  api.post.mockRejectedValueOnce(
    new ApiError(409, "sem_chave", undefined, "r", "A agência ainda não ligou a IA."),
  );
  fireEvent.click(screen.getByRole("button", { name: "Pedir uma resposta à IA" }));
  await screen.findByText("A agência ainda não ligou a IA.");
});

it("com mais de uma oferta, a escolhida vale até o fim da reunião", async () => {
  ofertas = [...ofertas, { chave: "o2", titulo: "Consultoria" }];
  await abrir();
  fireEvent.click(screen.getByRole("button", { name: "Consultoria" }));
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  await vi.waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Responder objeção" }));
  expect(await screen.findByRole("button", { name: "Consultoria" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

it("quem só acompanha, ou o plano sem Vendas, não vê o botão", () => {
  quem.role = "viewer";
  const { unmount } = montar();
  expect(screen.queryByRole("button")).toBeNull();
  unmount();
  quem.role = "agent";
  quem.plano = false;
  montar();
  expect(screen.queryByRole("button")).toBeNull();
});
