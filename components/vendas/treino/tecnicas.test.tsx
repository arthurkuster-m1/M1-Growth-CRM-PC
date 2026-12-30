import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { TECNICAS, textoDaTecnica } from "@/lib/vendas/tecnicas";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { Tecnicas } from "./Tecnicas";

const NOTA = TECNICAS.find((t) => t.id === "vendas-tecnica-zero-a-dez")!;
let podeEditar: boolean;
const abrir = (inicial?: string) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Tecnicas inicial={inicial} />
    </QueryClientProvider>,
  );
beforeEach(() => {
  podeEditar = false;
  api.get.mockReset().mockImplementation(async (url: string) => ({
    data: url.endsWith("/metodos")
      ? { editadas: {}, tecnicasEditadas: {}, feitas: [], podeEditar }
      : { modelos: {}, tipos: [] },
  }));
  api.post.mockReset().mockResolvedValue({ data: {} });
  api.put.mockReset().mockResolvedValue({ data: {} });
});

it("busca, filtra pelo momento, e sem resultado oferece ver todas", async () => {
  abrir();
  const busca = await screen.findByLabelText("Buscar técnica");
  fireEvent.change(busca, { target: { value: "nota" } });
  screen.getByRole("button", { name: /De 0 a 10/ });
  expect(screen.queryByRole("button", { name: /Quebra-gelo/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Abrir a conversa" }));
  screen.getByText("Nenhuma técnica com essas palavras.");
  fireEvent.click(screen.getByRole("button", { name: "Ver todas" }));
  screen.getByRole("button", { name: /Quebra-gelo/ });
  screen.getByRole("button", { name: /De 0 a 10/ });
});

it("abre com a fala e quando não usar; acertar o exercício marca como feita", async () => {
  abrir(NOTA.id);
  await screen.findByRole("heading", { name: "De 0 a 10" });
  screen.getByText(`“${NOTA.fale}”`);
  screen.getByText(NOTA.naoUse);
  expect(screen.queryByRole("button", { name: "Editar técnica" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: new RegExp(NOTA.certa.texto.slice(0, 12)) }));
  expect(api.post).toHaveBeenCalledWith("/api/v1/treino-de-vendas/respostas", {
    jogo: "escolha",
    item: `licao:${NOTA.id}`,
    tipo: null,
    resultado: 2,
  });
  fireEvent.click(screen.getByRole("button", { name: "Técnicas" }));
  await screen.findByText(`1 de ${TECNICAS.length} feitas`);
});

it("a agência edita também quando usar e quando não usar", async () => {
  podeEditar = true;
  abrir(NOTA.id);
  fireEvent.click(await screen.findByRole("button", { name: "Editar técnica" }));
  const janela = within(screen.getByRole("dialog"));
  fireEvent.change(janela.getByLabelText("Quando não usar"), { target: { value: "Nunca cedo" } });
  fireEvent.click(janela.getByRole("button", { name: "Salvar técnica" }));
  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith("/api/v1/admin/vendas/licoes", {
      id: NOTA.id,
      texto: { ...textoDaTecnica(NOTA), naoUse: "Nunca cedo" },
    }),
  );
});
