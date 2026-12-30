/**
 * A tela dos tipos de agendamento: os três estados da lista (erro de leitura NUNCA vira "não existe
 * nada"), o aviso do que falta, excluir com confirmação e o que o formulário manda para as rotas.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Profissional, Servico } from "@/components/agenda/essencial/dados";
import { padraoDoModelo } from "@/lib/agenda/modelos-de-atendimento";
import { apiClient } from "@/lib/api/client";

import { camposDosLembretes, lembretesParaEditar } from "./Lembretes";
import { TiposDeAgendamento } from "./TiposDeAgendamento";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("@/lib/api/client", async (original) => ({
  ...(await original<typeof import("@/lib/api/client")>()),
  apiClient: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

vi.mock("@/components/anotacoes/EditorDeTexto", () => ({
  EditorDeTexto: ({ aoMudar }: { aoMudar: (d: unknown[]) => void }) => (
    <button type="button" onClick={() => aoMudar([{ type: "paragraph" }])}>
      escrever
    </button>
  ),
}));

const ID = "11111111-1111-4111-8111-111111111111";
const ANA = "22222222-2222-4222-8222-222222222222";
const BIA = "33333333-3333-4333-8333-333333333333";

const TIPO: Servico = {
  id: ID,
  name: "Reunião",
  duration_minutes: 30,
  default_price_cents: null,
  default_owner_user_id: ANA,
  is_active: true,
  category: "reuniao",
  location_kind: "phone",
  location_details: null,
  minimum_notice_minutes: 120,
  reminder_enabled: true,
  reminder_minutes_before: 1440,
  reminder_extra_offsets_minutes: [180],
  reminder_body: "Amanhã tem",
  reminder_bodies: { "180": "Falta pouco" },
  horarios: null,
};
const SEG = [{ dow: 1, start: "09:00", end: "12:00" }];
const pessoa = (user_id: string, nome: string, horarios = SEG): Profissional => ({
  user_id,
  nome,
  sem_acesso: false,
  fuso: "America/Sao_Paulo",
  horarios,
});

function servir({
  tipos = [TIPO],
  equipe = [pessoa(ANA, "Ana"), pessoa(BIA, "Bia")],
  atende = [ANA],
  roteiros = null,
}: {
  tipos?: Servico[] | Error;
  equipe?: Profissional[];
  atende?: string[];
  roteiros?: (() => object) | null;
} = {}) {
  vi.mocked(apiClient.get).mockImplementation(async (url: string) => {
    if (url === "/api/v1/agenda/tipos") {
      if (tipos instanceof Error) throw tipos;
      return { data: tipos };
    }
    if (url === "/api/v1/agenda/profissionais") return { data: equipe };
    if (url === "/api/v1/agenda/atendentes-do-tipo")
      return {
        data: {
          tabela_existe: true,
          tipos: [{ id: ID, nome: "Reunião", responsavel_padrao: null }],
          matriz: atende.map((user_id) => ({
            event_type_id: ID,
            user_id,
            priority: 70,
            is_active: true,
          })),
          membros: equipe.map((p) => ({ user_id: p.user_id, role: "agent" })),
          com_google: [],
        },
      };
    if (url === "/api/v1/agenda/modelos-de-atendimento" && roteiros) return { data: roteiros() };
    throw new Error(`rota inesperada: ${url}`);
  });
}

const montar = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <TiposDeAgendamento />
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  for (const metodo of ["post", "patch", "put", "delete"] as const)
    vi.mocked(apiClient[metodo]).mockResolvedValue({ data: { id: ID } });
});
afterEach(cleanup);

describe("a lista de tipos", () => {
  it("vazia de verdade convida a criar o primeiro", async () => {
    servir({ tipos: [] });
    montar();
    expect(await screen.findByText(/Nenhum tipo de agendamento ainda/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("falha de leitura não é desenhada como lista vazia", async () => {
    servir({ tipos: new Error("sem coluna") });
    montar();
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar");
    expect(screen.queryByText(/Nenhum tipo de agendamento ainda/)).toBeNull();
  });

  it("pronto, mostra quem atende e nenhum aviso", async () => {
    servir();
    montar();
    expect(await screen.findByText("Com Ana")).toBeInTheDocument();
    expect(screen.queryByTestId(`falta-${ID}`)).toBeNull();
  });

  it("quem atende sem dias e horários: o cartão diz o que falta", async () => {
    servir({ equipe: [pessoa(ANA, "Ana", [])] });
    montar();
    expect(await screen.findByTestId(`falta-${ID}`)).toHaveTextContent("dias e horários");
  });
});

describe("ligar, desligar e excluir", () => {
  it("o interruptor desativa pelo caminho que preserva o tipo", async () => {
    servir();
    montar();
    await userEvent.click(await screen.findByTestId(`ligar-${ID}`));
    expect(apiClient.delete).toHaveBeenCalledWith("/api/v1/agenda/tipos", { id: ID });
  });

  it("excluir só acontece depois de confirmar", async () => {
    servir();
    montar();
    await userEvent.click(await screen.findByTestId(`excluir-${ID}`));
    expect(apiClient.post).not.toHaveBeenCalled();
    await userEvent.click(screen.getByTestId("confirmar-exclusao"));
    expect(apiClient.post).toHaveBeenCalledWith("/api/v1/agenda/tipos/excluir", { id: ID });
  });
});

describe("o formulário", () => {
  it("editar guarda o horário do tipo, quem atende e a prioridade que já existia", async () => {
    servir();
    montar();
    await userEvent.click(await screen.findByTestId(`editar-${ID}`));
    const form = screen.getByTestId("form-do-tipo");
    await userEvent.click(within(form).getByRole("button", { name: "Bia" }));
    await userEvent.click(within(form).getByRole("button", { name: "Só em alguns horários" }));
    await userEvent.click(screen.getByTestId("salvar-tipo"));

    await waitFor(() => expect(apiClient.put).toHaveBeenCalled());
    const patch = vi.mocked(apiClient.patch).mock.calls[0]!;
    expect(patch[0]).toBe("/api/v1/agenda/tipos");
    expect(patch[1]).toMatchObject({ id: ID, name: "Reunião", reminder_minutes_before: 1440 });
    expect((patch[1] as { horarios: unknown[] }).horarios).toHaveLength(5);
    expect(apiClient.put).toHaveBeenCalledWith("/api/v1/agenda/atendentes-do-tipo", {
      event_type_id: ID,
      atendentes: [{ user_id: ANA, priority: 70 }, { user_id: BIA }],
    });
  });

  it("vira evento: escolhe os dias, mostra as vagas e manda só os dias escolhidos", async () => {
    servir({ equipe: [pessoa(ANA, "Ana"), pessoa(BIA, "Bia", [])] });
    montar();
    await userEvent.click(await screen.findByTestId(`editar-${ID}`));
    const form = screen.getByTestId("form-do-tipo");
    await userEvent.click(within(form).getByRole("button", { name: "Evento, só em alguns dias" }));
    expect(screen.getByTestId("salvar-tipo")).toBeDisabled();
    await userEvent.click(within(form).getByRole("button", { name: "Próximo mês" }));
    const dias = within(within(form).getByRole("group", { name: "Dias do evento" }));
    await userEvent.click(dias.getAllByRole("button")[15]!);
    await userEvent.click(dias.getAllByRole("button")[16]!);
    // Bia não tem horário semanal: no evento, atende do mesmo jeito.
    await userEvent.click(within(form).getByRole("button", { name: "Bia" }));
    expect(screen.getByTestId("vagas-do-evento")).toHaveTextContent(
      "2 atendentes: até 2 pessoas por horário, 72 vagas no evento.",
    );
    await userEvent.click(screen.getByTestId("salvar-tipo"));

    await waitFor(() => expect(apiClient.put).toHaveBeenCalled());
    const campos = vi.mocked(apiClient.patch).mock.calls[0]![1] as {
      horarios: unknown;
      evento: Array<{ data: string; inicio: string; fim: string }>;
    };
    expect(campos.horarios).toBeNull();
    expect(campos.evento).toHaveLength(2);
    expect(campos.evento[0]).toMatchObject({ inicio: "09:00", fim: "18:00" });
    expect(campos.evento[0]!.data < campos.evento[1]!.data).toBe(true);
    // Ninguém mexeu na campanha: ela não é gravada.
    expect(apiClient.patch).toHaveBeenCalledTimes(1);
  });

  it("se a segunda etapa falha, salvar de novo não cria outro tipo igual", async () => {
    servir({ tipos: [] });
    vi.mocked(apiClient.put).mockRejectedValueOnce(new Error("caiu"));
    montar();
    await userEvent.click(await screen.findByRole("button", { name: "Novo tipo" }));
    await userEvent.type(screen.getByTestId("nome-do-tipo"), "Visita");
    await userEvent.click(screen.getByTestId("salvar-tipo"));
    await waitFor(() => expect(apiClient.put).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getByTestId("salvar-tipo")).toBeEnabled());
    await userEvent.click(screen.getByTestId("salvar-tipo"));
    await waitFor(() => expect(apiClient.put).toHaveBeenCalledTimes(2));
    expect(apiClient.post).toHaveBeenCalledTimes(1);
  });

  it("cada lembrete gravado chega com o próprio texto, e dá para somar outro", async () => {
    servir();
    montar();
    await userEvent.click(await screen.findByTestId(`editar-${ID}`));
    await userEvent.click(screen.getByRole("button", { name: "Lembrete e outras opções" }));
    expect(screen.getByTestId("lembrete-texto-0")).toHaveValue("Amanhã tem");
    expect(screen.getByTestId("lembrete-texto-1")).toHaveValue("Falta pouco");
    await userEvent.click(screen.getByTestId("adicionar-lembrete"));
    expect(screen.getByTestId("lembrete-texto-2")).toHaveValue("");
  });
});

describe("a tela do atendimento, dentro do tipo", () => {
  const NOVO = { id: "r9", nome: "Roteiro SPIN", metodo: "spin", documento: [] };
  const vendas = padraoDoModelo("vendas");
  const dados = (lista: object[] = []) => ({
    roteiros: lista,
    tipos: [{ id: ID, nome: "Reunião" }],
    modelos: { [ID]: { ...vendas, roteiro: [], roteiro_id: "pronto-basico" } },
  });
  const TELA = "/api/v1/agenda/modelos-de-atendimento";
  const abrirTipo = async () => {
    montar();
    await userEvent.click(await screen.findByTestId(`editar-${ID}`));
    return within(await screen.findByTestId("tela-do-atendimento"));
  };

  it("escolher outro roteiro e o que aparece é gravado ao salvar o tipo", async () => {
    servir({ roteiros: dados });
    const tela = await abrirTipo();
    expect(tela.getByText("1. Abertura")).toBeInTheDocument();
    await userEvent.click(tela.getByRole("button", { name: /^Roteiro/ }));
    await userEvent.click(await screen.findByText("Sandler (modelo pronto)"));
    expect(tela.getByText("2. Abertura: o combinado")).toBeInTheDocument();
    await userEvent.click(tela.getByRole("checkbox", { name: /Oportunidade e venda/ }));
    await userEvent.click(screen.getByTestId("salvar-tipo"));
    await waitFor(() =>
      expect(apiClient.put).toHaveBeenCalledWith(TELA, {
        event_type_id: ID,
        modelo: "vendas",
        blocos: { ...vendas.blocos, oportunidade: false },
        roteiro_id: "pronto-sandler",
      }),
    );
  });

  it("ninguém mexeu na tela: nada dela é gravado", async () => {
    servir({ roteiros: dados });
    await abrirTipo();
    await userEvent.click(screen.getByTestId("salvar-tipo"));
    await waitFor(() => expect(apiClient.put).toHaveBeenCalledTimes(1));
    expect(apiClient.put).not.toHaveBeenCalledWith(TELA, expect.anything());
  });

  it("cria o roteiro sem sair do tipo, a partir de um método, e já fica com ele", async () => {
    let lista: object[] = [];
    servir({ roteiros: () => dados(lista) });
    vi.mocked(apiClient.post).mockImplementation(async () => {
      lista = [NOVO];
      return { data: { id: "r9" } };
    });
    const tela = await abrirTipo();
    await userEvent.click(tela.getByRole("button", { name: "Criar roteiro" }));
    const janela = within(screen.getByRole("dialog", { name: "Novo roteiro" }));
    await userEvent.click(janela.getByRole("button", { name: /^SPIN/ }));
    expect(janela.getByLabelText("Nome do roteiro")).toHaveValue("Roteiro SPIN");
    await userEvent.click(janela.getByRole("button", { name: "Criar roteiro" }));
    expect(apiClient.post).toHaveBeenCalledWith(
      "/api/v1/agenda/roteiros",
      expect.objectContaining({ nome: "Roteiro SPIN", metodo: "spin" }),
    );
    await waitFor(() =>
      expect(tela.getByRole("button", { name: /^Roteiro/ })).toHaveTextContent("Roteiro SPIN"),
    );
    // Criar o roteiro não salva nem fecha o tipo.
    expect(apiClient.put).not.toHaveBeenCalled();
  });

  it("ver como fica abre o modo reunião sem guardar andamento", async () => {
    servir({ roteiros: dados });
    const tela = await abrirTipo();
    await userEvent.click(tela.getByRole("button", { name: "Ver como fica" }));
    const previa = within(await screen.findByTestId("modo-reuniao"));
    await userEvent.click(previa.getByRole("button", { name: "Iniciar reunião" }));
    expect(previa.getByText(/Que bom falar com você/)).toBeInTheDocument();
    expect(Object.keys(localStorage).filter((k) => k.startsWith("vendas:reuniao"))).toEqual([]);
  });
});

describe("os campos do lembrete", () => {
  it("vão e voltam sem perder nada", () => {
    expect(camposDosLembretes(lembretesParaEditar(TIPO))).toEqual({
      reminder_enabled: true,
      reminder_minutes_before: 1440,
      reminder_extra_offsets_minutes: [180],
      reminder_body: "Amanhã tem",
      reminder_bodies: { "180": "Falta pouco" },
    });
  });

  it("desligado, não toca nos textos guardados", () => {
    expect(camposDosLembretes({ ...lembretesParaEditar(TIPO), ligado: false })).toEqual({
      reminder_enabled: false,
    });
  });
});
