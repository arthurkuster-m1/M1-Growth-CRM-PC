import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import type { RespostaDaTrilha } from "@/hooks/guia/useTrilhaDoGuia";

import type { PerfilGravado } from "@/lib/guia/tipos";

import { acaoPorId } from "@/lib/guia/trilha";

import { VisaoDoGuia, rotuloDoPrazo } from "./_visao";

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

describe("VisaoDoGuia", () => {
  it("mostra as 3 fases e abre na fase atual, com o objetivo final", () => {
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    const fases = screen.getByRole("group", { name: "Fases" });
    expect(within(fases).getAllByRole("button")).toHaveLength(3);
    expect(screen.getByRole("heading", { name: /Fase 1 · Estruturação/ })).toBeInTheDocument();
    expect(screen.getByText(/estruturar sua empresa do zero/)).toBeInTheDocument();
  });

  it("o quadro tem uma coluna por área da fase", () => {
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    for (const area of [
      "Onboarding",
      "Produto e Oferta",
      "Marketing",
      "Vendas",
      "Financeiro e Metas",
    ]) {
      expect(screen.getByRole("region", { name: area })).toBeInTheDocument();
    }
  });

  it("lista de áreas (celular): cada área tem selo e andamento, e abre para mostrar as tarefas", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set(["P10"])} perfil={perfil} />);
    const lista = within(screen.getByTestId("areas-em-lista"));
    const onboarding = lista.getByRole("region", { name: "Área Onboarding" });
    expect(within(onboarding).getByText(/dias? .*[0-9]\/[0-9] ações/)).toBeInTheDocument();
    expect(
      within(onboarding).getAllByText(/Em andamento|Falta fazer|Completo/).length,
    ).toBeGreaterThan(0);
    // fechada: não mostra as tarefas; aberta: mostra
    expect(within(onboarding).queryByText(/Mapear o funil atual/)).not.toBeInTheDocument();
    await user.click(within(onboarding).getByRole("button", { expanded: false }));
    expect(within(onboarding).getByText(/Mapear o funil atual/)).toBeInTheDocument();
    await user.click(within(onboarding).getAllByRole("button", { expanded: true })[0]!);
    expect(within(onboarding).queryByText(/Mapear o funil atual/)).not.toBeInTheDocument();
  });

  it("abrir a tarefa mostra cada configuração com um botão que leva direto à tela do app", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    const vendas = screen.getByRole("region", { name: "Vendas" });
    await user.click(
      within(vendas).getByRole("button", { name: new RegExp(acaoPorId("F1.VE.01")!.titulo) }),
    );
    const links = within(vendas)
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
    const vendas = screen.getByRole("region", { name: "Vendas" });
    await user.click(
      within(vendas).getByRole("button", { name: new RegExp(acaoPorId("F1.VE.01")!.titulo) }),
    );
    expect(within(vendas).getAllByText("Feito no app").length).toBeGreaterThan(0);
  });

  it("o botão Visão geral troca a lista pelo quadro", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    const modos = within(screen.getByRole("group", { name: "Como ver as áreas" }));
    await user.click(modos.getByRole("button", { name: "Visão geral" }));
    expect(screen.queryByTestId("areas-em-lista")).toHaveClass("hidden");
    expect(screen.getByTestId("visao-geral-das-areas")).not.toHaveClass("hidden");
    await user.click(modos.getByRole("button", { name: "Áreas" }));
    expect(screen.getByTestId("visao-geral-das-areas")).toHaveClass("hidden");
  });

  it("trocar de fase troca o quadro (a Fase 2 tem os motores de aquisição)", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    await user.click(screen.getByRole("button", { name: /Fase 2/ }));
    expect(screen.getByRole("region", { name: "Motores de Aquisição" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Onboarding" })).not.toBeInTheDocument();
  });

  it("passo já detectado deixa a ação concluída", () => {
    const feitos = new Set(["P10", "P60"]);
    render(<VisaoDoGuia passosFeitos={feitos} perfil={perfil} />);
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    expect(within(onboarding).getAllByText("Concluída").length).toBeGreaterThanOrEqual(2);
  });

  it("o cartão abre e mostra quem faz, o prazo e a tela do app", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    await user.click(within(onboarding).getByRole("button", { name: /Mapear o funil atual/ }));
    expect(within(onboarding).getByText(/Estratégia › Mapeamento do funil/)).toBeInTheDocument();
    expect(within(onboarding).getByText("Dia 1")).toBeInTheDocument();
  });

  it("a agenda só aparece nas configurações de quem fecha por reunião", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    const vendas = screen.getByRole("region", { name: "Vendas" });
    await user.click(
      within(vendas).getByRole("button", { name: /Processo de vendas e follow-up/ }),
    );
    expect(within(vendas).getByText(/Google Agenda conectado/)).toBeInTheDocument();
    unmount();

    render(<VisaoDoGuia passosFeitos={new Set()} perfil={{ ...perfil, modelos: ["whatsapp"] }} />);
    const vendas2 = screen.getByRole("region", { name: "Vendas" });
    await user.click(
      within(vendas2).getByRole("button", { name: /Processo de vendas e follow-up/ }),
    );
    expect(within(vendas2).queryByText(/Google Agenda conectado/)).not.toBeInTheDocument();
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

describe("VisaoDoGuia com marcação à mão", () => {
  it("marcar uma ação sem configurações chama onMarcar com o id da ação", async () => {
    const user = userEvent.setup();
    const onMarcar = vi.fn();
    render(
      <VisaoDoGuia
        passosFeitos={new Set()}
        perfil={perfil}
        trilha={trilhaVazia}
        onMarcar={onMarcar}
      />,
    );
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    await user.click(within(onboarding).getByRole("button", { name: /Analisar gargalos/ }));
    await user.click(within(onboarding).getByRole("checkbox", { name: "Marcar como feita" }));
    expect(onMarcar).toHaveBeenCalledWith("F1.ON.07", true);
  });

  it("ação marcada à mão aparece como concluída", () => {
    render(
      <VisaoDoGuia
        passosFeitos={new Set()}
        perfil={perfil}
        trilha={{ ...trilhaVazia, feitas: ["F1.ON.07"] }}
      />,
    );
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    const cartao = within(onboarding).getByRole("button", { name: /Analisar gargalos/ });
    expect(within(cartao).getByText("Concluída")).toBeInTheDocument();
  });

  it("marcar todas as configurações conclui a ação", () => {
    // a 1ª configuração é manual; as outras (dados da empresa, equipe) são lidas do app
    const ids = ["F1.ON.01.c1"];
    render(
      <VisaoDoGuia
        passosFeitos={new Set(["P00.2", "P00.4"])}
        perfil={perfil}
        trilha={{ ...trilhaVazia, feitas: ids }}
      />,
    );
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    const cartao = within(onboarding).getByRole("button", { name: /Revisar o Raio-X/ });
    expect(within(cartao).getByText("Concluída")).toBeInTheDocument();
  });

  it("sem a migration não mostra caixinha de marcar (só leitura)", async () => {
    const user = userEvent.setup();
    render(
      <VisaoDoGuia
        passosFeitos={new Set()}
        perfil={perfil}
        trilha={{ ...trilhaVazia, disponivel: false }}
        onMarcar={vi.fn()}
      />,
    );
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    await user.click(within(onboarding).getByRole("button", { name: /Analisar gargalos/ }));
    expect(
      within(onboarding).queryByRole("checkbox", { name: "Marcar como feita" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/migration 0708/)).toBeInTheDocument();
  });

  it("com as respostas, a trilha vira a do cliente: sem time, o treinamento some", () => {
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
    const vendas = screen.getByRole("region", { name: "Vendas" });
    expect(
      within(vendas).queryByRole("button", { name: /Treinamento do time/ }),
    ).not.toBeInTheDocument();
    expect(within(vendas).getByRole("button", { name: /Definir quem atende/ })).toBeInTheDocument();
  });
});

describe("VisaoDoGuia com as tarefas da trilha", () => {
  it("o botão de gerar tarefas só aparece com a migration das tarefas", () => {
    const { unmount } = render(
      <VisaoDoGuia passosFeitos={new Set()} perfil={perfil} trilha={trilhaVazia} />,
    );
    expect(screen.getByRole("button", { name: "Gerar tarefas desta fase" })).toBeInTheDocument();
    unmount();
    render(
      <VisaoDoGuia
        passosFeitos={new Set()}
        perfil={perfil}
        trilha={{ ...trilhaVazia, tarefasDisponivel: false }}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Gerar tarefas desta fase" }),
    ).not.toBeInTheDocument();
  });

  it("o cartão avisa quando a ação já tem tarefa e quando a tarefa foi concluída", async () => {
    const user = userEvent.setup();
    render(
      <VisaoDoGuia
        passosFeitos={new Set()}
        perfil={perfil}
        trilha={{
          ...trilhaVazia,
          tarefas: {
            "F1.ON.07": { taskId: "a", status: "pending", prazo: "2026-12-01" },
            "F1.ON.03": { taskId: "b", status: "done", prazo: "2026-12-01" },
          },
        }}
      />,
    );
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    const criada = within(onboarding).getByRole("button", { name: /Analisar gargalos/ });
    expect(within(criada).getByText("Tarefa criada")).toBeInTheDocument();
    const feita = within(onboarding).getByRole("button", { name: /Mapear o funil atual/ });
    expect(within(feita).getByText("Tarefa concluída")).toBeInTheDocument();
    await user.click(feita);
    expect(
      within(onboarding).getByText(/marque a ação como feita se estiver pronta/),
    ).toBeInTheDocument();
  });
});

const comQuery = (ui: React.ReactElement) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {ui}
  </QueryClientProvider>
);

describe("VisaoDoGuia com motores ligados", () => {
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
      comQuery(
        <VisaoDoGuia
          passosFeitos={new Set()}
          perfil={perfil}
          trilha={{ ...trilhaVazia, motores: [ligado("fria")] }}
        />,
      ),
    );
    await user.click(screen.getByRole("button", { name: /Fase 2/ }));
    const motores = screen.getByRole("region", { name: "Motores de Aquisição" });
    expect(
      within(motores).getByRole("button", { name: /Desenvolver a estrutura de prospecção/ }),
    ).toBeInTheDocument();
    expect(
      within(motores).queryByRole("button", { name: /Desenvolver landing pages e formulários/ }),
    ).not.toBeInTheDocument();
  });

  it("a lista de motores só aparece da Fase 2 em diante", async () => {
    const user = userEvent.setup();
    render(comQuery(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} trilha={trilhaVazia} />));
    expect(screen.queryByRole("region", { name: "Motores de aquisição" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Fase 2/ }));
    expect(screen.getByRole("region", { name: "Motores de aquisição" })).toBeInTheDocument();
  });
});
