import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CHAVE_DA_TRILHA } from "@/hooks/guia/useTrilhaDoGuia";
import { VAZIA, comConversa, type Validacao } from "@/lib/guia/validacao";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { ConversasDeValidacao } from "./_validacao";

const CONTATO = "11111111-1111-4111-8111-111111111111";

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue({
    data: [{ id: CONTATO, display_name: "Bruna Reis", is_anonymized: false }],
  });
  api.put.mockResolvedValue({ data: { respostas: {}, liberadoEm: null, faltando: [] } });
});

function montar(v: Validacao, props: { podeEditar?: boolean; aoSeguir?: () => void } = {}) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  qc.setQueryData(CHAVE_DA_TRILHA, { respostas: v === VAZIA ? {} : { K39: { valor: v } } });
  return render(
    <QueryClientProvider client={qc}>
      <ConversasDeValidacao validacao={v} podeEditar {...props} />
    </QueryClientProvider>,
  );
}
const vendas = (n: number) =>
  Array.from({ length: n }).reduce<Validacao>(
    (v) =>
      comConversa(v, { em: "2026-12-29", nome: "Ana", temProblema: true, resposta: "comprou" }),
    VAZIA,
  );

describe("as conversas de validação", () => {
  it("registra uma conversa ligada ao CRM, só com o primeiro nome", async () => {
    const u = userEvent.setup();
    montar(VAZIA);
    expect(screen.getByRole("status")).toHaveTextContent("Faltam 10 conversas");
    await u.click(screen.getByRole("button", { name: "Registrar conversa" }));
    const janela = screen.getByRole("dialog");
    expect(within(janela).getByRole("button", { name: "Diga com quem foi" })).toBeDisabled();
    await u.type(within(janela).getByLabelText("Com quem foi?"), "Bru");
    await u.click(await within(janela).findByRole("button", { name: /Bruna Reis/ }));
    await u.click(within(janela).getByRole("button", { name: "Sim" }));
    await u.type(within(janela).getByLabelText("Como ela descreveu o problema?"), "Demoro");
    await u.click(within(janela).getByRole("button", { name: "Não quis" }));
    await u.click(within(janela).getByRole("button", { name: "Preço" }));
    await u.click(within(janela).getByRole("button", { name: "Salvar conversa" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    const [, corpo] = api.put.mock.calls[0]!;
    expect(corpo.respostas.K39.valor.conversas).toEqual([
      {
        id: "c1",
        rodada: 1,
        em: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        nome: "Bruna",
        contatoId: CONTATO,
        temProblema: true,
        frase: "Demoro",
        resposta: "nao",
        objecao: "preco",
      },
    ]);
  });

  it("se não salvar, a janela continua aberta com o que foi escrito", async () => {
    const u = userEvent.setup();
    api.put.mockRejectedValue(new Error("sem internet"));
    montar(VAZIA);
    await u.click(screen.getByRole("button", { name: "Registrar conversa" }));
    await u.type(screen.getByLabelText("Com quem foi?"), "Caio");
    await u.click(screen.getByRole("button", { name: "Não" }));
    await u.click(screen.getByRole("button", { name: "Salvar conversa" }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(await screen.findByRole("button", { name: "Salvar conversa" })).toBeEnabled();
    expect(screen.getByLabelText("Com quem foi?")).toHaveValue("Caio");
  });

  it("oferta aprovada: segue o plano", async () => {
    const aoSeguir = vi.fn();
    montar(vendas(3), { aoSeguir });
    expect(screen.getByRole("status")).toHaveTextContent("Oferta aprovada");
    await userEvent.click(screen.getByRole("button", { name: "Seguir para os contatos" }));
    expect(aoSeguir).toHaveBeenCalledOnce();
  });

  it("a rodada nova guarda o que mudou", async () => {
    const u = userEvent.setup();
    montar(vendas(1));
    await u.click(screen.getByRole("button", { name: "Abrir nova rodada" }));
    await u.type(screen.getByLabelText("O que mudou na oferta?"), "garantia de 7 dias");
    await u.click(screen.getByRole("button", { name: "Abrir rodada" }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(api.put.mock.calls[0]![1].respostas.K39.valor.mudancas).toEqual(["garantia de 7 dias"]);
  });

  it("sem permissão, só mostra", () => {
    montar(vendas(1), { podeEditar: false });
    expect(screen.queryByRole("button")).toBeNull();
  });
});
