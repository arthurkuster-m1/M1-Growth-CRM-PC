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
  K11: v(1_500_000),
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
      <CaminhoDoGuia trilha={t} erro={erro} passosFeitos={new Set()} aoResponder={aoResponder} />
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
    // e as fases já aparecem, para quem quer começar antes
    expect(screen.getByRole("region", { name: "Tarefas do Guia" })).toBeInTheDocument();
  });

  it("mostra o foco, a meta combinada e a conta de hoje contra a meta", async () => {
    montar(trilha(EMPRESA));
    const foco = await screen.findByRole("region", { name: "Foco agora" });
    expect(within(foco).getByText("De hoje até a meta")).toBeInTheDocument();
    expect(within(foco).getByText("Meta: R$ 15.000 por mês")).toBeInTheDocument();
    const conta = screen.getByRole("region", { name: "A conta da meta" });
    expect(within(conta).getByLabelText("Meta de faturamento")).toHaveDisplayValue(/15\.000,00/);
    expect(
      within(conta).getByRole("button", { name: /Contatos por mês, hoje: 60/ }),
    ).toBeInTheDocument();
    expect(
      within(conta).getByRole("button", { name: /MQL que fecham, hoje: 20%/ }),
    ).toBeInTheDocument();
    // uma calculadora só
    expect(screen.queryByRole("region", { name: "Calculadora" })).not.toBeInTheDocument();
  });

  it("diz o que a empresa não mede e abre a pergunta certa", async () => {
    const user = userEvent.setup();
    montar(trilha({ C6: v("vende"), K9: v(100_000) } as RespostasDaFase0));
    const conta = await screen.findByRole("region", { name: "A conta da meta" });
    await user.click(within(conta).getByRole("button", { name: /A empresa não sabe \d+ números/ }));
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

  it("cria só as marcadas: as do caminho numa rota, as da fase na outra", async () => {
    const user = userEvent.setup();
    montar(trilha(EMPRESA));
    const tarefas = await screen.findByRole("region", { name: "Tarefas do Guia" });
    // a lista é de linhas: as caixas ficam no pop-up
    expect(within(tarefas).queryByRole("checkbox")).not.toBeInTheDocument();
    await user.click(within(tarefas).getByRole("button", { name: "Criar tarefas" }));
    const popup = await screen.findByRole("dialog", { name: "Criar as tarefas de agora" });
    const caixas = within(popup)
      .getAllByRole("checkbox", { checked: true })
      .filter((c) => !c.getAttribute("aria-label")?.startsWith("Marcar tudo"));
    await user.click(caixas[0]!);
    const total = caixas.length - 1;
    await user.click(
      within(popup).getByRole("button", { name: new RegExp(`Criar ${total} tarefa`) }),
    );
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const doPlano = api.post.mock.calls.find(([u]) => u === "/api/v1/guia/caminho/tarefas")![1];
    const daFase = api.post.mock.calls.find(([u]) => u === "/api/v1/guia/trilha/tarefas")![1];
    expect(doPlano.tarefas.length + daFase.acoes.length).toBe(total);
    expect(doPlano.tarefas.every((id: string) => id.startsWith("F2.CA."))).toBe(true);
    expect(daFase.acoes.some((id: string) => id.startsWith("F2.CA."))).toBe(false);
    expect(daFase.comecarFase).toBe(false);
    expect(Object.keys(doPlano.ajustes)).toHaveLength(doPlano.tarefas.length);
    expect(doPlano.inicio).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("tarefa que já está em Tarefas não pode ser criada de novo", async () => {
    const user = userEvent.setup();
    montar(
      trilha(EMPRESA, {
        tarefas: { "F2.CA.29": { taskId: "t1", status: "in_progress", prazo: null } },
      } as unknown as Partial<RespostaDaTrilha>),
    );
    const tarefas = await screen.findByRole("region", { name: "Tarefas do Guia" });
    const linha = within(tarefas).getByText("Em andamento").closest("li")!;
    const titulo = within(linha).getByTitle("Abrir a tarefa").querySelector("span")!.textContent!;
    await user.click(within(tarefas).getByRole("button", { name: "Criar tarefas" }));
    const popup = await screen.findByRole("dialog", { name: "Criar as tarefas de agora" });
    expect(within(popup).queryByRole("checkbox", { name: titulo })).not.toBeInTheDocument();
  });

  it("empresa zerada: hoje é zero, e a conta pede só a meta e o ticket", async () => {
    montar(trilha({ C6: v("ideia") } as RespostasDaFase0));
    const conta = await screen.findByRole("region", { name: "A conta da meta" });
    expect(
      within(conta).getByRole("button", { name: /Contatos por mês, hoje: 0/ }),
    ).toBeInTheDocument();
    expect(within(conta).getByText("Falta combinar 2 números")).toBeInTheDocument();
    expect(within(conta).getByText("Falta a meta ou o ticket")).toBeInTheDocument();
    expect(conta.textContent).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("o exemplo do Arthur: 15 mil, 1.500 por mês, 2 clientes dão 5 meses; 5 clientes, 2; e salva tudo junto", async () => {
    const user = userEvent.setup();
    api.put.mockResolvedValue({ data: {} });
    montar(trilha({ C6: v("ideia") } as RespostasDaFase0));
    const conta = await screen.findByRole("region", { name: "A conta da meta" });
    const campo = (nome: string) => within(conta).getByLabelText(nome);
    await user.type(campo("Meta de faturamento"), "15000");
    await user.type(campo("Ticket médio na meta"), "1500");
    await user.click(within(conta).getByRole("button", { name: "Todo mês" }));
    await user.type(campo("Clientes novos"), "2");
    expect(within(conta).getByText("Você chega em 5 meses")).toBeInTheDocument();
    await user.clear(campo("Clientes novos"));
    await user.type(campo("Clientes novos"), "5");
    expect(within(conta).getByText("Você chega em 2 meses")).toBeInTheDocument();
    // o caminho contrário: escolher o prazo muda o ritmo
    await user.clear(campo("Prazo em meses"));
    await user.type(campo("Prazo em meses"), "5");
    expect(campo("Clientes novos")).toHaveValue("2");
    // e a mesma venda, paga uma vez só, não promete prazo
    await user.click(within(conta).getByRole("button", { name: "Uma vez" }));
    expect(within(conta).getByText("A meta não cabe")).toBeInTheDocument();
    await user.click(within(conta).getByRole("button", { name: "Todo mês" }));
    expect(api.put).not.toHaveBeenCalled();
    await user.click(within(conta).getByRole("button", { name: "Salvar no plano" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const enviado = JSON.stringify(api.put.mock.calls[0]![1]);
    for (const x of [
      '"K11":{"valor":1500000}',
      '"K12":{"valor":2}',
      '"K13":{"valor":"mensal"}',
      '"X7":{"valor":150000}',
    ])
      expect(enviado).toContain(x);
  });

  it("mexer no que a empresa já mediu é só simulação, e Voltar desfaz", async () => {
    const user = userEvent.setup();
    montar(trilha(EMPRESA));
    const conta = await screen.findByRole("region", { name: "A conta da meta" });
    const ticket = within(conta).getByLabelText("Ticket médio na meta");
    await user.clear(ticket);
    await user.type(ticket, "1000");
    expect(within(conta).getByText(/Fica só na simulação: o ticket/)).toBeInTheDocument();
    expect(within(conta).queryByRole("button", { name: "Salvar no plano" })).toBeNull();
    await user.click(within(conta).getByRole("button", { name: "Voltar" }));
    expect(within(conta).getByLabelText("Ticket médio na meta")).toHaveDisplayValue(/500,00/);
    for (const f of [api.post, api.put, api.patch]) expect(f).not.toHaveBeenCalled();
  });
});
