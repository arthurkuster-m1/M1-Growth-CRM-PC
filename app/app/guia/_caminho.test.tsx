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
    expect(within(conta).getByLabelText("Meta por mês")).toHaveDisplayValue(/15\.000,00/);
    expect(within(conta).getByLabelText("Contatos por mês, hoje")).toHaveValue("60");
    expect(within(conta).getByLabelText("Clientes novos por mês, hoje")).toHaveValue("12");
    // uma calculadora só
    expect(screen.queryByRole("region", { name: "Calculadora" })).not.toBeInTheDocument();
  });

  it("diz o que a empresa não mede e abre a pergunta certa", async () => {
    const user = userEvent.setup();
    montar(trilha({ C6: v("vende"), K9: v(100_000) } as RespostasDaFase0));
    const foco = await screen.findByRole("region", { name: "Foco agora" });
    await user.click(within(foco).getByRole("button", { name: /^Informar/ }));
    expect(await screen.findByRole("dialog", { name: "Informar um número" })).toBeInTheDocument();
  });

  it("edita o foco: escolhe outro, dá nome e grava tudo de uma vez", async () => {
    const user = userEvent.setup();
    montar(trilha(EMPRESA));
    await user.click(await screen.findByRole("button", { name: "Editar o foco agora" }));
    const janela = within(screen.getByRole("dialog", { name: "Editar o foco" }));
    await user.type(janela.getByLabelText("Nome do foco"), "Lotar a agenda");
    await user.type(janela.getByLabelText("Por que este é o foco"), "Combinado na reunião.");
    await user.click(janela.getByRole("button", { name: "Salvar foco" }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
        respostas: {
          K38: { valor: { foco: { titulo: "Lotar a agenda", texto: "Combinado na reunião." } } },
          K30: null,
        },
      }),
    );
  });

  it("enquanto falta o preparo, o cartão do foco diz o que vem antes", async () => {
    montar(trilha(EMPRESA));
    const foco = await screen.findByRole("region", { name: "Foco agora" });
    expect(within(foco).getByText(/fazer o onboarding/)).toBeInTheDocument();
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
    expect(within(conta).getByLabelText("Contatos por mês, hoje")).toHaveValue("0");
    expect(within(conta).getByText("Ainda não é a meta oficial")).toBeInTheDocument();
    expect(within(conta).getByText("Falta a meta ou o ticket")).toBeInTheDocument();
    expect(conta.textContent).not.toMatch(/NaN|Infinity|undefined/);
  });

  it("o exemplo do Arthur: contrato de 6 meses, 2 por mês; simula, compara e salva a meta oficial", async () => {
    const user = userEvent.setup();
    api.put.mockResolvedValue({ data: {} });
    montar(trilha({ C6: v("ideia") } as RespostasDaFase0));
    const conta = await screen.findByRole("region", { name: "A conta da meta" });
    const campo = (nome: string) => within(conta).getByLabelText(nome);
    const escrever = async (nome: string, valor: string) => {
      await user.clear(campo(nome));
      await user.type(campo(nome), valor);
    };
    await user.type(campo("Meta por mês"), "15000");
    await user.type(campo("Ticket médio"), "1500");
    await user.click(within(conta).getByRole("button", { name: "Mensal" }));
    await user.type(campo("Fica quantos meses"), "6");
    await user.type(campo("Novos por mês"), "2");
    expect(within(conta).getByText("Você chega em 5 meses")).toBeInTheDocument();
    expect(within(conta).getByText(/A meta pede 10 clientes ativos/)).toBeInTheDocument();
    // com 1 por mês, saem tantos quanto entram antes da meta
    await escrever("Novos por mês", "1");
    expect(within(conta).getByText("A meta não se sustenta")).toBeInTheDocument();
    await escrever("Novos por mês", "5");
    expect(within(conta).getByText("Você chega em 2 meses")).toBeInTheDocument();
    // o caminho contrário: escolher o prazo muda o ritmo
    await escrever("Prazo em meses", "5");
    expect(campo("Novos por mês")).toHaveValue("2");
    await escrever("Contatos por mês de prospecção ativa", "40");
    expect(within(conta).getByText("Simulação, ainda não salva")).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
    await user.click(within(conta).getByRole("button", { name: "Salvar como meta oficial" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const enviado = JSON.stringify(api.put.mock.calls[0]![1]);
    for (const x of [
      '"K11":{"valor":1500000}',
      '"K12":{"valor":2}',
      '"K13":{"valor":"mensal"}',
      '"K16":{"valor":6}',
      '"K18":{"valor":150000}',
      '"K24":{"valor":40}',
    ])
      expect(enviado).toContain(x);
  });

  it("mexer é simulação: descartar volta tudo, sem gravar nada", async () => {
    const user = userEvent.setup();
    montar(trilha(EMPRESA));
    const conta = await screen.findByRole("region", { name: "A conta da meta" });
    const ticket = within(conta).getByLabelText("Ticket médio, na meta");
    await user.clear(ticket);
    await user.type(ticket, "1000");
    // o mesmo número nos dois lugares em que ele aparece
    expect(within(conta).getByLabelText("Ticket médio")).toHaveDisplayValue(/1\.000,00/);
    await user.click(within(conta).getByRole("button", { name: "Descartar a simulação" }));
    expect(within(conta).getByLabelText("Ticket médio")).toHaveDisplayValue(/500,00/);
    for (const f of [api.post, api.put, api.patch]) expect(f).not.toHaveBeenCalled();
  });

  it("mexer enquanto a meta ainda está gravando não perde a mudança nova", async () => {
    const user = userEvent.setup();
    let terminar: (x: unknown) => void = () => undefined;
    api.put.mockImplementation(() => new Promise((ok) => (terminar = ok)));
    montar(trilha(EMPRESA));
    const conta = await screen.findByRole("region", { name: "A conta da meta" });
    const novos = within(conta).getByLabelText("Novos por mês");
    await user.clear(novos);
    await user.type(novos, "9");
    await user.click(within(conta).getByRole("button", { name: "Salvar como meta oficial" }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    const conteudo = within(conta).getByLabelText("Contatos por mês de conteúdo");
    await user.clear(conteudo);
    await user.type(conteudo, "7");
    terminar({ data: {} });
    await waitFor(() => expect(novos).toHaveValue(""));
    expect(conteudo).toHaveValue("7");
  });

  it("automático usa o CRM; à mão, dá para preencher", async () => {
    const user = userEvent.setup();
    api.get.mockImplementation(async (url: string) =>
      url.includes("/guia/")
        ? {
            data: {
              medido: {
                contatos: 80,
                vendas: 8,
                contatosDeAnuncio: 0,
                gastoCents: 0,
                ticketCents: 70_000,
              },
            },
          }
        : { data: [] },
    );
    montar(trilha(EMPRESA));
    const conta = await screen.findByRole("region", { name: "A conta da meta" });
    expect(within(conta).getByLabelText("Contatos por mês, hoje")).toHaveValue("60");
    expect(within(conta).getByText("CRM: 80")).toBeInTheDocument();
    await user.click(within(conta).getByRole("button", { name: "Calcular pelo CRM" }));
    expect(within(conta).queryByLabelText("Contatos por mês, hoje")).toBeNull();
    expect(within(conta).getByText(/O CRM ainda não tem: contatos bons/)).toBeInTheDocument();
    // o que o CRM não sabe continua podendo ser escrito
    expect(
      within(conta).getByLabelText("De 100 contatos, quantos são MQL, hoje"),
    ).toBeInTheDocument();
    await user.click(within(conta).getByRole("button", { name: "Preencher à mão" }));
    expect(within(conta).getByLabelText("Contatos por mês, hoje")).toHaveValue("60");
  });

  it("cada fonte tem a sua % de MQL e o seu custo, e a meta oficial grava os dois", async () => {
    const user = userEvent.setup();
    api.put.mockResolvedValue({ data: {} });
    montar(trilha(EMPRESA));
    const conta = await screen.findByRole("region", { name: "A conta da meta" });
    const escrever = async (nome: string, valor: string) => {
      await user.clear(within(conta).getByLabelText(nome));
      await user.type(within(conta).getByLabelText(nome), valor);
    };
    const fria = "De 100 contatos de prospecção ativa, quantos são MQL";
    expect(within(conta).getByLabelText(fria)).toHaveValue("10");
    await escrever("Contatos por mês de prospecção ativa", "18");
    const linha = within(conta).getByLabelText(fria).closest("li")!;
    expect(linha).toHaveTextContent("1,8");
    await escrever(fria, "50");
    expect(linha).toHaveTextContent(/MQL por mês9/);
    await escrever("Custo por mês de prospecção ativa", "900,00");
    expect(linha).toHaveTextContent("Cada MQL sai por R$ 100.");
    await user.click(within(conta).getByRole("button", { name: "Salvar como meta oficial" }));
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    const enviado = JSON.stringify(api.put.mock.calls[0]![1]);
    for (const x of ['"K34":{"valor":50}', '"K37":{"valor":90000}', '"K31":{"valor":50}'])
      expect(enviado).toContain(x);
  });

  it("o tempo de venda diz quando captar; o lucro e as melhorias entram na mesma simulação", async () => {
    const user = userEvent.setup();
    montar(
      trilha({
        ...EMPRESA,
        K13: v("mensal"),
        K16: v(6),
        P1: {
          valor: [
            { nome: "A", cobranca: "mensal", precoCents: 40_000, margem: 60, vendasMes: null },
            { nome: "B", cobranca: "mensal", precoCents: 60_000, margem: 40, vendasMes: null },
          ],
        },
      } as unknown as RespostasDaFase0),
    );
    const conta = await screen.findByRole("region", { name: "A conta da meta" });
    expect(within(conta).getByLabelText("Margem")).toHaveValue("48");
    expect(within(conta).getByText("Média de 2 produtos")).toBeInTheDocument();
    await user.type(within(conta).getByLabelText("Dias até fechar"), "30");
    expect(within(conta).getByText("Compram os que chegaram hoje")).toBeInTheDocument();
    expect(within(conta).getByText("Saudável")).toBeInTheDocument();
    expect(within(conta).getByText(/a mais de lucro por mês/)).toBeInTheDocument();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("mostra onde os contatos param e quem está parado; mudar o prazo grava", async () => {
    const user = userEvent.setup();
    api.put.mockResolvedValue({ data: {} });
    api.get.mockImplementation(async (url: string) =>
      url.includes("/guia/")
        ? {
            data: {
              medido: {
                contatos: 80,
                vendas: 8,
                contatosDeAnuncio: 0,
                gastoCents: 0,
                funil: {
                  contatos: 100,
                  conversas: 80,
                  respondidos: 60,
                  agendaram: 0,
                  compareceram: 0,
                  faltaram: 0,
                  propostas: 0,
                  vendas: 8,
                  minutosAteResponder: 42,
                },
                parados: {
                  nuncaCompraram: 140,
                  semComprar: { 1: 60, 2: 50, 3: 40, 6: 30, 12: 20, 24: 10 },
                  propostas: 0,
                  propostasCents: 0,
                },
              },
            },
          }
        : { data: [] },
    );
    montar(trilha(EMPRESA));
    const crm = within(await screen.findByRole("region", { name: "O que o CRM mostra" }));
    expect(crm.getByText("75% de quem escreveu")).toBeInTheDocument();
    expect(crm.getByText("42 min")).toBeInTheDocument();
    expect(crm.getByText("140")).toBeInTheDocument();
    await user.selectOptions(crm.getByLabelText("Clientes sem comprar há"), "6");
    await waitFor(() => expect(api.put).toHaveBeenCalled());
    expect(JSON.stringify(api.put.mock.calls[0]![1])).toContain('"K29":{"valor":6}');
  });
});
