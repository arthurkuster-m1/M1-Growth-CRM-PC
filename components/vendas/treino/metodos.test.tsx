import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { cartasDaLicao } from "@/lib/vendas/exemplos";
import { LICOES, METODOS, textoDe } from "@/lib/vendas/metodos";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { Metodos } from "./Metodos";

let doServidor: { editadas: object; feitas: string[]; podeEditar: boolean };
const abrir = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Metodos />
    </QueryClientProvider>,
  );
beforeEach(() => {
  doServidor = { editadas: {}, feitas: ["vendas-spin-problema"], podeEditar: false };
  api.get.mockReset().mockImplementation(async (url: string) => ({
    data: url.endsWith("/metodos")
      ? doServidor
      : { modelos: {}, tipos: [], roteiros: [], respostas: [], semBanco: false },
  }));
  api.post.mockReset().mockResolvedValue({ data: {} });
  api.put.mockReset().mockResolvedValue({ data: {} });
});

it("acertar o exercício guarda a resposta, marca a lição e leva à próxima", async () => {
  abrir();
  await screen.findByText("1 de 4 feitas");
  fireEvent.click(screen.getByRole("button", { name: /Situação/ }));
  const l = LICOES[0]!;
  fireEvent.click(screen.getByRole("button", { name: new RegExp(l.certa.texto.slice(0, 20)) }));
  expect(screen.getByRole("status").textContent).toBe("Isso mesmo!");
  expect(api.post).toHaveBeenCalledWith("/api/v1/treino-de-vendas/respostas", {
    jogo: "escolha",
    item: "licao:vendas-spin-situacao",
    tipo: null,
    resultado: 2,
  });
  fireEvent.click(screen.getByRole("button", { name: "Próxima: Problema" }));
  await screen.findByRole("heading", { name: "Problema" });
  fireEvent.click(screen.getByRole("button", { name: "Métodos" }));
  await screen.findByText("2 de 4 feitas");
});

it("errar mostra o porquê e não marca a lição", async () => {
  abrir();
  fireEvent.click(await screen.findByRole("button", { name: /Situação/ }));
  const errada = LICOES[0]!.erradas[0]!;
  fireEvent.click(screen.getByRole("button", { name: new RegExp(errada.texto.slice(0, 20)) }));
  screen.getByText(errada.porque);
  fireEvent.click(screen.getByRole("button", { name: "Métodos" }));
  await screen.findByText("1 de 4 feitas");
});

it("a lição tem dez exemplos para ler e para treinar, e acertar o dela marca a lição", async () => {
  abrir();
  fireEvent.click(await screen.findByRole("button", { name: /Situação/ }));
  const cartas = cartasDaLicao(METODOS[0]!, LICOES[0]!);
  fireEvent.click(screen.getByRole("button", { name: "Ler os 10 exemplos" }));
  for (const c of cartas) expect(screen.getAllByText(c.certa.texto).length).toBeGreaterThan(0);
  const grupo = screen.getByRole("group", { name: "10 exemplos para treinar" });
  const jogar = within(grupo).getByRole<HTMLButtonElement>("button", { name: "Múltipla escolha" });
  await waitFor(() => expect(jogar.disabled).toBe(false));
  fireEvent.click(jogar);
  for (let i = 0; i < 10; i++) {
    const cena = screen.getByRole("heading", { level: 2 }).textContent;
    const c = cartas.find((x) => x.cena === cena)!;
    fireEvent.click(screen.getByText(c.certa.texto));
    fireEvent.click(screen.getByRole("button", { name: i < 9 ? "Próxima" : "Ver o resultado" }));
  }
  screen.getByRole("heading", { name: "10 de 10" });
  const guardados = api.post.mock.calls.map((c) => (c[1] as { item: string }).item);
  expect(new Set(guardados)).toEqual(new Set(cartas.map((c) => c.chave)));
  fireEvent.click(screen.getByRole("button", { name: "Terminar" }));
  screen.getByText("Você já sabe 10 de 10");
  fireEvent.click(screen.getByRole("button", { name: "Métodos" }));
  await screen.findByText("2 de 4 feitas");
});

it("em cartões a nota é da própria pessoa: não marca a lição", async () => {
  abrir();
  const grupo = await screen.findByRole("group", { name: "Treinar o SPIN" });
  const jogar = within(grupo).getByRole<HTMLButtonElement>("button", { name: "Cartões" });
  await waitFor(() => expect(jogar.disabled).toBe(false));
  fireEvent.click(jogar);
  for (let i = 0; i < 10; i++) {
    fireEvent.click(screen.getByRole("button", { name: "Virar o cartão" }));
    fireEvent.click(screen.getByRole("button", { name: "Sabia" }));
  }
  fireEvent.click(screen.getByRole("button", { name: "Terminar" }));
  screen.getByText("Você já sabe 10 de 40");
  screen.getByText("1 de 4 feitas");
});

it("só a agência edita, e volta ao original quando já editou", async () => {
  const { unmount } = abrir();
  fireEvent.click(await screen.findByRole("button", { name: /Situação/ }));
  expect(screen.queryByRole("button", { name: "Editar lição" })).toBeNull();
  unmount();
  const l = LICOES[0]!;
  doServidor = {
    ...doServidor,
    podeEditar: true,
    editadas: { [l.id]: { ...textoDe(l), nome: "Cenário" } },
  };
  abrir();
  fireEvent.click(await screen.findByRole("button", { name: /Cenário/ }));
  fireEvent.click(screen.getByRole("button", { name: "Editar lição" }));
  const janela = screen.getByRole("dialog");
  fireEvent.change(within(janela).getByLabelText("Como falar"), { target: { value: "" } });
  expect(
    within(janela).getByRole<HTMLButtonElement>("button", { name: "Preencha todos os campos" })
      .disabled,
  ).toBe(true);
  fireEvent.change(within(janela).getByLabelText("Como falar"), { target: { value: "Oi" } });
  fireEvent.click(within(janela).getByRole("button", { name: "Salvar lição" }));
  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith("/api/v1/admin/vendas/licoes", {
      id: l.id,
      texto: { ...textoDe(l), nome: "Cenário", fale: "Oi" },
    }),
  );
});
