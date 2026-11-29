import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { raioXDasRespostas } from "@/lib/guia/raio-x";

const get = vi.fn();
const put = vi.fn();
vi.mock("@/lib/api/client", () => ({
  apiClient: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) },
}));

import { RaioXDoCliente } from "./_raio-x";

function montar() {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <RaioXDoCliente />
    </QueryClientProvider>,
  );
}
const linha = (rotulo: string) => screen.getByText(rotulo).closest("li") as HTMLElement;

beforeEach(() => {
  get.mockReset();
  put.mockReset();
  put.mockResolvedValue({ data: { campo: "nicho" } });
});

describe("Raio-X do cliente", () => {
  it("mostra os 13 campos, com o que veio das respostas e o selo 'Automático'", async () => {
    get.mockResolvedValue({
      data: {
        disponivel: true,
        campos: raioXDasRespostas({
          C2: { valor: "clinica" },
          I6: { valor: "Medo de passar vergonha" },
        }),
      },
    });
    montar();
    expect(await screen.findByRole("region", { name: "Raio-X do cliente" })).toBeInTheDocument();
    const nicho = linha("Nicho de atuação");
    expect(within(nicho).getByText("Clínica ou saúde")).toBeInTheDocument();
    expect(within(nicho).getByText("Automático")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(13);
    expect(within(linha("Verba disponível por mês")).getByText("Sem dado")).toBeInTheDocument();
  });

  it("sem respostas avisa para preencher as perguntas iniciais", async () => {
    get.mockResolvedValue({ data: { disponivel: true, campos: raioXDasRespostas({}) } });
    montar();
    expect(await screen.findByText(/Ainda sem respostas/)).toBeInTheDocument();
  });

  it("editar à mão manda o campo e o texto", async () => {
    get.mockResolvedValue({
      data: { disponivel: true, campos: raioXDasRespostas({ C2: { valor: "clinica" } }) },
    });
    const user = userEvent.setup();
    montar();
    const nicho = await screen.findByText("Nicho de atuação");
    const li = nicho.closest("li") as HTMLElement;
    await user.click(within(li).getByRole("button", { name: "Editar" }));
    const caixa = within(li).getByRole("textbox");
    await user.clear(caixa);
    await user.type(caixa, "Odontologia estética");
    await user.click(within(li).getByRole("button", { name: "Salvar" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/raio-x", {
        campo: "nicho",
        texto: "Odontologia estética",
      }),
    );
  });

  it("campo editado mostra 'Editado à mão' e deixa voltar ao automático", async () => {
    get.mockResolvedValue({
      data: {
        disponivel: true,
        campos: raioXDasRespostas({ C2: { valor: "clinica" } }, { nicho: "Odontologia estética" }),
      },
    });
    const user = userEvent.setup();
    montar();
    const li = (await screen.findByText("Nicho de atuação")).closest("li") as HTMLElement;
    expect(within(li).getByText("Editado à mão")).toBeInTheDocument();
    expect(within(li).getByText("Odontologia estética")).toBeInTheDocument();
    await user.click(within(li).getByRole("button", { name: "Voltar ao automático" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/raio-x", {
        campo: "nicho",
        texto: null,
      }),
    );
  });

  it("sem a migration mostra o Raio-X mas não deixa editar", async () => {
    get.mockResolvedValue({
      data: { disponivel: false, campos: raioXDasRespostas({ C2: { valor: "loja" } }) },
    });
    montar();
    expect(await screen.findByText(/migration 0711/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Editar" })).not.toBeInTheDocument();
    expect(within(linha("Nicho de atuação")).getByText("Loja")).toBeInTheDocument();
  });
});
