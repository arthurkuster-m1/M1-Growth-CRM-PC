import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { TECNICAS, textoDaTecnica } from "@/lib/vendas/tecnicas";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { Tecnicas } from "./Tecnicas";

const NOTA = TECNICAS.find((t) => t.id === "vendas-tecnica-zero-a-dez")!;
let podeEditar: boolean;
let tecnicasNovas: object[];
const ID_NOVA = "vendas-tecnica-nova-00000000-0000-4000-8000-000000000001";
const nova = (nome: string) => ({ ...textoDaTecnica(NOTA), momento: "preco", nome });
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
  tecnicasNovas = [];
  api.get.mockReset().mockImplementation(async (url: string) => ({
    data: url.endsWith("/metodos")
      ? { editadas: {}, tecnicasEditadas: {}, tecnicasNovas, feitas: [], podeEditar }
      : { modelos: {}, tipos: [], roteiros: [] },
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

it("cola a anotação, revisa uma por vez, pula uma e salva a outra", async () => {
  podeEditar = true;
  abrir();
  fireEvent.click(await screen.findByRole("button", { name: "Nova técnica" }));
  const ia = screen.getByRole("button", { name: "Escrever com IA" });
  expect(ia).toBeDisabled();
  fireEvent.change(screen.getByLabelText("Sua anotação"), {
    target: { value: "Anotação da aula sobre preço e ancoragem." },
  });
  api.post.mockResolvedValueOnce({ data: { tecnicas: [nova("Primeira"), nova("Segunda")] } });
  fireEvent.click(ia);
  await screen.findByRole("heading", { name: "Técnica 1 de 2" });
  // Fechou sem querer: o que a IA escreveu continua lá.
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  fireEvent.click(await screen.findByRole("button", { name: "Revisar o que a IA escreveu" }));
  fireEvent.click(screen.getByRole("button", { name: "Pular esta" }));
  screen.getByRole("heading", { name: "Técnica 2 de 2" });
  expect(screen.getByLabelText("Nome")).toHaveValue("Segunda");
  const momentos = within(screen.getByRole("dialog")).getByRole("group", {
    name: "Momento da conversa",
  });
  fireEvent.click(within(momentos).getByRole("button", { name: "Fechar" }));
  fireEvent.click(screen.getByRole("button", { name: "Salvar técnica" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(api.post).toHaveBeenLastCalledWith("/api/v1/admin/vendas/licoes", {
    texto: { ...nova("Segunda"), momento: "fechar" },
  });
  screen.getByRole("button", { name: "Nova técnica" });
});

it("a IA não achou nada: avisa, e a anotação continua na tela", async () => {
  podeEditar = true;
  abrir();
  fireEvent.click(await screen.findByRole("button", { name: "Nova técnica" }));
  const texto = "Uma anotação que não tem técnica nenhuma.";
  fireEvent.change(screen.getByLabelText("Sua anotação"), { target: { value: texto } });
  api.post.mockRejectedValueOnce(new Error("Não achei uma técnica nova nessa anotação."));
  fireEvent.click(screen.getByRole("button", { name: "Escrever com IA" }));
  await screen.findByText("Não achei uma técnica nova nessa anotação.");
  expect(screen.getByLabelText("Sua anotação")).toHaveValue(texto);
  fireEvent.click(screen.getByRole("button", { name: "Preencher à mão" }));
  expect(screen.getByRole("button", { name: "Preencha todos os campos" })).toBeDisabled();
});

it("a técnica criada aparece no momento dela e se apaga com confirmação; o vendedor só lê", async () => {
  tecnicasNovas = [{ id: ID_NOVA, ...nova("Minha jogada") }];
  podeEditar = true;
  abrir(ID_NOVA);
  await screen.findByRole("heading", { name: "Minha jogada" });
  screen.getByText("Momento: falar o preço");
  fireEvent.click(screen.getByRole("button", { name: "Editar técnica" }));
  expect(screen.queryByRole("button", { name: "Voltar ao original" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Apagar técnica" }));
  expect(api.put).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Apagar mesmo?" }));
  await waitFor(() =>
    expect(api.put).toHaveBeenCalledWith("/api/v1/admin/vendas/licoes", {
      id: ID_NOVA,
      texto: null,
    }),
  );
  await screen.findByLabelText("Buscar técnica");
});

it("quem não é da agência não vê o botão de criar", async () => {
  abrir();
  await screen.findByLabelText("Buscar técnica");
  expect(screen.queryByRole("button", { name: "Nova técnica" })).toBeNull();
});
