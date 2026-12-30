import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import { montarBanco } from "@/lib/vendas/banco";
import { SITUACOES, itemDaSituacao } from "@/lib/vendas/situacoes";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { Equipe } from "./Equipe";
import { Treino } from "./Treino";

const alvo = SITUACOES[0]!;
let painel: object;
const abrir = (no: ReactNode) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      {no}
    </QueryClientProvider>,
  );
beforeEach(() => {
  api.get.mockReset().mockImplementation(async (url: string) => ({
    data: url.endsWith("/objecoes")
      ? { itens: montarBanco({ linhas: [], ofertas: [], ouvidas: [] }).itens, ofertas: [] }
      : url.endsWith("/equipe")
        ? painel
        : {
            // A que a pessoa errou é a primeira a aparecer.
            respostas: [
              {
                jogo: "situacoes",
                item: itemDaSituacao(alvo.id),
                tipo: null,
                resultado: 0,
                em: new Date().toISOString(),
              },
            ],
            semBanco: false,
          },
  }));
  api.post.mockReset().mockResolvedValue({ data: {} });
});

const escolher = (texto: string) =>
  fireEvent.click(screen.getByRole("button", { name: (n) => n.startsWith(texto) }));

it("errar mostra a reação e o porquê, a conversa segue pelo melhor caminho, e guarda uma vez", async () => {
  abrir(<Treino />);
  fireEvent.click(await screen.findByRole("button", { name: /^Situações/ }));
  screen.getByRole("heading", { name: alvo.titulo });
  const [m1, m2, m3] = alvo.momentos;
  escolher(m1.erradas[0].texto);
  screen.getByText(m1.erradas[0].reacao!);
  screen.getByText(m1.certa.porque);
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
  // O que a pessoa certa teria dito, e a resposta do cliente.
  screen.getByText(m1.certa.texto);
  screen.getByText(m1.certa.reacao!);
  escolher(m2.certa.texto);
  fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
  expect(api.post).not.toHaveBeenCalled();
  escolher(m3.certa.texto);
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(api.post).toHaveBeenCalledWith("/api/v1/treino-de-vendas/respostas", {
    jogo: "situacoes",
    item: itemDaSituacao(alvo.id),
    tipo: null,
    resultado: 1,
  });
  fireEvent.click(screen.getByRole("button", { name: "Ver como termina" }));
  screen.getByRole("heading", { name: "2 de 3 decisões" });
  screen.getByText(alvo.desfecho);
  expect(screen.getByRole("link", { name: /Rever a lição/ }).getAttribute("href")).toBe(
    `/app/vendas/metodos?licao=${alvo.licao}`,
  );
  fireEvent.click(screen.getByRole("button", { name: "Próxima situação" }));
  expect(screen.queryByRole("heading", { name: alvo.titulo })).toBeNull();
  screen.getByText("Decisão 1 de 3");
});

it("o painel diz quem está parado, quem melhorou e onde a equipe erra", async () => {
  painel = {
    pessoas: [
      {
        id: "1",
        nome: "Ana",
        parado: 0,
        dias: 6,
        respostas: 60,
        acerto: 82,
        evolucao: 14,
        licoes: 7,
        fraco: null,
      },
      {
        id: "2",
        nome: "Bia",
        parado: null,
        dias: 0,
        respostas: 0,
        acerto: null,
        evolucao: null,
        licoes: 0,
        fraco: null,
      },
    ],
    naSemana: 1,
    acerto: 82,
    porTipo: [{ tipo: "preco", acerto: 60, respostas: 20 }],
    maisErradas: [{ objecao: "Está caro.", erros: 5, respostas: 9 }],
    totalDeLicoes: 10,
    semBanco: false,
  };
  abrir(<Equipe />);
  await screen.findByText("Treinou hoje · 60 respostas");
  screen.getByText("Sem treino há mais de 60 dias");
  screen.getByText("subiu 14");
  screen.getByText("1 de 2");
  screen.getByText("5 erros em 9");
  expect(screen.getAllByText("Preço")).toHaveLength(2);
});
