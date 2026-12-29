import { render as montar, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CHAVE_DA_TRILHA, type RespostaDaTrilha } from "@/hooks/guia/useTrilhaDoGuia";

import type { PerfilGravado } from "@/lib/guia/tipos";

import { calcularCaminho } from "@/lib/guia/caminho";
import type { PlanoEditado } from "@/lib/guia/plano-editado";
import { acaoPorId } from "@/lib/guia/trilha";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  patch: vi.fn(),
  delete: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  usePathname: () => "/app/guia",
  useSearchParams: () => new URLSearchParams(),
}));

import { rotuloDoPrazo } from "./_tarefa-info";
import { TarefasDoGuia } from "./_tarefas";

// O jsdom não tem `matchMedia` (a escolha de status o consulta para saber se é celular).
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
})) as unknown as typeof window.matchMedia;

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue({ data: [] });
  api.post.mockResolvedValue({ data: { criadas: [{ acaoId: "F1.ON.07", taskId: "nova" }] } });
  api.patch.mockResolvedValue({ data: {} });
  api.put.mockResolvedValue({ data: {} });
});

/** Toda a tela precisa do cache de consultas; `trilha` nele é o que a edição direta lê e pinta. */
function render(ui: ReactElement, trilha?: RespostaDaTrilha) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  if (trilha) qc.setQueryData(CHAVE_DA_TRILHA, trilha);
  return montar(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}
/** A linha de uma ação, pelo título. */
const linha = (area: HTMLElement, titulo: RegExp) =>
  within(area).getByRole("button", { name: titulo }).closest("li")!;

const perfil: PerfilGravado = {
  nicho: "clinica",
  modelos: ["agendamento"],
  jaTemOferta: false,
  objetivo: null,
  ticketMedioCents: null,
  metaLeadsMes: null,
  siteUrl: null,
  instagramUrl: null,
  googleNegocioUrl: null,
};

const trilhaVazia: RespostaDaTrilha = {
  disponivel: true,
  respostas: {},
  liberadoEm: null,
  exigida: false,
  feitas: [],
  tarefasDisponivel: true,
  tarefas: {},
  inicios: {},
  motoresDisponivel: true,
  motores: [],
  faltando: [],
  alvo: {
    cacCents: null,
    vendasNecessarias: null,
    leadsNecessarios: null,
    investimentoNecessarioCents: null,
  },
};

/** A lista já numa fase, sem as respostas (só as ações da trilha). */
function VisaoDoGuia({
  trilha = trilhaVazia,
  fase = 1,
  ...resto
}: {
  trilha?: RespostaDaTrilha;
  fase?: 1 | 2 | 3;
  passosFeitos: ReadonlySet<string>;
  perfil: PerfilGravado;
  onMarcar?: (id: string, feito: boolean) => void;
}) {
  return <TarefasDoGuia caminho={null} trilha={trilha} vistaInicial={fase} {...resto} />;
}
/** Abre todas as áreas fechadas. */
async function abrirAreas(user: ReturnType<typeof userEvent.setup>) {
  for (const b of screen.queryAllByRole("button", { expanded: false }))
    if (b.closest("h3")) await user.click(b);
}

