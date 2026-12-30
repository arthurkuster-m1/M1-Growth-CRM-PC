/**
 * FINANÇAS › CLIENTES em tabela: o cliente é o item mãe, as parcelas são os filhos, e os links que o
 * resto do app já usa (alerta, venda, lançamento) continuam abrindo no lugar certo.
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const rota = vi.hoisted(() => ({ busca: "", navegar: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/app/financas/clientes",
  useSearchParams: () => new URLSearchParams(rota.busca),
  useRouter: () => ({ push: rota.navegar, replace: rota.navegar }),
}));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useActiveOrg: () => ({ role: "owner" }),
  useUsuarioSeguro: () => ({ id: "u1" }),
}));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/hooks/motor/useCelular", () => ({ useCelular: () => false }));
vi.mock("@/hooks/inbox/useAssignableMembers", () => ({
  useAssignableMembers: () => ({ data: [{ user_id: "u1", full_name: "Duda" }] }),
}));
vi.mock("@/hooks/financeiro/useTaxasDePagamento", () => ({
  useRotuloDaForma: () => (f: string) => f,
  useTaxasDePagamento: () => ({ data: [] }),
}));
const vendas = vi.hoisted(() => ({
  pedirNovaVenda: vi.fn(),
  pedirPagamentoDaOportunidade: vi.fn(),
}));
vi.mock("@/lib/vendas-cliente", () => vendas);
vi.mock("./EditarLancamento", () => ({ EditarLancamento: () => null }));
vi.mock("./GerirParcela", () => ({
  GerirParcela: ({ l }: { l: { id: string } | null }) => (l ? <p>parcela {l.id}</p> : null),
}));
const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));

import { Clientes } from "./Clientes";
import type { VendaDaCarteira } from "@/lib/financas/clientes";
import { hoje } from "@/lib/financas/formato";
import { somarDias } from "@/lib/inicio/datas";

const dia = (n: number) => somarDias(hoje(), n);
const venda = (
  id: string,
  cliente: string,
  parcelas: Array<[string, number, "prevista" | "recebida"]>,
  extra: Partial<VendaDaCarteira> = {},
): VendaDaCarteira => ({
  id,
  contact_id: cliente.toLowerCase(),
  cliente,
  telefone: null,
  nome: `Venda de ${cliente}`,
  produtos: "",
  perdida: false,
  recorrente: false,
  recorrencia_ativa: false,
  meses: null,
  forma: "pix",
  parcelas: parcelas.map(([pid, n, status], i) => ({
    id: pid,
    number: i + 1,
    due_on: dia(n),
    paid_on: status === "recebida" ? dia(n) : null,
    amount_cents: 10_000 * (i + 1),
    status,
    forma: null,
  })),
  ...extra,
});
const VENDAS = [
  venda("v1", "Ana", [
    ["a1", -40, "recebida"],
    ["a2", -5, "prevista"],
  ]),
  venda(
    "v2",
    "Bia",
    [
      ["b1", -20, "recebida"],
      ["b2", 10, "prevista"],
    ],
    { recorrente: true, recorrencia_ativa: true, meses: 2 },
  ),
];

function abrir(busca = "") {
  rota.busca = busca;
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Clientes />
    </QueryClientProvider>,
  );
  return screen.findByRole("table");
}
const linhas = () => screen.getAllByRole("row").map((r) => r.textContent ?? "");
const filhas = () => [...document.querySelectorAll<HTMLElement>("[data-filha=linha]")];

beforeEach(() => {
  Element.prototype.scrollIntoView = vi.fn();
  api.get.mockImplementation((url: string) =>
    Promise.resolve({
      data: url.startsWith("/api/v1/financas/clientes")
        ? { vendas: VENDAS }
        : url.startsWith("/api/v1/saved-views")
          ? { views: [] }
          : { config: {} },
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Finanças › Clientes", () => {
  it("um cliente por linha, quem deve primeiro; abrir mostra as parcelas embaixo dele", async () => {
    await abrir();
    expect(linhas()[1]).toContain("Ana");
    expect(linhas()[1]).toContain("Atrasado");
    expect(linhas()[2]).toContain("Contrato com prazo");
    expect(filhas()).toHaveLength(0);

    fireEvent.click(screen.getByRole("button", { name: /^Ana/ }));
    expect(linhas()[2]).toContain("Venda de Ana");
    expect(filhas().map((f) => f.textContent)).toEqual([
      expect.stringContaining("Paga em"),
      expect.stringContaining("Venceu em"),
    ]);
    fireEvent.click(within(filhas()[1]!).getByRole("button", { name: /Parcela 2 de 2/ }));
    expect(screen.getByText("parcela a2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Editar a venda" }));
    expect(vendas.pedirPagamentoDaOportunidade).toHaveBeenCalledWith("v1");
    fireEvent.click(screen.getByRole("button", { name: "Nova venda para este cliente" }));
    expect(vendas.pedirNovaVenda).toHaveBeenCalledWith({ cliente: { id: "ana", nome: "Ana" } });
  });

  it("a aba de mensalidades mostra só quem tem mensalidade", async () => {
    await abrir("v=mensalidades");
    const corpo = linhas().join("|");
    expect(corpo).toContain("Bia");
    expect(corpo).not.toContain("Ana");
    expect(screen.getByRole("tab", { name: "Mensalidades" }).getAttribute("aria-selected")).toBe(
      "true",
    );
  });

  it("o link do alerta (?situacao=vencidas) deixa só quem deve, e só as parcelas vencidas", async () => {
    await abrir("situacao=vencidas");
    expect(screen.getByRole("button", { pressed: true, name: /^Vencido/ })).toBeTruthy();
    expect(linhas().join("|")).not.toContain("Bia");
    fireEvent.click(screen.getByRole("button", { name: /^Ana/ }));
    expect(filhas()).toHaveLength(1);
  });

  it("?parcela= abre o cliente dono dela, com a parcela em destaque", async () => {
    await abrir("parcela=b2");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Bia");
    expect(filhas()).toHaveLength(2);
    expect(linhas().join("|")).not.toContain("Ana");
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
  });

  it("?ver=parcelas lista todas as parcelas, pela data", async () => {
    await abrir("ver=parcelas");
    const corpo = linhas().slice(1, 5);
    expect(corpo.map((l) => l.slice(0, 3))).toEqual(["Ana", "Bia", "Ana", "Bia"]);
    fireEvent.click(screen.getAllByTitle("Abrir a parcela")[3]!);
    expect(screen.getByText("parcela b2")).toBeTruthy();
  });

  it("esconder uma coluna pelo cabeçalho vale na hora e fica guardado", async () => {
    await abrir();
    fireEvent.click(screen.getByRole("button", { name: "Meses ativos" }));
    fireEvent.click(await screen.findByRole("button", { name: "Ocultar coluna" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Meses ativos" })).toBeNull());
    await waitFor(
      () =>
        expect(api.put).toHaveBeenCalledWith("/api/v1/view-preferences/financas-clientes", {
          config: expect.objectContaining({
            visiveis: expect.objectContaining({ meses_ativos: false, ltv: true }),
          }),
        }),
      { timeout: 2000 },
    );
  });
});
