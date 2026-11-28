import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import type { PerfilGravado } from "@/lib/guia/tipos";

import { VisaoDoGuia, rotuloDoPrazo } from "./_visao";

const perfil: PerfilGravado = {
  nicho: "clinica",
  modelos: ["agendamento"],
  jaTemOferta: false,
  objetivo: null,
  ticketMedioCents: null,
  metaLeadsMes: null,
  siteUrl: null,
  instagramUrl: null,
  googleNegocioUrl: null,
};

describe("VisaoDoGuia", () => {
  it("mostra as 3 fases e abre na fase atual, com o objetivo final", () => {
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    const fases = screen.getByRole("group", { name: "Fases" });
    expect(within(fases).getAllByRole("button")).toHaveLength(3);
    expect(screen.getByRole("heading", { name: /Fase 1 · Estruturação/ })).toBeInTheDocument();
    expect(screen.getByText(/estruturar sua empresa do zero/)).toBeInTheDocument();
  });

  it("o quadro tem uma coluna por área da fase", () => {
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    for (const area of [
      "Onboarding",
      "Produto e Oferta",
      "Marketing",
      "Vendas",
      "Financeiro e Metas",
    ]) {
      expect(screen.getByRole("region", { name: area })).toBeInTheDocument();
    }
  });

  it("trocar de fase troca o quadro (a Fase 2 tem os motores de aquisição)", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    await user.click(screen.getByRole("button", { name: /Fase 2/ }));
    expect(screen.getByRole("region", { name: "Motores de Aquisição" })).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Onboarding" })).not.toBeInTheDocument();
  });

  it("passo já detectado deixa a ação concluída", () => {
    const feitos = new Set(["P10", "P60"]);
    render(<VisaoDoGuia passosFeitos={feitos} perfil={perfil} />);
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    expect(within(onboarding).getAllByText("Concluída").length).toBeGreaterThanOrEqual(2);
  });

  it("o cartão abre e mostra quem faz, o prazo e a tela do app", async () => {
    const user = userEvent.setup();
    render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    const onboarding = screen.getByRole("region", { name: "Onboarding" });
    await user.click(within(onboarding).getByRole("button", { name: /Mapear o funil atual/ }));
    expect(within(onboarding).getByText(/Estratégia › Mapeamento do funil/)).toBeInTheDocument();
    expect(within(onboarding).getByText("Dia 1")).toBeInTheDocument();
  });

  it("a agenda só aparece nas configurações de quem fecha por reunião", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<VisaoDoGuia passosFeitos={new Set()} perfil={perfil} />);
    const vendas = screen.getByRole("region", { name: "Vendas" });
    await user.click(
      within(vendas).getByRole("button", { name: /Processo de vendas e follow-up/ }),
    );
    expect(within(vendas).getByText(/Google Agenda conectado/)).toBeInTheDocument();
    unmount();

    render(<VisaoDoGuia passosFeitos={new Set()} perfil={{ ...perfil, modelos: ["whatsapp"] }} />);
    const vendas2 = screen.getByRole("region", { name: "Vendas" });
    await user.click(
      within(vendas2).getByRole("button", { name: /Processo de vendas e follow-up/ }),
    );
    expect(within(vendas2).queryByText(/Google Agenda conectado/)).not.toBeInTheDocument();
  });
});

describe("rotuloDoPrazo", () => {
  it("fala em dias na Fase 1, dias da fase na 2 e ritmo no que se repete", () => {
    expect(rotuloDoPrazo(1, { dias: [3, 5] })).toBe("Dias 3 a 5");
    expect(rotuloDoPrazo(1, { dias: [1, 1] })).toBe("Dia 1");
    expect(rotuloDoPrazo(2, { dias: [20, 30] })).toBe("Dias 20 a 30 da fase");
    expect(rotuloDoPrazo(3, { recorrencia: "quinzenal" })).toBe("A cada 2 semanas");
    expect(rotuloDoPrazo(3, { sobDemanda: true })).toBe("Quando houver demanda");
  });
});