describe("TarefasDoGuia", () => {
  it("mostra 'Fazer agora' e as 3 fases, e diz o objetivo da fase", () => {
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    const etapas = within(screen.getByRole("group", { name: "Etapas" }));
    expect(etapas.getAllByRole("button")).toHaveLength(4);
    expect(etapas.getByRole("button", { name: /Estruturação/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(etapas.getByText("Fase 1 · em curso")).toBeInTheDocument();
    expect(screen.getByText(/estruturar sua empresa do zero/)).toBeInTheDocument();
  });

  it("um cartão por área; abre só a primeira por fazer, e o toque abre e fecha", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    for (const area of [
      "Onboarding",
      "Produto e Oferta",
      "Marketing",
      "Vendas",
      "Financeiro e Metas",
    ]) {
      const cartao = screen.getByRole("region", { name: area });
      expect(within(cartao).getByText(/^\d+ de \d+$/)).toBeInTheDocument();
      expect(within(cartao).queryAllByRole("list").length > 0).toBe(area === "Onboarding");
    }
    const onboarding = within(screen.getByRole("region", { name: "Onboarding" }));
    await user.click(onboarding.getByRole("button", { expanded: true, name: /Onboarding/ }));
    expect(onboarding.queryByText(/Mapear o funil atual/)).not.toBeInTheDocument();
    await user.click(onboarding.getByRole("button", { expanded: false, name: /Onboarding/ }));
    expect(onboarding.getByText(/Mapear o funil atual/)).toBeInTheDocument();
  });

  it("'Fazer agora' recorta poucos passos da fase em curso", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    await user.click(screen.getByRole("button", { name: /Fazer agora/ }));
    const linhas = screen.getAllByRole("list").flatMap((l) => within(l).getAllByRole("listitem"));
    expect(linhas.length).toBeGreaterThan(0);
    expect(linhas.length).toBeLessThanOrEqual(5);
  });

  it("abrir a tarefa mostra cada configuração com um botão que leva direto à tela do app", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    await abrirAreas(user);
    const vendas = screen.getByRole("region", { name: "Vendas" });
    await user.click(
      within(vendas).getByRole("button", { name: new RegExp(`^${acaoPorId("F1.VE.01")!.titulo}`) }),
    );
    const popup = await screen.findByRole("dialog");
    const links = within(popup)
      .getAllByRole("link")
      .map((l) => l.getAttribute("href") ?? "");
    // a agenda e os horários abrem páginas de configuração dentro do Guia
    expect(links).toContain("/app/guia/configurar/agenda");
    expect(links).toContain("/app/guia/configurar/horarios");
    // o funil abre a campanha, e quem sai do Guia volta para ele pelo "Voltar" do app
    const funil = links.find((h) => h.startsWith("/app/guia/ir/funil"));
    expect(funil).toBeTruthy();
    expect(funil).toContain("voltar=%2Fapp%2Fguia");
  });

  it("configuração já feita no app não pede para configurar de novo", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set(["P43"])} perfil={perfil} />);
    await abrirAreas(user);
    const vendas = screen.getByRole("region", { name: "Vendas" });
    await user.click(
      within(vendas).getByRole("button", { name: new RegExp(`^${acaoPorId("F1.VE.01")!.titulo}`) }),
    );
    const popup = await screen.findByRole("dialog");
    expect(within(popup).getAllByText("Feito no app").length).toBeGreaterThan(0);
  });

  it("trocar de fase troca o quadro (a Fase 2 tem os motores de aquisição)", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    await user.click(screen.getByRole("button", { name: /Fase 2/ }));
    expect(screen.getByRole("region", { name: "Motores de Aquisição" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Onboarding" })).not.toBeInTheDocument();
  });

  it("passo já detectado deixa a ação concluída, com o status travado", () => {
    const feitos = new Set(["P10", "P60"]);
    render(<VisaoDoGuia passosFeitos={feitos} perfil={perfil} />);
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    expect(within(onboarding).getAllByText("Concluído").length).toBeGreaterThanOrEqual(2);
  });

  it("cada linha mostra o prazo do plano e o status; o título abre quem faz e onde", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    const funil = linha(onboarding, /^Mapear o funil atual/);
    expect(within(funil).getByText("Dia 1")).toBeInTheDocument();
    expect(within(funil).getByText("A fazer")).toBeInTheDocument();
    await user.click(within(funil).getByRole("button", { name: /^Mapear o funil atual/ }));
    const popup = await screen.findByRole("dialog");
    expect(within(popup).getByText(/Estratégia › Mapeamento do funil/)).toBeInTheDocument();
  });

  it("a agenda só aparece nas configurações de quem fecha por reunião", async () => {
    const user = userEvent.setup();
    const abrir = async () => {
      await abrirAreas(user);
      const vendas = screen.getByRole("region", { name: "Vendas" });
      await user.click(
        within(vendas).getByRole("button", { name: /^Processo de vendas e follow-up/ }),
      );
      return within(await screen.findByRole("dialog"));
    };
    const { unmount } = render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    expect((await abrir()).getByText(/Google Agenda conectado/)).toBeInTheDocument();
    unmount();

    render(<VisaoDoGuia passosFeitos={new Set()} perfil={{ ...perfil, modelos: ["whatsapp"] }} />);
    expect((await abrir()).queryByText(/Google Agenda conectado/)).not.toBeInTheDocument();
  });
});

