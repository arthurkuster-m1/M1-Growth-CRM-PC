// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, expect, it, vi } from "vitest";

const dossie = vi.fn();
const put = vi.fn();
let agencia = { disponivel: true, podeEditar: true, editados: {} as Record<string, string> };
vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (url: string) =>
      url.endsWith("/guia/prompts") ? Promise.resolve({ data: agencia }) : dossie(url),
    put: (...a: unknown[]) => put(...a),
  },
}));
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
  dossie.mockReset();
  put.mockReset();
  put.mockResolvedValue({ data: {} });
  agencia = { disponivel: true, podeEditar: true, editados: {} };
  aoImportar.mockReset();
  dossie.mockResolvedValue({ data: { markdown: "DOSSIÊ DA CLÍNICA", empresa: "Clínica" } });
});

it("só lê o dossiê ao abrir; copia o prompt da página com o dossiê e o molde", async () => {
  const user = montar("planejamento-empresarial");
  expect(dossie).not.toHaveBeenCalled();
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
  dossie.mockRejectedValueOnce(new Error("caiu"));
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

it("a agência edita o prompt: salva o texto, e a cópia já sai com ele", async () => {
  const user = montar("mapeamento-do-funil");
  await user.click(screen.getByRole("button", { name: "Prompt para a IA" }));
  await user.click(await screen.findByRole("button", { name: "Editar prompt" }));
  const campo = screen.getByLabelText("Texto do prompt");
  expect((campo as HTMLTextAreaElement).value).toContain("MAPEAMENTO DO FUNIL ATUAL");
  const meu = "Meu jeito de mapear o funil, com as etapas da agência.";
  await user.clear(campo);
  await user.click(campo);
  await user.paste(meu);
  agencia = { ...agencia, editados: { "mapeamento-do-funil": meu } };
  await user.click(screen.getByRole("button", { name: "Salvar prompt" }));
  expect(put).toHaveBeenCalledWith("/api/v1/admin/guia/prompts", {
    id: "mapeamento-do-funil",
    texto: meu,
  });
  await user.click(await screen.findByRole("button", { name: "Copiar prompt" }));
  const texto = await copiado();
  expect(texto.startsWith(meu)).toBe(true);
  expect(texto).toContain("MOLDE DA PÁGINA");
  expect(texto).toContain("DOSSIÊ DA CLÍNICA");
});

it("voltar ao texto padrão salva como padrão (null)", async () => {
  agencia.editados = { "mapeamento-do-funil": "Um texto da agência, com mais de quarenta letras." };
  const user = montar("mapeamento-do-funil");
  await user.click(screen.getByRole("button", { name: "Prompt para a IA" }));
  await user.click(await screen.findByRole("button", { name: /já editado/ }));
  await user.click(screen.getByRole("button", { name: "Usar o texto padrão" }));
  await user.click(screen.getByRole("button", { name: "Salvar prompt" }));
  expect(put.mock.calls[0]![1]).toEqual({ id: "mapeamento-do-funil", texto: null });
});

it("quem não é da agência copia, mas não vê o botão de editar", async () => {
  agencia.podeEditar = false;
  const user = montar("mapeamento-do-funil");
  await user.click(screen.getByRole("button", { name: "Prompt para a IA" }));
  await screen.findByRole("button", { name: "Copiar prompt" });
  await waitFor(() => expect(screen.getByRole("button", { name: "Copiar prompt" })).toBeEnabled());
  expect(screen.queryByRole("button", { name: /Editar prompt/ })).toBeNull();
});

it("fechar a janela no meio da edição não perde o que foi escrito", async () => {
  const user = montar("mapeamento-do-funil");
  await user.click(screen.getByRole("button", { name: "Prompt para a IA" }));
  await user.click(await screen.findByRole("button", { name: "Editar prompt" }));
  await user.type(screen.getByLabelText("Texto do prompt"), "RASCUNHO MEU");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByLabelText("Texto do prompt")).toBeNull());
  await user.click(screen.getByRole("button", { name: "Prompt para a IA" }));
  expect((screen.getByLabelText("Texto do prompt") as HTMLTextAreaElement).value).toContain(
    "RASCUNHO MEU",
  );
});
