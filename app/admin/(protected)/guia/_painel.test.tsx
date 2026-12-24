import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ACOES_BASE } from "@/lib/guia/trilha";

const get = vi.fn();
const put = vi.fn().mockResolvedValue({ data: { id: "F1.ON.50" } });
const del = vi.fn().mockResolvedValue({});
const post = vi.fn().mockResolvedValue({});
const patch = vi.fn().mockResolvedValue({});

vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...a: unknown[]) => get(...a),
    put: (...a: unknown[]) => put(...a),
    delete: (...a: unknown[]) => del(...a),
    post: (...a: unknown[]) => post(...a),
    patch: (...a: unknown[]) => patch(...a),
  },
}));

import { PainelDaConfiguracaoDoGuia, soOQueMudou } from "./_painel";

const resposta = (extra: Record<string, unknown> = {}) => ({
  data: {
    disponivel: true,
    acoes: ACOES_BASE.map((x) => ({ ...x, editada: false })),
    ocultas: [],
    passos: [{ id: "P10", titulo: "Mapeamento do funil" }],
    empresas: [
      { id: "11111111-1111-4111-8111-111111111111", nome: "Clínica Sorriso" },
      { id: "22222222-2222-4222-8222-222222222222", nome: "Loja Azul" },
    ],
    ...extra,
  },
});

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <PainelDaConfiguracaoDoGuia />
    </QueryClientProvider>,
  );
}

