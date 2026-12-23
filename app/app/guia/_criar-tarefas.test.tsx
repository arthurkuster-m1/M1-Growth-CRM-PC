import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { somarDias } from "@/lib/guia/trilha-calculos";

import { CriarTarefas, type ItemParaCriar } from "./_criar-tarefas";

// O jsdom não tem `matchMedia` (a escolha de status o consulta para saber se é celular).
window.matchMedia ??= ((query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
})) as unknown as typeof window.matchMedia;

const ANA = "11111111-1111-4111-8111-111111111111";

const item = (n: number, extra: Partial<ItemParaCriar> = {}): ItemParaCriar => ({
  acaoId: `F1.ON.0${n}`,
  titulo: `Tarefa ${n}`,
  descricao: "O que fazer",
  prazo: "2026-12-01",
  lado: "agencia",
  ritmo: null,
  marcada: true,
  ...extra,
});

function Palco({ aoCriar, aoFechar }: { aoCriar: () => void; aoFechar: () => void }) {
  const [inicio, setInicio] = useState("2026-12-01");
  const prazo = /^\d{4}-/.test(inicio) ? somarDias(inicio, 0) : null;
  return (
    <CriarTarefas
      titulo="Criar"
      descricao="Escolha"
      rotuloDoInicio="Início da fase"
      inicio={inicio}
      aoMudarInicio={setInicio}
      grupos={[
        { nome: "Onboarding", itens: [item(1, { prazo }), item(2, { prazo })] },
        { nome: "Vendas", itens: [item(3, { prazo: null, marcada: false })] },
      ]}
      criando={false}
      aoCriar={aoCriar}
      aoFechar={aoFechar}
    />
  );
}

const montar = () => {
  const aoCriar = vi.fn();
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Palco aoCriar={aoCriar} aoFechar={vi.fn()} />
    </QueryClientProvider>,
  );
  return aoCriar;
};
const criadas = (f: ReturnType<typeof vi.fn>) =>
  f.mock.calls[0]![0] as Array<{ id: string; ajuste: Record<string, unknown> }>;

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockImplementation(async (url: string) =>
    url.includes("assignable")
      ? { data: [{ user_id: ANA, full_name: "Ana Prado" }] }
      : { data: [] },
  );
});

describe("CriarTarefas", () => {
  it("vem marcado o que o plano manda, e só o marcado é criado", async () => {
    const user = userEvent.setup();
    const aoCriar = montar();
    expect(screen.getByRole("status")).toHaveTextContent("2 de 3 marcadas");
    await user.click(screen.getByRole("checkbox", { name: "Tarefa 2" }));
    await user.click(screen.getByRole("button", { name: "Criar 1 tarefa" }));
    expect(criadas(aoCriar)).toEqual([
      { id: "F1.ON.01", ajuste: { due_date: "2026-12-01T03:00:00.000Z" } },
    ]);
  });

  it("marcar tudo de um grupo e desmarcar tudo", async () => {
    const user = userEvent.setup();
    montar();
    await user.click(screen.getByRole("checkbox", { name: "Marcar tudo: Vendas" }));
    expect(screen.getByRole("button", { name: "Criar 3 tarefas" })).toBeEnabled();
    await user.click(screen.getByRole("checkbox", { name: "Marcar tudo: Vendas" }));
    await user.click(screen.getByRole("checkbox", { name: "Marcar tudo: Onboarding" }));
    expect(screen.getByRole("button", { name: "Criar 0 tarefas" })).toBeDisabled();
  });

  it("título, responsável e status vão com cada tarefa; preencher uma desmarcada a marca", async () => {
    const user = userEvent.setup();
    const aoCriar = montar();
    fireEvent.change(screen.getByLabelText("Título: Tarefa 3"), { target: { value: "Ligar" } });
    expect(screen.getByRole("checkbox", { name: "Tarefa 3" })).toBeChecked();
    await user.click(screen.getByRole("button", { name: "Responsável: Tarefa 1" }));
    await user.click(await screen.findByRole("button", { name: /^.*Ana Prado$/ }));
    await user.click(screen.getByRole("button", { name: "Status: Tarefa 2" }));
    await user.click(await screen.findByRole("button", { name: /^Em andamento/ }));
    await user.click(screen.getByRole("button", { name: "Criar 3 tarefas" }));
    const [um, dois, tres] = criadas(aoCriar);
    expect(um!.ajuste).toMatchObject({ assigned_to: ANA });
    expect(dois!.ajuste).toMatchObject({ status: "in_progress" });
    expect(tres!.ajuste).toEqual({ title: "Ligar", due_date: null });
  });

  it("um responsável por todas vale para as marcadas", async () => {
    const user = userEvent.setup();
    const aoCriar = montar();
    await user.click(screen.getByRole("button", { name: "Responsável por todas as marcadas" }));
    await user.click(await screen.findByRole("button", { name: /^.*Ana Prado$/ }));
    await user.click(screen.getByRole("button", { name: "Criar 2 tarefas" }));
    expect(criadas(aoCriar).map((c) => c.ajuste.assigned_to)).toEqual([ANA, ANA]);
  });

  it("mudar o início muda os prazos", async () => {
    const user = userEvent.setup();
    const aoCriar = montar();
    fireEvent.change(screen.getByLabelText("Início da fase"), { target: { value: "2026-12-10" } });
    await user.click(screen.getByRole("button", { name: "Criar 2 tarefas" }));
    expect(criadas(aoCriar)[0]!.ajuste.due_date).toBe("2026-12-10T03:00:00.000Z");
  });

  it("data inválida avisa e não deixa criar", () => {
    montar();
    fireEvent.change(screen.getByLabelText("Início da fase"), { target: { value: "" } });
    expect(screen.getByRole("alert")).toHaveTextContent(/data de início válida/);
    expect(screen.getByRole("button", { name: /^Criar 2 tarefas$/ })).toBeDisabled();
  });

  it("Mais propriedades abre prioridade, início, quem faz, cliente e descrição", async () => {
    const user = userEvent.setup();
    const aoCriar = montar();
    await user.click(screen.getByRole("button", { name: "Mais propriedades: Tarefa 1" }));
    const linha = screen.getByRole("checkbox", { name: "Tarefa 1" }).closest("li")!;
    for (const nome of ["Prioridade", "Início", "Quem faz", "Cliente", "Descrição"])
      expect(within(linha).getByText(nome)).toBeInTheDocument();
    await user.click(within(linha).getByRole("button", { name: "Prioridade: Tarefa 1" }));
    await user.click(await screen.findByRole("button", { name: /Urgente/ }));
    await user.click(screen.getByRole("button", { name: "Criar 2 tarefas" }));
    expect(criadas(aoCriar)[0]!.ajuste).toMatchObject({ priority: "urgent" });
  });
});