describe("rotuloDoPrazo", () => {
  it("fala em dias na Fase 1, dias da fase na 2 e ritmo no que se repete", () => {
    expect(rotuloDoPrazo(1, { dias: [3, 5] })).toBe("Dias 3 a 5");
    expect(rotuloDoPrazo(1, { dias: [1, 1] })).toBe("Dia 1");
    expect(rotuloDoPrazo(2, { dias: [20, 30] })).toBe("Dias 20 a 30 da fase");
    expect(rotuloDoPrazo(3, { recorrencia: "quinzenal" })).toBe("A cada 2 semanas");
    expect(rotuloDoPrazo(3, { sobDemanda: true })).toBe("Quando houver demanda");
  });
});

const tarefaLigada = (id: string, title: string) => ({
  taskId: id,
  status: "pending",
  prazo: null,
  tarefa: {
    id,
    organization_id: "o",
    title,
    due_date: null,
    start_date: null,
    priority: "medium" as const,
    status: "pending" as const,
    status_option_id: null,
    lead_id: null,
    contact_id: null,
    assigned_to: null,
    created_by: null,
    created_at: "",
    updated_at: "",
    custom_fields: {},
  },
});

const escolherStatus = async (
  user: ReturnType<typeof userEvent.setup>,
  l: HTMLElement,
  nome: string,
) => {
  await user.click(within(l).getByRole("button", { name: /^Status:/ }));
  await user.click(await screen.findByRole("button", { name: new RegExp(`^${nome}`) }));
};

describe("TarefasDoGuia: status na linha", () => {
  const tela = (trilha: RespostaDaTrilha, onMarcar = vi.fn(), passos: string[] = []) => {
    render(
      <VisaoDoGuia
        passosFeitos={new Set(passos)}
        perfil={perfil}
        trilha={trilha}
        onMarcar={onMarcar}
      />,
      trilha,
    );
    return { onMarcar, onboarding: screen.getByRole("region", { name: "Onboarding" }) };
  };

  it("concluir uma ação sem tarefa só a marca como feita", async () => {
    const user = userEvent.setup();
    const { onMarcar, onboarding } = tela(trilhaVazia);
    await escolherStatus(user, linha(onboarding, /^Analisar gargalos/), "Concluído");
    expect(onMarcar).toHaveBeenCalledWith("F1.ON.07", true);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("pôr em andamento uma ação sem tarefa cria a tarefa dela, sem começar a fase nem inventar prazo", async () => {
    const user = userEvent.setup();
    const { onboarding } = tela(trilhaVazia);
    await escolherStatus(user, linha(onboarding, /^Analisar gargalos/), "Em andamento");
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, corpo] = api.post.mock.calls[0]!;
    expect(url).toBe("/api/v1/guia/trilha/tarefas");
    expect(corpo).toMatchObject({
      acoes: ["F1.ON.07"],
      comecarFase: false,
      ajustes: { "F1.ON.07": { status: "in_progress", due_date: null } },
    });
  });

  it("com tarefa ligada, o status muda a própria tarefa", async () => {
    const user = userEvent.setup();
    const ligada = tarefaLigada("t1", "Analisar os gargalos do cliente X");
    const { onboarding } = tela({ ...trilhaVazia, tarefas: { "F1.ON.07": ligada } });
    // o título é o de Tarefas, não o do catálogo
    await escolherStatus(
      user,
      linha(onboarding, /^Analisar os gargalos do cliente X/),
      "Concluído",
    );
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith("/api/v1/tasks/t1", { status: "done" }),
    );
    expect(api.post).not.toHaveBeenCalled();
  });

  it("ação marcada à mão aparece como concluída, e reabrir tira a marca", async () => {
    const user = userEvent.setup();
    const { onMarcar, onboarding } = tela({ ...trilhaVazia, feitas: ["F1.ON.07"] });
    const l = linha(onboarding, /^Analisar gargalos/);
    expect(within(l).getByText("Concluído")).toBeInTheDocument();
    await escolherStatus(user, l, "A fazer");
    expect(onMarcar).toHaveBeenCalledWith("F1.ON.07", false);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("marcar todas as configurações conclui a ação", () => {
    // a 1ª configuração é manual; as outras (dados da empresa, equipe) são lidas do app
    const { onboarding } = tela({ ...trilhaVazia, feitas: ["F1.ON.01.c1"] }, vi.fn(), [
      "P00.2",
      "P00.4",
    ]);
    expect(
      within(linha(onboarding, /^Revisar o Raio-X/)).getByText("Concluído"),
    ).toBeInTheDocument();
  });

  it("sem a migration, tudo fica só de leitura", () => {
    const { onboarding } = tela({ ...trilhaVazia, disponivel: false });
    const l = linha(onboarding, /^Analisar gargalos/);
    expect(within(l).getByRole("button", { name: /^Status:/ })).toBeDisabled();
  });
});

describe("TarefasDoGuia: ordem", () => {
  it("segue a ordem que a pessoa deu e só mostra a alça com a migration da ordem", () => {
    const { unmount } = render(
      <VisaoDoGuia
        passosFeitos={new Set()}
        perfil={perfil}
        trilha={{ ...trilhaVazia, ordemDisponivel: true, ordem: { "F1.ON.07": -1 } }}
      />,
    );
    const lista = () => screen.getByRole("list", { name: "Tarefas de Onboarding" });
    expect(within(lista()).getAllByRole("listitem")[0]).toHaveTextContent(/Analisar gargalos/);
    expect(
      within(lista()).getAllByRole("button", { name: /^Mudar a ordem/ }).length,
    ).toBeGreaterThan(1);
    unmount();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} trilha={trilhaVazia} />);
    expect(within(lista()).queryByRole("button", { name: /^Mudar a ordem/ })).toBeNull();
  });
});

