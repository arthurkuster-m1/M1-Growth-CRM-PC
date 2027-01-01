import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { PaginaDaLista } from "@/hooks/marketing/useLandingPages";
import { SEM_RESULTADO } from "@/lib/marketing/landing-pages-central";

import { CartaoDaLp } from "./CartaoDaLp";

vi.mock("@/hooks/auth/usePlano", () => ({ usePlanoAbre: () => true }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
afterEach(cleanup);

const pagina = {
  id: "p1",
  name: "Seletiva Vitória",
  url: "https://exemplo.com/vitoria",
  resultado: { ...SEM_RESULTADO, visitas: 1361, leads: 368, investido: 1834.26 },
} as unknown as PaginaDaLista;
const TODAS = ["visitas", "leads", "conversao", "cpl", "vendas", "faturamento"];

const mostrar = (visiveis: string[], p = pagina) =>
  render(
    <CartaoDaLp pagina={p} propriedades={null} visiveis={new Set(visiveis)} comSetas={false} />,
  );

describe("cartão da landing page", () => {
  it("mostra os resultados ligados na visualização", () => {
    mostrar(TODAS);
    expect(screen.getByText("1.361")).toBeInTheDocument();
    expect(screen.getByText("368")).toBeInTheDocument();
    expect(screen.getByText("27%")).toBeInTheDocument();
    expect(screen.getByText("Faturamento")).toBeInTheDocument();
  });
  it("o que se desliga some do cartão", () => {
    mostrar(["leads"]);
    expect(screen.getByText("Leads")).toBeInTheDocument();
    for (const r of ["Visitas", "Vendas", "Conversão", "Custo por lead", "Faturamento"]) {
      expect(screen.queryByText(r)).toBeNull();
    }
  });
  it("copiar e abrir ficam ao lado do título mesmo sem nenhuma propriedade ligada", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    mostrar([]);
    fireEvent.click(screen.getByRole("button", { name: /Copiar o link/ }));
    expect(writeText).toHaveBeenCalledWith("https://exemplo.com/vitoria");
    expect(screen.getByRole("link", { name: /em nova aba/ })).toHaveAttribute(
      "href",
      "https://exemplo.com/vitoria",
    );
  });
  it("sem link cadastrado, avisa em vez de mostrar botões que não abrem nada", () => {
    mostrar(TODAS, { ...pagina, url: "" });
    expect(screen.getByText("Sem link")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Copiar/ })).toBeNull();
  });
});
