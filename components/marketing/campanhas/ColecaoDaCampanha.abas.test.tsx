// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ColecaoDaCampanha } from "@/components/marketing/campanhas/ColecaoDaCampanha";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

interface Item {
  id: string;
  position: number;
  nome: string;
  dia: string | null;
}
const ITENS: Item[] = [
  { id: "1", position: 1, nome: "Beta", dia: "2027-01-05" },
  { id: "2", position: 2, nome: "Alfa", dia: null },
];

function montar(comAbas: boolean) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ColecaoDaCampanha<Item>
        tela="teste"
        {...(comAbas ? { tabelaComAbas: {} } : { visaoFixa: "tabela" })}
        acoesDaBarra={<button type="button">Nova peça</button>}
        semAbrir
        itens={ITENS}
        carregando={false}
        podeEditar
        vazio="-"
        rotuloDaTabela="Itens"
        campos={[
          { id: "nome", titulo: "Nome", tipo: "texto", valorDe: (i) => i.nome },
          { id: "dia", titulo: "Dia", tipo: "data", valorDe: (i) => i.dia },
        ]}
        colunas={[
          { id: "nome", titulo: "Nome", largura: 200, semOcultar: true, celula: (i) => i.nome },
          { id: "dia", titulo: "Dia", largura: 100, celula: () => "x" },
        ]}
        textoDaBusca={(i) => i.nome}
        cartao={() => null}
      />
    </QueryClientProvider>,
  );
}
const ordem = () => screen.getAllByText(/^(Alfa|Beta)$/).map((e) => e.textContent);

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  vi.clearAllMocks();
  api.get.mockImplementation((url: string) =>
    Promise.resolve({ data: url.includes("saved-views") ? { views: [] } : { config: {} } }),
  );
  api.post.mockImplementation((_: string, corpo: object) =>
    Promise.resolve({ data: { view: { id: "v1", position: 1, editavel: true, ...corpo } } }),
  );
  api.put.mockResolvedValue({ data: {} });
});
afterEach(cleanup);

it("o menu da coluna ordena como rascunho, e a visualização nova guarda a ordem", async () => {
  montar(true);
  expect(await screen.findByRole("button", { name: "Nova peça" })).toBeTruthy();
  fireEvent.click(await screen.findByRole("button", { name: "Nome" }));
  fireEvent.click(screen.getByRole("button", { name: "Ordenar crescente" }));
  expect(ordem()).toEqual(["Alfa", "Beta"]);
  expect(screen.getByRole("button", { name: "Salvar" })).toBeTruthy();
  expect(api.put).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Nova visualização" }));
  fireEvent.click(screen.getByRole("button", { name: "Criar visualização" }));
  await waitFor(() => expect(sessionStorage.getItem("aba:teste")).toBe("v1"));
  expect(api.post.mock.calls[0]![1]).toMatchObject({
    screen_key: "teste",
    type: "tabela",
    config: { ordenacao: [{ campo: "nome", direcao: "asc" }] },
  });
});

it("agrupar e ocultar pelo menu; a coluna do título não se oculta", async () => {
  montar(true);
  fireEvent.click(await screen.findByRole("button", { name: "Dia" }));
  fireEvent.click(screen.getByRole("button", { name: "Agrupar por esta coluna" }));
  expect(screen.getByText("05/01/2027")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Dia" }));
  fireEvent.click(screen.getByRole("button", { name: "Ocultar coluna" }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Dia" })).toBeNull());
  fireEvent.click(screen.getByRole("button", { name: "Nome" }));
  expect(screen.queryByRole("button", { name: "Ocultar coluna" })).toBeNull();
});

it("filtrar pelo menu abre o painel já com a coluna escolhida", async () => {
  montar(true);
  fireEvent.click(await screen.findByRole("button", { name: "Nome" }));
  fireEvent.click(screen.getByRole("button", { name: "Filtrar por esta coluna" }));
  fireEvent.change(await screen.findByRole("textbox", { name: "Valor do filtro" }), {
    target: { value: "alf" },
  });
  expect(ordem()).toEqual(["Alfa"]);
});

it("as telas que não pediram abas continuam ordenando no clique do título", async () => {
  montar(false);
  fireEvent.click(await screen.findByRole("button", { name: "Ordenar por Nome" }));
  await waitFor(() => expect(ordem()).toEqual(["Alfa", "Beta"]));
  expect(screen.queryByRole("tablist")).toBeNull();
});