describe("TarefasDoGuia com as respostas", () => {
  it("com as respostas, a trilha vira a do cliente: sem time, o treinamento some", async () => {
    const user = userEvent.setup();
    render(
      <VisaoDoGuia
        passosFeitos={new Set()}
        perfil={perfil}
        trilha={{
          ...trilhaVazia,
          respostas: { D4: { valor: false }, D1: { valor: ["whatsapp"] } },
        }}
      />,
    );
    await abrirAreas(user);
    const vendas = screen.getByRole("region", { name: "Vendas" });
    expect(
      within(vendas).queryByRole("button", { name: /Treinamento do time/ }),
    ).not.toBeInTheDocument();
    expect(
      within(vendas).getByRole("button", { name: /^Definir quem atende/ }),
    ).toBeInTheDocument();
  });
});

describe("TarefasDoGuia com as tarefas da trilha", () => {
  it("o botão de criar tarefas só aparece com a migration das tarefas", () => {
    const { unmount } = render(
      <VisaoDoGuia passosFeitos={new Set()} perfil={perfil} trilha={trilhaVazia} />,
    );
    expect(screen.getByRole("button", { name: "Criar tarefas" })).toBeInTheDocument();
    unmount();
    render(
      <VisaoDoGuia
        passosFeitos={new Set()}
        perfil={perfil}
        trilha={{ ...trilhaVazia, tarefasDisponivel: false }}
      />,
    );
    expect(screen.queryByRole("button", { name: "Criar tarefas" })).not.toBeInTheDocument();
  });

  it("o que o app já viu começado nasce em andamento, e não volta para o início", async () => {
    const user = userEvent.setup();
    const trilha = { ...trilhaVazia, feitas: ["F1.ON.01.c1"] };
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} trilha={trilha} />, trilha);
    await user.click(screen.getByRole("button", { name: "Criar tarefas" }));
    const popup = await screen.findByRole("dialog");
    await user.click(within(popup).getByRole("button", { name: /^Criar \d+ tarefa/ }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const { ajustes } = api.post.mock.calls[0]![1];
    expect(ajustes["F1.ON.01"].status).toBe("in_progress");
    expect(ajustes["F1.ON.07"].status).toBeUndefined();
  });

  it("a linha mostra o andamento da tarefa ligada", () => {
    render(
      <VisaoDoGuia
        passosFeitos={new Set()}
        perfil={perfil}
        trilha={{
          ...trilhaVazia,
          tarefas: {
            "F1.ON.07": { ...tarefaLigada("a", "Analisar gargalos"), status: "in_progress" },
            "F1.ON.03": { taskId: "b", status: "done", prazo: "2026-12-01" },
          },
        }}
      />,
    );
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    expect(
      within(linha(onboarding, /^Analisar gargalos/)).getByText("Em andamento"),
    ).toBeInTheDocument();
    expect(
      within(linha(onboarding, /^Mapear o funil atual/)).getByText("Concluído"),
    ).toBeInTheDocument();
  });
});