describe("Configuração do Guia (agência)", () => {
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
    put.mockClear();
    del.mockClear();
    post.mockClear();
    patch.mockClear();
    get.mockImplementation(async (url: string) =>
      url.endsWith("/verificar")
        ? {
            data: {
              migrations: [{ migration: "0708", titulo: "x", aplicada: true, faltando: [] }],
            },
          }
        : resposta(),
    );
  });

  it("lista as tarefas da fase 1 por área, com botões de editar e excluir", async () => {
    montar();
    const onboarding = await screen.findByRole("region", { name: "Onboarding" });
    expect(within(onboarding).getByText(/Mapear o funil atual/)).toBeInTheDocument();
    expect(within(onboarding).getAllByText("Editar").length).toBeGreaterThan(3);
    expect(within(onboarding).getAllByText("Excluir").length).toBeGreaterThan(3);
  });

  it("trocar de fase mostra as áreas e tarefas daquela fase", async () => {
    const user = userEvent.setup();
    montar();
    await screen.findByRole("region", { name: "Onboarding" });
    await user.click(screen.getByRole("button", { name: /Fase 2/ }));
    expect(screen.getByRole("region", { name: "Motores de Aquisição" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Onboarding" })).not.toBeInTheDocument();
  });

  it("excluir pede confirmação e chama a exclusão da tarefa", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    montar();
    const onboarding = await screen.findByRole("region", { name: "Onboarding" });
    await user.click(within(onboarding).getAllByText("Excluir")[0]!);
    await waitFor(() =>
      expect(del).toHaveBeenCalledWith("/api/v1/admin/guia/acoes", { id: "F1.ON.01" }),
    );
  });

  it("adicionar tarefa abre o formulário e salva com fase, área, link e subtarefa", async () => {
    const user = userEvent.setup();
    montar();
    const marketing = await screen.findByRole("region", { name: "Marketing" });
    await user.click(within(marketing).getByText("+ Adicionar tarefa"));
    const form = within(marketing).getByRole("form", { name: "Editar tarefa" });
    await user.type(within(form).getByLabelText("Título da tarefa"), "Gravar vídeo");
    await user.type(
      within(form).getByLabelText(/Link do botão “Onde fazer”/),
      "/app/marketing/cronograma",
    );
    await user.click(within(form).getByText("+ Adicionar subtarefa"));
    await user.type(within(form).getByLabelText("Subtarefa 1"), "Roteiro aprovado");
    await user.type(within(form).getByLabelText("Link da subtarefa 1"), "/app/anotacoes");
    await user.click(within(form).getByText("Salvar"));
    await waitFor(() => expect(put).toHaveBeenCalled());
    const corpo = put.mock.calls[0]![1] as Record<string, unknown>;
    expect(corpo).toMatchObject({
      fase: 1,
      area: "marketing",
      titulo: "Gravar vídeo",
      href: "/app/marketing/cronograma",
      configuracoes: [{ texto: "Roteiro aprovado", href: "/app/anotacoes" }],
    });
    expect(corpo.id).toBeUndefined();
  });

  it("tarefas excluídas aparecem para restaurar", async () => {
    const user = userEvent.setup();
    get.mockResolvedValue(
      resposta({
        ocultas: [
          { id: "F1.ON.02", titulo: "Escolher como preencher", fase: 1, area: "onboarding" },
        ],
      }),
    );
    montar();
    const secao = await screen.findByRole("region", { name: "Tarefas excluídas" });
    await user.click(within(secao).getByText("Restaurar"));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/api/v1/admin/guia/acoes", { id: "F1.ON.02" }),
    );
  });

  it("sem a migration 0716 avisa", async () => {
    get.mockResolvedValue(resposta({ disponivel: false }));
    montar();
    expect(await screen.findByRole("alert")).toHaveTextContent(/migration 0716/);
  });

  it("ao editar, só vai o que mudou", () => {
    const antigo = { id: "F1.ON.03", titulo: "A", quem: "ambos", href: "" } as never;
    const novo = { id: "F1.ON.03", titulo: "B", quem: "ambos", href: "" } as never;
    expect(soOQueMudou(novo, antigo)).toEqual({ id: "F1.ON.03", titulo: "B" });
  });

  it("Descer troca a tarefa com a seguinte e manda a nova ordem da área", async () => {
    const user = userEvent.setup();
    montar();
    const onboarding = await screen.findByRole("region", { name: "Onboarding" });
    const ids = ACOES_BASE.filter((x) => x.fase === 1 && x.area === "onboarding").map((x) => x.id);
    const primeira = ACOES_BASE.find((x) => x.id === ids[0])!;
    await user.click(within(onboarding).getByLabelText(`Descer: ${primeira.titulo}`));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    const [url, corpo] = patch.mock.calls[0]!;
    expect(url).toBe("/api/v1/admin/guia/acoes");
    expect(corpo).toEqual({
      fase: 1,
      area: "onboarding",
      ids: [ids[1], ids[0], ...ids.slice(2)],
    });
  });

  it("a primeira não sobe e a última não desce", async () => {
    montar();
    const onboarding = await screen.findByRole("region", { name: "Onboarding" });
    const doGrupo = ACOES_BASE.filter((x) => x.fase === 1 && x.area === "onboarding");
    expect(within(onboarding).getByLabelText(`Subir: ${doGrupo[0]!.titulo}`)).toBeDisabled();
    expect(within(onboarding).getByLabelText(`Descer: ${doGrupo.at(-1)!.titulo}`)).toBeDisabled();
  });

  it("escolher uma empresa busca o Guia dela e manda `empresaId` em tudo que salva", async () => {
    const user = userEvent.setup();
    vi.spyOn(window, "confirm").mockReturnValue(true);
    montar();
    await screen.findByRole("region", { name: "Onboarding" });
    expect(screen.getByText(/Você está editando o padrão/)).toBeInTheDocument();
    await escolherNoPopup(user, screen.getByLabelText("Editar o Guia de"), "Clínica Sorriso");
    await waitFor(() =>
      expect(get).toHaveBeenLastCalledWith(
        "/api/v1/admin/guia/acoes?empresa=11111111-1111-4111-8111-111111111111",
      ),
    );
    expect(await screen.findByText(/SÓ esta empresa/)).toBeInTheDocument();
    const onboarding = await screen.findByRole("region", { name: "Onboarding" });
    // excluir e reordenar vão para a empresa escolhida
    await user.click(within(onboarding).getAllByText("Excluir")[0]!);
    await waitFor(() =>
      expect(del).toHaveBeenCalledWith("/api/v1/admin/guia/acoes", {
        id: "F1.ON.01",
        empresaId: "11111111-1111-4111-8111-111111111111",
      }),
    );
    const doGrupo = ACOES_BASE.filter((x) => x.fase === 1 && x.area === "onboarding");
    await user.click(within(onboarding).getByLabelText(`Descer: ${doGrupo[0]!.titulo}`));
    await waitFor(() => expect(patch).toHaveBeenCalled());
    expect(patch.mock.calls[0]![1]).toMatchObject({
      empresaId: "11111111-1111-4111-8111-111111111111",
    });
    // voltar ao padrão: sem empresaId
    await escolherNoPopup(
      user,
      screen.getByLabelText("Editar o Guia de"),
      "Todas as empresas (padrão da agência)",
    );
    await waitFor(() => expect(get).toHaveBeenLastCalledWith("/api/v1/admin/guia/acoes"));
  });

  it("mostra quais migrations estão no banco e quais faltam", async () => {
    get.mockImplementation(async (url: string) =>
      url.endsWith("/verificar")
        ? {
            data: {
              migrations: [
                { migration: "0708", titulo: "Perguntas", aplicada: true, faltando: [] },
                {
                  migration: "0718",
                  titulo: "Por empresa",
                  aplicada: false,
                  faltando: ["guia_acoes_da_empresa"],
                },
              ],
            },
          }
        : resposta(),
    );
    montar();
    const caixa = await screen.findByRole("region", { name: "Migrations do Guia" });
    expect(await within(caixa).findByText(/Faltam 1 de 2: 0718/)).toBeInTheDocument();
    expect(within(caixa).getByText(/falta: guia_acoes_da_empresa/)).toBeInTheDocument();
    expect(within(caixa).getByText(/✓ aplicada/)).toBeInTheDocument();
  });
});
