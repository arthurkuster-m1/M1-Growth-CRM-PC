import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RespostaDaTrilha } from "@/hooks/guia/useTrilhaDoGuia";
import type { RespostasDaFase0 } from "@/lib/guia/onboarding";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/app/guia",
  useSearchParams: () => new URLSearchParams(),
}));

import { CaminhoDoGuia } from "./_caminho";

// O jsdom não tem `matchMedia` (a escolha de status o consulta para saber se é celular).
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
})) as unknown as typeof window.matchMedia;

const v = (valor: string | number | boolean | string[]) => ({ valor });

const EMPRESA = {
  C6: v("vende"),
  G0a: v(11),
  G0b: v(12),
  G0c: v(13),
  G6: v(50_000),
  K5: v(4_500_000),
  K6: v(20),
  K7: v(2_500),
  K9: v(100_000),
  D3b: v("minutos"),
} as RespostasDaFase0;

const trilha = (
  respostas: RespostasDaFase0,
  extra: Partial<RespostaDaTrilha> = {},
): RespostaDaTrilha =>
  ({
    disponivel: true,
    respostas,
    liberadoEm: null,
    exigida: false,
    feitas: [],
    faltando: [],
    alvo: {},
    tarefasDisponivel: true,
    tarefas: {},
    inicios: {},
    motoresDisponivel: false,
    motores: [],
    ...extra,
  }) as unknown as RespostaDaTrilha;

const montar = (t: RespostaDaTrilha | null, erro = false) => {
  const aoResponder = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CaminhoDoGuia trilha={t} erro={erro} aoResponder={aoResponder} />
    </QueryClientProvider>,
  );
  return aoResponder;
};

describe("CaminhoDoGuia", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockImplementation(async (url: string) =>
      url.includes("/guia/")
        ? { data: { medido: { contatos: 0, vendas: 0, contatosDeAnuncio: 0, gastoCents: 0 } } }
        : { data: [] },
    );
    api.post.mockResolvedValue({ data: { criadas: [] } });
  });

  it("sem nenhuma resposta, chama para as perguntas iniciais", async () => {
    const aoResponder = montar(trilha({}));
    await userEvent.setup().click(await screen.findByRole("button", { name: /Responder agora/ }));
    expect(aoResponder).toHaveBeenCalled();
  });

  it("mostra o foco e a conta de hoje contra a meta", async () => {
    montar(trilha(EMPRESA));
    const foco = await screen.findByRole("region", { name: "Foco agora" });
    expect(within(foco).getByText("De hoje até a meta")).toBeInTheDocument();
    const conta = screen.getByRole("region", { name: "A conta" });
    expect(within(conta).getByRole("button", { name: /Contatos: 60/ })).toBeInTheDocument();
    expect(within(conta).getByRole("button", { name: /Conversão: 20%/ })).toBeInTheDocument();
  });

  it("diz o que a empresa não mede e abre a pergunta certa", async () => {
    const user = userEvent.setup();
    montar(trilha({ C6: v("vende"), K9: v(100_000) } as RespostasDaFase0));
    const conta = await screen.findByRole("region", { name: "A conta" });
    expect(within(conta).getByText(/A empresa não sabe \d+ números/)).toBeInTheDocument();
    await user.click(within(conta).getByRole("button", { name: "Informar ticket médio" }));
    expect(await screen.findByRole("dialog", { name: "Informar um número" })).toBeInTheDocument();
  });

  it("se a leitura do CRM falhar, o caminho aparece só com as respostas", async () => {
    api.get.mockRejectedValue(new Error("fora do ar"));
    montar(trilha(EMPRESA));
    expect(
      await screen.findByRole("region", { name: "Foco agora" }, { timeout: 4000 }),
    ).toBeInTheDocument();
  });

  it("se a leitura das respostas falhar, avisa em vez de carregar para sempre", () => {
    montar(null, true);
    expect(screen.getByRole("alert")).toHaveTextContent(/Não foi possível ler as respostas/);
  });

  it("cria só as tarefas marcadas, a partir da data escolhida", async () => {
    const user = userEvent.setup();
    montar(trilha(EMPRESA));
    const tarefas = await screen.findByRole("region", { name: "Tarefas do caminho" });
    // a lista é de linhas: as caixas ficam no pop-up
    expect(within(tarefas).queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(within(tarefas).getByRole("button", { name: "Criar tarefas" }));
    const popup = await screen.findByRole("dialog", { name: "Criar as tarefas do caminho" });
    const caixas = within(popup)
      .getAllByRole("checkbox", { checked: true })
      .filter((c) => !c.getAttribute("aria-label")?.startsWith("Marcar tudo"));
    await user.click(caixas[0]!);
    const total = caixas.length - 1;
    await user.click(
      within(popup).getByRole("button", { name: new RegExp(`Criar ${total} tarefa`) }),
    );
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [endereco, pedido] = api.post.mock.calls[0]!;
    expect(endereco).toBe("/api/v1/guia/caminho/tarefas");
    expect(pedido.tarefas).toHaveLength(total);
    expect(Object.keys(pedido.ajustes)).toHaveLength(total);
    expect(pedido.inicio).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("tarefa que já está em Tarefas não pode ser criada de novo", async () => {
    const user = userEvent.setup();
    montar(
      trilha(EMPRESA, {
        tarefas: { "F2.CA.29": { taskId: "t1", status: "in_progress", prazo: null } },
      } as unknown as Partial<RespostaDaTrilha>),
    );
    const tarefas = await screen.findByRole("region", { name: "Tarefas do caminho" });
    const linha = within(tarefas).getByText("Em andamento").closest("li")!;
    const titulo = within(linha).getByTitle("Abrir a tarefa").querySelector("span")!.textContent!;
    expect(within(tarefas).getByText("0 de 1")).toBeInTheDocument();
    await user.click(within(tarefas).getByRole("button", { name: "Criar tarefas" }));
    const popup = await screen.findByRole("dialog", { name: "Criar as tarefas do caminho" });
    expect(within(popup).queryByRole("checkbox", { name: titulo })).not.toBeInTheDocument();
  });

  it("a calculadora mexe no resultado sem gravar nada", async () => {
    const user = userEvent.setup();
    montar(trilha(EMPRESA));
    const calc = await screen.findByRole("region", { name: "Calculadora" });
    await user.click(within(calc).getByRole("button", { name: "Como está hoje" }));
    expect(within(calc).getByText("É o resultado de hoje.")).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
    expect(api.put).not.toHaveBeenCalled();
    expect(api.patch).not.toHaveBeenCalled();
  });
});