describe("TarefasDoGuia com motores ligados", () => {
  const ligado = (motorId: string) => ({
    motorId,
    responsavelId: "11111111-1111-4111-8111-111111111111",
    meta: "meta",
    verbaTesteCents: null,
    janelaDias: 30,
  });

  it("os motores ligados definem quais ações da Fase 2 aparecem", async () => {
    const user = userEvent.setup();
    render(
      <VisaoDoGuia
        passosFeitos={new Set()}
        perfil={perfil}
        trilha={{ ...trilhaVazia, motores: [ligado("fria")] }}
      />,
    );
    await user.click(screen.getByRole("button", { name: /Fase 2/ }));
    await abrirAreas(user);
    const motores = screen.getByRole("region", { name: "Motores de Aquisição" });
    expect(
      within(motores).getByRole("button", { name: /^Desenvolver a estrutura de prospecção/ }),
    ).toBeInTheDocument();
    expect(
      within(motores).queryByRole("button", { name: /^Desenvolver landing pages e formulários/ }),
    ).not.toBeInTheDocument();
  });

  it("os motores ficam nas fases 2 e 3, recolhidos até alguém abrir", async () => {
    const user = userEvent.setup();
    render(
      <TarefasDoGuia
        caminho={null}
        trilha={trilhaVazia}
        perfil={perfil}
        passosFeitos={new Set()}
      />,
    );
    const nome = /De onde vêm os contatos/;
    expect(screen.queryByRole("button", { name: nome })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Fase 2/ }));
    expect(screen.queryByRole("region", { name: "Motores de aquisição" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: nome }));
    expect(screen.getByRole("region", { name: "Motores de aquisição" })).toBeInTheDocument();
  });
});

