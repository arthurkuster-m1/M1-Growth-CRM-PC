// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, expect, it, vi } from "vitest";

const get = vi.fn();
vi.mock("@/lib/api/client", () => ({ apiClient: { get: (...a: unknown[]) => get(...a) } }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { ImportarTexto } from "./ImportarDeTexto";
import { PromptDaPagina } from "./PromptDaPagina";

const aoImportar = vi.fn();
function Tela({ chave, titulo }: { chave: string; titulo: string }) {
  const [importando, setImportando] = useState(false);
  return (
    <>
      <PromptDaPagina chave={chave} titulo={titulo} aoTerResposta={() => setImportando(true)} />
      <ImportarTexto
        aberto={importando}
        aoMudarAberto={setImportando}
        quantos={0}
        limite={100}
        novoId={() => Math.random().toString(36).slice(2, 10)}
        emTexto={() => ({ texto: "", ignorados: 0 })}
        aoImportar={aoImportar}
      />
    </>
  );
}
function montar(chave: string, titulo = "Página") {
  const user = userEvent.setup();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Tela chave={chave} titulo={titulo} />
    </QueryClientProvider>,
  );
  return user;
}
const copiado = () => navigator.clipboard.readText();

beforeEach(() => {
  get.mockReset();
  aoImportar.mockReset();
  get.mockResolvedValue({ data: { markdown: "DOSSIÊ DA CLÍNICA", empresa: "Clínica" } });
});

it("só lê o dossiê ao abrir; copia o prompt da página com o dossiê e o molde", async () => {
  const user = montar("planejamento-empresarial");
  expect(get).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Prompt para a IA" }));
  await user.click(await screen.findByRole("button", { name: "Copiar prompt" }));
  const texto = await copiado();
  expect(texto).toContain("PLANEJAMENTO EMPRESARIAL");
  expect(texto).toContain("DOSSIÊ DA CLÍNICA");
  expect(texto).toContain("::: calculadora");
});

it("o nome que a pessoa deu à página do concorrente já vai no pedido; o de fábrica, não", async () => {
  const user = montar("analise-de-concorrencia--concorrente-abcd12", "Clínica Rival");
  await user.click(screen.getByRole("button", { name: "Prompt para a IA" }));
  expect(screen.getByLabelText(/Qual concorrente/)).toHaveValue("Clínica Rival");
  await user.click(await screen.findByRole("button", { name: "Copiar prompt" }));
  expect(await copiado()).toContain("PEDIDO DESTA PÁGINA: Clínica Rival");
});

it("na página-mãe, escolhe entre os das subpáginas e avisa onde o texto entra", async () => {
  const user = montar("estudo-de-persona", "Estudo de persona");
  await user.click(screen.getByRole("button", { name: "Prompt para a IA" }));
  await user.selectOptions(screen.getByLabelText("O que você quer gerar"), "arvore-de-situacoes");
  expect(screen.getByText(/O resultado é de uma subpágina/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Colar a resposta" })).toBeNull();
  await user.click(await screen.findByRole("button", { name: "Copiar prompt" }));
  expect(await copiado()).toContain("ÁRVORE DE SITUAÇÕES");
});

it("se o dossiê não vem, avisa e deixa tentar de novo", async () => {
  get.mockRejectedValueOnce(new Error("caiu"));
  const user = montar("mapeamento-do-funil");
  await user.click(screen.getByRole("button", { name: "Prompt para a IA" }));
  await user.click(await screen.findByRole("button", { name: "Tentar de novo" }));
  await waitFor(() => expect(screen.getByRole("button", { name: "Copiar prompt" })).toBeEnabled());
});

it("Colar a resposta abre o importar, que aceita o bloco de código da IA", async () => {
  const user = montar("mapeamento-do-funil");
  await user.click(screen.getByRole("button", { name: "Prompt para a IA" }));
  await user.click(screen.getByRole("button", { name: "Colar a resposta" }));
  await user.click(await screen.findByLabelText("Texto estruturado da página"));
  await user.paste("Pronto!\n```\n# Onde estamos hoje\nClínica de bairro.\n```");
  await user.click(screen.getByRole("button", { name: "Importar" }));
  expect(aoImportar.mock.calls[0]![0]).toHaveLength(2);
});

it("resposta com erro: copia o recado para a IA corrigir", async () => {
  const user = montar("mapeamento-do-funil");
  await user.click(screen.getByRole("button", { name: "Importar de texto" }));
  await user.click(await screen.findByLabelText("Texto estruturado da página"));
  await user.paste("::: matriz swot\nForças | x\n:::");
  await user.click(screen.getByRole("button", { name: "Copiar os erros para a IA corrigir" }));
  expect(await copiado()).toContain("a matriz precisa de 4 linhas");
});
