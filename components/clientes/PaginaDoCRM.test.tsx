import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MODELO_PADRAO } from "@/lib/crm/modelo";

let listaUnica = false;
let visao: string | null = null;

vi.mock("next/navigation", () => ({
  usePathname: () => "/app/clientes",
  useSearchParams: () => new URLSearchParams(visao ? { visao } : {}),
}));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useActiveOrg: () => ({ role: "admin" }),
  useActiveOrgSeguro: () => ({ role: "admin" }),
}));
vi.mock("@/hooks/crm/useModeloDeCrm", () => ({
  useModeloDeCrm: () => ({ ...MODELO_PADRAO, lista_unica: listaUnica }),
}));
vi.mock("@/components/clientes/ClientesCRM", () => ({
  ClientesCRM: ({ modo }: { modo: string }) => <div data-testid="tela">{modo}</div>,
}));
vi.mock("@/components/clientes/LixeiraDoCRM", () => ({ LixeiraDoCRM: () => null }));
vi.mock("@/components/crm-simples/CrmSimples", () => ({ CrmSimples: () => null }));
vi.mock("@/components/vendas/VendasCRM", () => ({ VendasCRM: () => null }));

import { PaginaDoCRM } from "./PaginaDoCRM";

const abas = () => screen.getAllByRole("tab").map((a) => a.textContent);

describe("as abas do CRM", () => {
  beforeEach(() => {
    listaUnica = false;
    visao = null;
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
});