describe("TarefasDoGuia: a semana", () => {
  const respostas = {
    C6: { valor: "vende" },
    G0a: { valor: 12 },
    G0b: { valor: 12 },
    G0c: { valor: 12 },
    G6: { valor: 50_000 },
    K11: { valor: 1_500_000 },
    K9: { valor: 100_000 },
  };
  const montarSemana = (aoSalvarPlano = vi.fn(), K38?: PlanoEditado) => {
    const r = { ...respostas, ...(K38 ? { K38: { valor: K38 } } : {}) };
    render(
      <TarefasDoGuia
        caminho={calcularCaminho(r)}
        trilha={{ ...trilhaVazia, respostas: r }}
        perfil={perfil}
        passosFeitos={new Set()}
        aoSalvarPlano={aoSalvarPlano}
      />,
    );
    return aoSalvarPlano;
  };

  it("começa pelo onboarding, com os acessos; vender só vem depois dos estudos e da oferta", () => {
    montarSemana();
    const foco = within(screen.getByRole("region", { name: "Foco da semana" }));
    expect(foco.getByRole("heading", { name: "Fazer o onboarding" })).toBeInTheDocument();
    expect(foco.getByText(/Business Manager/)).toBeInTheDocument();
    const depois = within(screen.getByRole("region", { name: "Depois do foco" }));
    expect(
      depois
        .getAllByRole("region")
        .slice(0, 3)
        .map((r) => r.getAttribute("aria-label")),
    ).toEqual([
      "Analisar os gargalos e fazer os estudos",
      "Definir e criar a oferta",
      "Subir a campanha",
    ]);
  });

  it("o que vem depois fica recolhido, e dá para trazer para a frente", async () => {
    const user = userEvent.setup();
    const salvar = montarSemana();
    const nome = "Chamar conhecidos e pedir indicação";
    const depois = within(screen.getByRole("region", { name: nome }));
    expect(depois.queryByRole("list")).not.toBeInTheDocument();
    await user.click(depois.getByRole("button", { expanded: false }));
    await user.click(depois.getByRole("button", { name: "Fazer primeiro" }));
    const { ordem } = salvar.mock.calls[0]![0] as PlanoEditado;
    expect(ordem!.slice(0, 2)).toEqual(["conhecidos", "onboarding"]);
  });

  it("edita o foco da semana: nome, tarefa nova e tarefa tirada", async () => {
    const user = userEvent.setup();
    const salvar = montarSemana();
    await user.click(screen.getByRole("button", { name: "Editar o foco da semana" }));
    const janela = within(screen.getByRole("dialog", { name: "Editar o plano" }));
    const nome = janela.getByLabelText("Nome da etapa");
    await user.clear(nome);
    await user.type(nome, "Reunião de kickoff");
    await user.click(janela.getByRole("button", { name: "Acrescentar tarefa" }));
    await user.type(janela.getByLabelText("Título da tarefa"), "Assinar o contrato");
    await user.click(janela.getByRole("button", { name: /^Tirar: Revisar o Raio-X/ }));
    await user.click(janela.getByRole("button", { name: "Salvar plano" }));
    expect(salvar).toHaveBeenCalledWith({
      etapas: { onboarding: { titulo: "Reunião de kickoff" } },
      minhas: [{ id: "F2.EU.01", etapa: "onboarding", titulo: "Assinar o contrato" }],
      tiradas: ["F1.ON.01"],
    });
  });

  it("muda a ordem, tira uma etapa e cria outra, que precisa de nome", async () => {
    const user = userEvent.setup();
    const salvar = montarSemana();
    await user.click(screen.getByRole("button", { name: "Editar plano" }));
    const janela = within(screen.getByRole("dialog", { name: "Editar o plano" }));
    await user.click(janela.getByRole("button", { name: "Subir: Definir e criar a oferta" }));
    await user.click(janela.getByRole("button", { name: /^\d+Fazer o onboarding/ }));
    await user.click(janela.getByRole("button", { name: "Tirar do plano" }));
    await user.click(janela.getByRole("button", { name: "Acrescentar etapa" }));
    expect(janela.getByRole("button", { name: "Dê nome a todas as etapas" })).toBeDisabled();
    await user.type(janela.getByLabelText("Nome da etapa"), "Evento de lançamento");
    await user.click(janela.getByRole("button", { name: "Salvar plano" }));
    const p = salvar.mock.calls[0]![0] as PlanoEditado;
    expect(p.ordem!.slice(0, 3)).toEqual(["criar-oferta", "estudos", "anuncios"]);
    expect(p.etapas).toEqual({
      onboarding: { fora: true },
      "meu-1": { titulo: "Evento de lançamento" },
    });
  });

  it("o plano guardado aparece na tela, e volta ao do app com um toque", async () => {
    const user = userEvent.setup();
    const salvar = montarSemana(vi.fn(), {
      ordem: ["meu-1"],
      etapas: { "meu-1": { titulo: "Evento de lançamento", porque: "Data marcada." } },
      minhas: [{ id: "F2.EU.01", etapa: "meu-1", titulo: "Reservar o espaço" }],
      tiradas: ["F2.CA.30"],
    });
    const foco = within(screen.getByRole("region", { name: "Foco da semana" }));
    expect(foco.getByRole("heading", { name: "Evento de lançamento" })).toBeInTheDocument();
    expect(foco.getByText("Reservar o espaço")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Editar plano" }));
    const janela = within(screen.getByRole("dialog", { name: "Editar o plano" }));
    expect(janela.getByRole("region", { name: "Tarefas que você tirou" })).toBeInTheDocument();
    await user.click(janela.getByRole("button", { name: "Voltar ao plano do app" }));
    expect(salvar).toHaveBeenCalledWith(null);
  });

  it("a conta que o app já faz sai da lista da fase, mas continua lá, recolhida", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia fase={2} passosFeitos={new Set()} perfil={perfil} />);
    const titulo = acaoPorId("F2.FI.01")!.titulo;
    await abrirAreas(user);
    const fora = screen.getByRole("region", { name: "Fora da lista principal" });
    expect(within(fora).getByText(titulo)).toBeInTheDocument();
    expect(screen.getAllByText(titulo)).toHaveLength(1);
  });
});
