/** O Modo prospecção: o alto da ficha, a barra de baixo e o agendamento como resultado rápido. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  get: vi.fn(async () => ({ data: { melhor: null } })),
  put: vi.fn(async () => ({ data: {} })),
  patch: vi.fn(async () => ({ data: {} })),
  post: vi.fn(async () => ({ data: {} })),
}));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));
vi.mock("@/hooks/auth/usePlano", () => ({ usePlanoAbre: () => true }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/components/clientes/ConfigDaProspeccaoDialog", () => ({
  useAbordagensDasCampanhas: () => ({ data: [] }),
}));
vi.mock("@/components/clientes/AgendarNaProspeccao", () => ({
  AgendarNaProspeccao: (p: {
    contactId: string;
    leadId: string;
    aoMarcar: (dia: string) => void;
  }) => (
    <button type="button" onClick={() => p.aoMarcar("2027-01-15")}>
      marcar {p.contactId} {p.leadId}
    </button>
  ),
}));

import { ModoProspeccao, type LeadDaProspeccao } from "./ModoProspeccao";
import { CONFIG_PADRAO_DA_PROSPECCAO } from "@/lib/leads/config-de-prospeccao";

const lead = (n: number): LeadDaProspeccao => ({
  chave: `k${n}`,
  leadId: `lead-${n}`,
  contactId: `contato-${n}`,
  funilId: "f",
  funilNome: "Prospecção",
  etapaId: "e1",
  campanhaId: null,
  nome: `Cliente ${n}`,
  titulo: `Negócio ${n}`,
  telefone: "+5511999990000",
  email: n === 1 ? null : "dois@exemplo.com",
  instagram: null,
  conversaId: null,
  produto: "",
  campanha: "",
  responsavel: "",
  comentarios: "",
  proximaAcao: "",
  proximaAcaoEm: null,
  tentativas: 0,
  ultimaTentativa: null,
});
const fechar = vi.fn();
const tela = (itens: LeadDaProspeccao[]) => (
  <QueryClientProvider client={new QueryClient()}>
    <ModoProspeccao
      itens={itens}
      config={CONFIG_PADRAO_DA_PROSPECCAO}
      etapasDe={() => [{ id: "e1", rotulo: "Novo", cor: "gray" }]}
      aoMoverEtapa={vi.fn()}
      aoFechar={fechar}
      aoPerder={vi.fn()}
      aoAbrirOportunidade={vi.fn()}
    />
  </QueryClientProvider>
);

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("Modo prospecção", () => {
  it("Voltar e Avançar ficam na barra de baixo; no último, o botão vira Concluir", () => {
    render(tela([lead(1), lead(2)]));
    const barra = screen.getByTestId("barra-da-prospeccao");
    expect(barra.textContent).toBe("VoltarAvançar");
    expect(screen.getByRole("button", { name: "Voltar" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Avançar" }));
    expect(screen.getByText("Negócio 2")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Concluir" }));
    expect(fechar).toHaveBeenCalled();
  });

  it("o comentário rápido está sempre à vista e grava com Enter", async () => {
    render(tela([lead(1)]));
    const campo = screen.getByLabelText("Comentário rápido");
    campo.focus();
    fireEvent.change(campo, { target: { value: "Pediu proposta" } });
    fireEvent.keyDown(campo, { key: "Enter" });
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith("/api/v1/vendas/lead-1", { notes: "Pediu proposta" }),
    );
    expect(screen.getByText("Adicionar e-mail")).toBeTruthy();
  });

  it("agendamento: só registra o resultado depois de marcado, com o dia da reunião", async () => {
    render(tela([lead(1)]));
    fireEvent.click(screen.getByRole("button", { name: /Fazer agendamento/ }));
    expect(api.post).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("marcar contato-1 lead-1"));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith("/api/v1/leads/lead-1/proxima-acao", {
        proxima_acao: "Reunião marcada na agenda",
        proxima_acao_em: "2027-01-15",
      }),
    );
    expect(api.post).toHaveBeenCalledWith(
      "/api/v1/contacts/contato-1/atividades",
      expect.objectContaining({ resultado: "Atendeu — reunião agendada", lead_id: "lead-1" }),
    );
  });

  it("o lead que sai da fila continua na tela até a pessoa avançar", () => {
    const { rerender } = render(tela([lead(1), lead(2)]));
    rerender(tela([lead(2)]));
    expect(screen.getByText("Negócio 1")).toBeTruthy();
  });
});
