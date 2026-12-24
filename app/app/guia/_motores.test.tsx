import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RespostaDaTrilha } from "@/hooks/guia/useTrilhaDoGuia";

const get = vi.fn();
const put = vi.fn();
vi.mock("@/lib/api/client", () => ({
  apiClient: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) },
}));

import { MotoresDoGuia } from "./_motores";

const MEMBROS = [
  { user_id: "11111111-1111-4111-8111-111111111111", full_name: "Ana" },
  { user_id: "22222222-2222-4222-8222-222222222222", full_name: "Bruno" },
];

const base: RespostaDaTrilha = {
  disponivel: true,
  respostas: {},
  liberadoEm: null,
  exigida: false,
  feitas: [],
  faltando: [],
  alvo: {
    cacCents: null,
    vendasNecessarias: null,
    leadsNecessarios: null,
    investimentoNecessarioCents: null,
  },
  tarefasDisponivel: true,
  tarefas: {},
  inicios: {},
  motoresDisponivel: true,
  motores: [],
};

function montar(trilha: RespostaDaTrilha = base) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <MotoresDoGuia trilha={trilha} />
    </QueryClientProvider>,
  );
}

/** O seletor do app é um popup (não o `<select>` do navegador): abre e clica na opção. */
async function escolherNoPopup(
  user: ReturnType<typeof userEvent.setup>,
  botao: HTMLElement,
  texto: string,
) {
  await user.click(botao);
  const abertos = screen.getAllByRole("dialog");
  await user.click(within(abertos[abertos.length - 1]!).getByRole("button", { name: texto }));
}

beforeEach(() => {
  get.mockReset();
  put.mockReset();
  get.mockResolvedValue({ data: MEMBROS });
  put.mockResolvedValue({ data: { ok: true } });
});

describe("MotoresDoGuia", () => {
  it("lista todos os motores do catálogo, com os genéricos identificados", () => {
    montar();
    const lista = screen.getByRole("region", { name: "Motores de aquisição" });
    for (const nome of [
      "Tráfego pago",
      "Prospecção fria",
      "Blog e SEO",
      "Influenciadores",
      "Afiliados",
      "Marketplaces",
    ]) {
      expect(within(lista).getByText(nome)).toBeInTheDocument();
    }
    expect(within(lista).getAllByText("Roda no motor genérico").length).toBeGreaterThan(5);
  });

  it("sem respostas, pede as perguntas iniciais em vez de recomendar", () => {
    montar();
    expect(screen.getByText(/Responda as perguntas iniciais/)).toBeInTheDocument();
  });

  it("com respostas, recomenda um motor e diz por quê", () => {
    montar({
      ...base,
      respostas: {
        C2: { valor: "clinica" },
        C5: { valor: "local" },
        K9: { valor: 500_000 },
        G6: { valor: 150_000 },
      },
    });
    const aviso = screen.getByRole("status");
    expect(aviso).toHaveTextContent(/Recomendado para começar: Busca e Google Meu Negócio/);
    expect(aviso).toHaveTextContent(/atende uma região/);
  });

  it("oferta que ainda não vende mostra o aviso para validar antes de ligar mídia", () => {
    montar({
      ...base,
      respostas: {
        G6: { valor: 150_000 },
        G0a: { valor: 0 },
        G0b: { valor: 1 },
        G0c: { valor: 0 },
      },
    });
    expect(screen.getByRole("note")).toHaveTextContent(/valide-a em conversas/);
  });

  it("para ligar exige responsável e meta; depois manda o pedido completo", async () => {
    const user = userEvent.setup();
    montar();
    const pago = screen.getByText("Tráfego pago").closest("li")!;
    await user.click(within(pago).getByRole("button", { name: "Ligar" }));
    const ligar = within(pago).getByRole("button", { name: "Ligar motor" });
    expect(ligar).toBeDisabled();
    expect(within(pago).getByText(/escolha o responsável e escreva a meta/)).toBeInTheDocument();

    await escolherNoPopup(
      user,
      await within(pago).findByLabelText("Responsável"),
      MEMBROS[0]!.full_name,
    );
    await user.type(within(pago).getByLabelText("Meta"), "20 leads em 30 dias");
    await user.type(within(pago).getByLabelText(/Verba de teste/), "1.500,00");
    expect(ligar).toBeEnabled();
    await user.click(ligar);
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/motores", {
        motorId: "pago",
        ligado: true,
        responsavelId: MEMBROS[0]!.user_id,
        meta: "20 leads em 30 dias",
        verbaTesteCents: 150_000,
        janelaDias: 30,
      }),
    );
  });

  it("desligar manda só o motor", async () => {
    const user = userEvent.setup();
    montar({
      ...base,
      motores: [
        {
          motorId: "blog",
          responsavelId: MEMBROS[1]!.user_id,
          meta: "4 posts por mês",
          verbaTesteCents: null,
          janelaDias: 30,
        },
      ],
    });
    const blog = screen.getByText("Blog e SEO").closest("li")!;
    expect(within(blog).getByText("4 posts por mês")).toBeInTheDocument();
    await user.click(within(blog).getByRole("button", { name: "Desligar" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/motores", {
        motorId: "blog",
        ligado: false,
      }),
    );
  });

  it("vários motores ligados geram só um aviso, não bloqueiam", () => {
    const m = (motorId: string) => ({
      motorId,
      responsavelId: MEMBROS[0]!.user_id,
      meta: "x",
      verbaTesteCents: null,
      janelaDias: 30,
    });
    montar({ ...base, motores: [m("pago"), m("organico"), m("fria")] });
    expect(screen.getByText(/3 motores ligados ao mesmo tempo/)).toBeInTheDocument();
    const lista = screen.getByRole("region", { name: "Motores de aquisição" });
    expect(within(lista).getAllByRole("button", { name: "Desligar" })).toHaveLength(3);
  });

  it("janela fora de 7 a 180 dias não deixa ligar", async () => {
    const user = userEvent.setup();
    montar();
    const afil = screen.getByText("Afiliados").closest("li")!;
    await user.click(within(afil).getByRole("button", { name: "Ligar" }));
    await escolherNoPopup(
      user,
      await within(afil).findByLabelText("Responsável"),
      MEMBROS[0]!.full_name,
    );
    await user.type(within(afil).getByLabelText("Meta"), "10 afiliados ativos");
    const janela = within(afil).getByLabelText(/Janela de medição/);
    await user.clear(janela);
    await user.type(janela, "3");
    expect(within(afil).getByRole("button", { name: "Ligar motor" })).toBeDisabled();
  });
});
