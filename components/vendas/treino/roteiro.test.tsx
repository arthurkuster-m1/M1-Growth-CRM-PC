import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { lerBiblioteca } from "@/lib/vendas/roteiros";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));
vi.mock("@/components/anotacoes/EditorDeTexto", () => ({ EditorDeTexto: () => <p>editor</p> }));

import { Roteiro } from "./Roteiro";

const TIPOS = [
  { id: "t1", nome: "Reunião de vendas", slug: "reuniao" },
  { id: "t2", nome: "Consulta", slug: "consulta" },
];
const MEU = {
  id: "r1",
  nome: "Clínicas",
  metodo: "spin",
  documento: [
    { type: "heading", content: [{ type: "text", text: "Abertura" }] },
    { type: "paragraph", content: [{ type: "text", text: "Bom dia, tudo certo?" }] },
  ],
};
let roteiros: unknown[] = [];
const abrir = (podeEditar: boolean) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Roteiro podeEditar={podeEditar} />
    </QueryClientProvider>,
  );
const botao = (name: string | RegExp) => screen.getByRole("button", { name });

beforeEach(() => {
  roteiros = [MEU];
  for (const f of Object.values(api)) f.mockReset().mockResolvedValue({ data: { id: "r2" } });
  api.get.mockImplementation(async (url: string) => ({
    data: url.includes("apresentacoes")
      ? { apresentacao: null }
      : { ...lerBiblioteca({ roteiros_de_venda: roteiros }, TIPOS), tipos: TIPOS },
  }));
});

it("mostra os da empresa e um modelo por método; quem vende lê e treina, mas não edita", async () => {
  abrir(false);
  await screen.findByRole("button", { name: /Clínicas/ });
  for (const nome of [/^SPIN/, /^CLOSER/, /^Sandler/, /^Challenger/]) botao(nome);
  expect(botao(/^Básico/)).toHaveTextContent("Aparece em Reunião de vendas");
  expect(screen.queryByRole("button", { name: "Novo roteiro" })).toBeNull();
  fireEvent.click(botao(/Clínicas/));
  screen.getByText("Bom dia, tudo certo?");
  expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
  expect(screen.queryByText("Onde aparece")).toBeNull();
  fireEvent.click(botao("Treinar roteiro"));
  screen.getByText("0 de 4 palavras");
});

it("cria o da empresa em cima de um método, sem mexer no modelo", async () => {
  abrir(true);
  fireEvent.click(await screen.findByRole("button", { name: /^Challenger/ }));
  fireEvent.click(botao("Criar o meu em cima deste"));
  expect(screen.getByLabelText("Nome do roteiro")).toHaveValue("Roteiro Challenger");
  fireEvent.click(botao("Criar roteiro"));
  await waitFor(() =>
    expect(api.post).toHaveBeenCalledWith(
      "/api/v1/agenda/roteiros",
      expect.objectContaining({ nome: "Roteiro Challenger", metodo: "challenger" }),
    ),
  );
});

it("escolhe em qual agendamento aparece, e apagar pede confirmação", async () => {
  abrir(true);
  fireEvent.click(await screen.findByRole("button", { name: /Clínicas/ }));
  screen.getByText("Hoje usa: Básico");
  fireEvent.click(screen.getByRole("checkbox", { name: /Reunião de vendas/ }));
  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith(
      "/api/v1/agenda/modelos-de-atendimento",
      expect.objectContaining({ event_type_id: "t1", roteiro_id: "r1" }),
    ),
  );
  fireEvent.click(botao("Apagar"));
  expect(api.delete).not.toHaveBeenCalled();
  fireEvent.click(within(screen.getByRole("dialog")).getByText("Apagar roteiro"));
  await waitFor(() => expect(api.delete).toHaveBeenCalledWith("/api/v1/agenda/roteiros/r1"));
});
