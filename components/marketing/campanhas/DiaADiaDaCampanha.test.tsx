import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DiaADiaDaCampanha } from "./DiaADiaDaCampanha";

const get = vi.fn();
const post = vi.fn();
const patch = vi.fn();
vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (...a: unknown[]) => get(...a),
    post: (...a: unknown[]) => post(...a),
    patch: (...a: unknown[]) => patch(...a),
  },
}));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useAuth: () => ({ activeOrg: { orgId: "org1", role: "admin" } }),
}));

const soLeads = {
  id: "v1",
  organization_id: "org1",
  screen_key: "dia-a-dia-trafego_pago",
  name: "Só leads",
  type: "tabela",
  config: { ordem: ["cpl", "leads"], visiveis: { cpl: true, leads: true } },
  position: 1,
  editavel: true,
};

beforeEach(() => {
  window.localStorage.clear();
  get.mockResolvedValue({ data: { views: [soLeads] } });
});
afterEach(() => {
  cleanup();
  get.mockReset();
  post.mockReset();
  patch.mockReset();
});

function mostrar(podeEditar = true) {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <DiaADiaDaCampanha
        canal="trafego_pago"
        campanha={{ start_date: "2026-12-30", end_date: "2026-12-31", continuous: false }}
        funilDefinido
        automatico={{ chaves: [], investimento: false }}
        podeEditar={podeEditar}
        dias={[
          {
            day: "2026-12-30",
            impressions: 1000,
            reach: 800,
            link_clicks: 50,
            lp_views: 40,
            leads: 10,
            spend: 100,
            extras: {},
            source: "meta",
          },
        ]}
      />
    </QueryClientProvider>,
  );
}

const cabecalhos = () =>
  within(screen.getByRole("table"))
    .getAllByRole("columnheader")
    .map((th) => th.textContent);

describe("padrões de colunas do Dia a dia", () => {
  it("abre no Simples e um clique mostra o Completo, na ordem do funil", () => {
    mostrar();
    expect(cabecalhos()).toHaveLength(9);
    fireEvent.click(screen.getByRole("button", { name: "Completo" }));
    expect(cabecalhos().slice(0, 9)).toEqual([
      "Dia",
      "Investido",
      "Impressões",
      "CPM",
      "Alcance",
      "Frequência",
      "Cliques no link",
      "CTR",
      "CPC",
    ]);
  });

  it("abre o padrão salvo e lembra dele ao voltar", async () => {
    mostrar();
    fireEvent.click(await screen.findByRole("button", { name: "Só leads" }));
    expect(cabecalhos()).toEqual(["Dia", "CPL", "Leads (CRM)"]);
    cleanup();
    mostrar();
    await waitFor(() => expect(cabecalhos()).toEqual(["Dia", "CPL", "Leads (CRM)"]));
  });

  it("mudar uma coluna não altera o padrão até salvar; desfazer volta", async () => {
    mostrar();
    fireEvent.click(await screen.findByRole("button", { name: "Só leads" }));
    fireEvent.click(screen.getByRole("button", { name: /^Colunas/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: "CPL" }));
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
    expect(cabecalhos()).toEqual(["Dia", "Leads (CRM)"]);
    expect(patch).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByRole("button", { name: "Desfazer" }));
    expect(cabecalhos()).toEqual(["Dia", "CPL", "Leads (CRM)"]);
  });

  it("salva as colunas da tela como um padrão novo e já o abre", async () => {
    post.mockImplementation((_url: string, corpo: Record<string, unknown>) =>
      Promise.resolve({ data: { view: { ...soLeads, ...corpo, id: "v2", position: 2 } } }),
    );
    mostrar();
    fireEvent.click(screen.getByRole("button", { name: "Completo" }));
    fireEvent.click(screen.getByRole("button", { name: "Novo padrão" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Nome do padrão" }), {
      target: { value: "Reunião" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar" }));
    const novo = await screen.findByRole("button", { name: "Reunião" });
    await waitFor(() => expect(novo).toHaveAttribute("aria-pressed", "true"));
    expect(post.mock.calls[0]![1]).toMatchObject({
      screen_key: "dia-a-dia-trafego_pago",
      name: "Reunião",
    });
  });

  it("quem só vê troca de padrão, mas não cria", async () => {
    mostrar(false);
    expect(await screen.findByRole("button", { name: "Só leads" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Novo padrão" })).toBeNull();
  });
});
