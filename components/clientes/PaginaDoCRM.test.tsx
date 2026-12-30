import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MODELO_PADRAO } from "@/lib/crm/modelo";

let listaUnica = false;
let avancado = true;
let visao: string | null = null;
let papel: "admin" | "agent" = "admin";
const redirect = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  redirect,
  usePathname: () => "/app/clientes",
  useSearchParams: () => new URLSearchParams(visao ? { visao } : {}),
}));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useActiveOrg: () => ({ role: "admin" }),
  useActiveOrgSeguro: () => ({ role: "admin" }),
  useAuthOpcional: () => ({ user: { is_platform_admin: false }, activeOrg: { role: papel } }),
}));
vi.mock("@/hooks/crm/useModeloDeCrm", () => ({
  useModeloDeCrm: () => ({
    ...MODELO_PADRAO,
    recursos: { ...MODELO_PADRAO.recursos, avancado },
    lista_unica: listaUnica,
  }),
}));
vi.mock("@/components/clientes/ClientesCRM", () => ({
  ClientesCRM: ({ modo }: { modo: string }) => <div data-testid="tela">{modo}</div>,
}));
vi.mock("@/components/clientes/LixeiraDoCRM", () => ({ LixeiraDoCRM: () => null }));
vi.mock("@/components/crm-simples/CrmSimples", () => ({ CrmSimples: () => null }));
vi.mock("@/components/vendas/VendasCRM", () => ({
  VendasCRM: () => <div data-testid="vendas-do-crm" />,
}));

import { PaginaDoCRM } from "./PaginaDoCRM";

const abas = () => screen.getAllByRole("tab").map((a) => a.textContent);

describe("as abas do CRM", () => {
  beforeEach(() => {
    listaUnica = false;
    avancado = true;
    visao = null;
    papel = "admin";
    redirect.mockClear();
  });

  it("quem entra no Financeiro gere as vendas lá: a aba e o link antigo levam para Clientes", () => {
    visao = "vendas";
    render(<PaginaDoCRM />);
    expect(screen.getByRole("tab", { name: "Vendas" }).getAttribute("href")).toBe(
      "/app/financas/clientes",
    );
    expect(redirect).toHaveBeenCalledWith("/app/financas/clientes");
    expect(screen.queryByTestId("vendas-do-crm")).toBeNull();
  });

  it("quem não entra no Financeiro continua consultando as vendas no CRM", () => {
    papel = "agent";
    visao = "vendas";
    render(<PaginaDoCRM />);
    expect(redirect).not.toHaveBeenCalled();
    expect(screen.getByTestId("vendas-do-crm")).toBeTruthy();
  });

  it("sem a lista única, nada muda: abre em Oportunidades", () => {
    render(<PaginaDoCRM />);
    expect(abas()).toEqual(["Oportunidades", "Vendas", "Clientes", "Listas", "Lixeira"]);
    expect(screen.getByTestId("tela").textContent).toBe("oportunidades");
  });

  it("com a lista única, Clientes abre primeiro e as Oportunidades ficam em Avançado", () => {
    listaUnica = true;
    render(<PaginaDoCRM />);
    expect(abas()).toEqual(["Clientes", "Vendas", "Listas", "Avançado", "Lixeira"]);
    expect(screen.getByTestId("tela").textContent).toBe("unica");
  });

  it("link antigo de Oportunidades continua chegando nelas", () => {
    listaUnica = true;
    visao = "oportunidades";
    render(<PaginaDoCRM />);
    expect(screen.getByRole("tab", { selected: true }).textContent).toBe("Avançado");
    expect(screen.getByTestId("tela").textContent).toBe("oportunidades");
  });

  it("com Avançado desligado, a aba some e o link antigo abre a lista de clientes", () => {
    listaUnica = true;
    avancado = false;
    visao = "oportunidades";
    render(<PaginaDoCRM />);
    expect(abas()).toEqual(["Clientes", "Vendas", "Listas", "Lixeira"]);
    expect(screen.getByRole("tab", { selected: true }).textContent).toBe("Clientes");
    expect(screen.getByTestId("tela").textContent).toBe("unica");
  });

  it("sem a lista única, desligar Avançado não tira a tela de Oportunidades", () => {
    avancado = false;
    render(<PaginaDoCRM />);
    expect(abas()).toContain("Oportunidades");
    expect(screen.getByTestId("tela").textContent).toBe("oportunidades");
  });
});
