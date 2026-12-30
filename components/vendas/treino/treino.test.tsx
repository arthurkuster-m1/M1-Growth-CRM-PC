import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { montarBanco } from "@/lib/vendas/banco";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { BancoDeObjecoes } from "./BancoDeObjecoes";
import { PuxarDoBanco } from "./PuxarDoBanco";
import { TreinarRoteiro } from "./TreinarRoteiro";
import { Treino } from "./Treino";

const banco = (extra: object = {}) => ({
  itens: montarBanco({
    linhas: [],
    ofertas: [],
    ouvidas: [{ id: "c1", tipo: "tempo", frase: "Só depois das férias" }],
  }).itens,
  escondidas: [],
  ofertas: [],
  podeEditar: true,
  semBanco: false,
  ...extra,
});
const abrir = (no: ReactNode) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {no}
    </QueryClientProvider>,
  );
let doBanco = banco();
let semBanco = false;
beforeEach(() => {
  localStorage.clear();
  doBanco = banco();
  semBanco = false;
  api.get.mockReset().mockImplementation(async (url: string) => ({
    data: url.endsWith("/objecoes")
      ? doBanco
      : { respostas: [], situacoes: [], semBanco, editadas: {}, feitas: [] },
  }));
  api.post.mockReset().mockResolvedValue({ data: { chave: "minha:1" } });
});

describe("banco de objeções", () => {
  it("a que espera resposta vem antes, e o gerente a responde", async () => {
    abrir(<BancoDeObjecoes />);
    await screen.findByText("Esperando você");
    fireEvent.click(screen.getByRole("button", { name: /Só depois das férias/ }));
    fireEvent.click(screen.getByRole("button", { name: "Escrever a resposta" }));
    const janela = screen.getByRole("dialog");
    fireEvent.change(within(janela).getByLabelText("O que responder?"), {
      target: { value: "Combinado, qual data?" },
    });
    fireEvent.click(within(janela).getByRole("button", { name: "Salvar objeção" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/api/v1/treino-de-vendas/objecoes",
        expect.objectContaining({
          acao: "salvar",
          chave: "validacao:c1",
          resposta: "Combinado, qual data?",
        }),
      ),
    );
  });
  it("vendedor sugere, mas não edita", async () => {
    doBanco = banco({ podeEditar: false });
    abrir(<BancoDeObjecoes />);
    await screen.findByRole("button", { name: "Sugerir objeção" });
    fireEvent.click(screen.getByRole("button", { name: /Está caro/ }));
    expect(screen.getByRole("button", { name: "Copiar resposta" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Editar" })).toBeNull();
  });
  it("sem a atualização do banco mostra a base e avisa, sem botão que falharia", async () => {
    doBanco = banco({ semBanco: true });
    abrir(<BancoDeObjecoes />);
    expect((await screen.findByRole("status")).textContent).toContain("0748");
    expect(screen.queryByRole("button", { name: "Nova objeção" })).toBeNull();
  });
});

const jogo = async (lista: string, nome: RegExp) =>
  within(await screen.findByRole("list", { name: lista })).findByRole("button", { name: nome });

describe("os jogos", () => {
  it("cartões: vira, avalia e guarda cada resposta", async () => {
    abrir(<Treino />);
    fireEvent.click(await jogo("Jogos das objeções", /^Cartões/));
    for (let i = 0; i < 10; i++) {
      fireEvent.click(screen.getByRole("button", { name: "Virar o cartão" }));
      fireEvent.click(screen.getByRole("button", { name: i === 0 ? "Não sabia" : "Sabia" }));
    }
    expect(screen.getByRole("heading", { name: "9 de 10" })).toBeTruthy();
    expect(api.post).toHaveBeenCalledTimes(10);
    fireEvent.click(screen.getByRole("button", { name: "Treinar as que faltaram" }));
    expect(screen.getByText("1 de 1")).toBeTruthy();
  });
  it("múltipla escolha: explica as quatro e segue; sem o banco, nada é enviado", async () => {
    semBanco = true;
    abrir(<Treino />);
    fireEvent.click(await jogo("Jogos das objeções", /^Múltipla escolha/));
    const opcoes = within(screen.getByRole("list")).getAllByRole("button");
    expect(opcoes).toHaveLength(4);
    fireEvent.click(opcoes[0]!);
    expect(screen.getByRole("status").textContent).toMatch(/Isso mesmo|Ainda não/);
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(screen.getByText("2 de 10")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });
  it("métodos: escolhe um só, joga em cartões e guarda sem marcar lição", async () => {
    abrir(<Treino />);
    const cartoes = await jogo("Jogos dos métodos", /^Cartões/);
    expect(cartoes.textContent).toContain("de 200 exemplos");
    fireEvent.click(screen.getByRole("button", { name: "Challenger" }));
    await waitFor(() => expect(cartoes.textContent).toContain("de 30 exemplos"));
    fireEvent.click(cartoes);
    expect(screen.getByText(/^Challenger · /)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Virar o cartão" }));
    screen.getByText("Por que funciona");
    fireEvent.click(screen.getByRole("button", { name: "Sabia" }));
    expect(api.post).toHaveBeenCalledWith("/api/v1/treino-de-vendas/respostas", {
      jogo: "cartoes",
      item: expect.stringMatching(/^(exemplo|licao):vendas-challenger-/),
      tipo: null,
      resultado: 2,
    });
  });
});

describe("treinar roteiro", () => {
  const etapas = [
    { titulo: "Abertura", falas: ["Oi, [nome], tudo bem?"] },
    { titulo: "Motivo", falas: ["O que fez você marcar?"] },
  ];
  const apagadas = () => screen.queryAllByRole("button", { name: "Palavra apagada: espiar" });
  it("apaga uma palavra por toque, volta, continua de onde parou e termina", () => {
    const tela = abrir(<TreinarRoteiro id="t1" etapas={etapas} aoSair={() => {}} />);
    const apagar = () =>
      fireEvent.click(screen.getByRole("button", { name: "Li tudo, apagar uma palavra" }));
    apagar();
    apagar();
    expect(apagadas()).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect(apagadas()).toHaveLength(1);
    apagar();
    tela.unmount();
    abrir(<TreinarRoteiro id="t1" etapas={etapas} aoSair={() => {}} />);
    expect(screen.getByRole("status").textContent).toContain("2 de 8");
    for (let i = 0; i < 6; i++) apagar();
    expect(apagadas()).toHaveLength(8);
    expect(screen.getByText(/Não sobrou nenhuma/)).toBeTruthy();
    expect(screen.getByText(/\[nome\]/)).toBeTruthy();
    expect(api.post).toHaveBeenCalledTimes(1);
  });
  it("dá para treinar só uma parte", () => {
    abrir(<TreinarRoteiro id="t1" etapas={etapas} aoSair={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Motivo" }));
    expect(screen.getByRole("status").textContent).toContain("0 de 5");
  });
});

it("na oferta, puxa do banco a que ainda não está lá, com a resposta inteira", async () => {
  const adicionar = vi.fn();
  abrir(
    <PuxarDoBanco
      itens={[{ objecao: "Está caro", resposta: "x" }]}
      maximo={10}
      aoAdicionar={adicionar}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Puxar do banco de objeções" }));
  fireEvent.click(await screen.findByRole("button", { name: /Vou pensar e te aviso/ }));
  expect(adicionar).toHaveBeenCalledWith({
    objecao: "Vou pensar e te aviso.",
    resposta: expect.stringMatching(/^Claro, .*\?$/),
  });
  expect(screen.queryByRole("button", { name: /Está caro/ })).toBeNull();
});
