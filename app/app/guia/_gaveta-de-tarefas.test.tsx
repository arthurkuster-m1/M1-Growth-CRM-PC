import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.fn();
vi.mock("@/lib/api/client", () => ({ apiClient: { post: (...a: unknown[]) => post(...a) } }));

import type { ContextoDaTrilha } from "@/lib/guia/trilha-calculos";

import { GavetaDeTarefas, dataBR } from "./_gaveta-de-tarefas";

const ctx: ContextoDaTrilha = {
  tipo: "completa",
  motores: ["pago"],
  fechamento: ["reuniao"],
  temTime: true,
};
const nenhuma: ReadonlySet<string> = new Set();

function montar(extra: Partial<React.ComponentProps<typeof GavetaDeTarefas>> = {}) {
  const onFechar = vi.fn();
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={qc}>
      <GavetaDeTarefas
        fase={1}
        ctx={ctx}
        feitas={nenhuma}
        passosFeitos={nenhuma}
        tarefas={{}}
        inicioDaFase="2026-12-01"
        onFechar={onFechar}
        {...extra}
      />
    </QueryClientProvider>,
  );
  return { onFechar };
}

beforeEach(() => {
  post.mockReset();
  post.mockResolvedValue({ data: { criadas: [{ acaoId: "F1.ON.03", taskId: "t1" }] } });
});

describe("GavetaDeTarefas", () => {
  it("mostra quantas tarefas serão criadas e a lista, com o prazo contado do início", () => {
    montar();
    expect(
      screen.getByRole("dialog", { name: /Tarefas da Fase 1 · Estruturação/ }),
    ).toBeInTheDocument();
    const lista = screen.getByRole("list", { name: "Tarefas que serão criadas" });
    const funil = within(lista)
      .getByText("Mapear o funil atual e a estratégia de vendas")
      .closest("li")!;
    expect(within(funil).getByText("Até 01/12/2026")).toBeInTheDocument();
    expect(within(funil).getByText(/Onboarding · Agência/)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/tarefas serão criadas/);
  });

  it("mudar a data de início muda os prazos", () => {
    montar();
    fireEvent.change(screen.getByLabelText("Início da fase"), { target: { value: "2026-12-10" } });
    const lista = screen.getByRole("list", { name: "Tarefas que serão criadas" });
    const funil = within(lista)
      .getByText("Mapear o funil atual e a estratégia de vendas")
      .closest("li")!;
    expect(within(funil).getByText("Até 10/12/2026")).toBeInTheDocument();
  });

  it("ação que já tem tarefa não entra de novo e é avisada", () => {
    montar({ tarefas: { "F1.ON.03": { taskId: "x", status: "pending", prazo: "2026-12-01" } } });
    expect(
      screen.queryByText("Mapear o funil atual e a estratégia de vendas"),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(/1 ação já tem tarefa/);
  });

  it("criar manda a fase, o início, o contexto e só os ids das ações da prévia", async () => {
    const user = userEvent.setup();
    const { onFechar } = montar();
    await user.click(screen.getByRole("button", { name: /^Criar \d+ tarefas$/ }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, corpo] = post.mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe("/api/v1/guia/trilha/tarefas");
    expect(corpo).toMatchObject({
      fase: 1,
      inicio: "2026-12-01",
      contexto: { tipo: "completa", motores: ["pago"], fechamento: ["reuniao"], temTime: true },
    });
    const ids = corpo.acoes as string[];
    expect(ids).toContain("F1.ON.03");
    expect(ids).not.toContain("F1.PO.09"); // a validação da oferta é opcional
    await waitFor(() => expect(onFechar).toHaveBeenCalled());
  });

  it("sem nada para criar, o botão fica desligado", () => {
    montar({
      feitas: new Set(),
      passosFeitos: new Set(),
      tarefas: Object.fromEntries(
        [
          "F1.ON.01",
          "F1.ON.02",
          "F1.ON.03",
          "F1.ON.04",
          "F1.ON.05",
          "F1.ON.06",
          "F1.ON.07",
          "F1.ON.08",
          "F1.PO.01",
          "F1.PO.02",
          "F1.PO.03",
          "F1.PO.04",
          "F1.PO.05",
          "F1.PO.06",
          "F1.PO.07",
          "F1.PO.08",
          "F1.MK.01",
          "F1.MK.02",
          "F1.MK.03",
          "F1.MK.04",
          "F1.MK.05",
          "F1.MK.06",
          "F1.MK.07",
          "F1.MK.08",
          "F1.VE.01",
          "F1.VE.02",
          "F1.VE.03",
          "F1.VE.04",
          "F1.VE.05",
          "F1.FI.01",
          "F1.FI.02",
          "F1.FI.03",
          "F1.FI.04",
          "F1.FI.05",
        ].map((id) => [id, { taskId: "x", status: "pending", prazo: null }]),
      ),
    });
    expect(screen.getByRole("button", { name: "Criar 0 tarefas" })).toBeDisabled();
  });

  it("data inválida avisa e não deixa criar", () => {
    montar();
    fireEvent.change(screen.getByLabelText("Início da fase"), { target: { value: "" } });
    expect(screen.getByRole("alert")).toHaveTextContent(/data de início válida/);
    expect(screen.getByRole("button", { name: /^Criar 0 tarefas$/ })).toBeDisabled();
  });

  it("falha do servidor não fecha a gaveta", async () => {
    post.mockRejectedValue(new Error("falhou"));
    const user = userEvent.setup();
    const { onFechar } = montar();
    await user.click(screen.getByRole("button", { name: /^Criar \d+ tarefas$/ }));
    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(onFechar).not.toHaveBeenCalled();
  });
});

describe("dataBR", () => {
  it("vira dia/mês/ano", () => {
    expect(dataBR("2026-12-01")).toBe("01/12/2026");
  });
});
