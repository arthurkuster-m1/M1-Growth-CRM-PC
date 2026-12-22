import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { PaginaDaPeca } from "@/components/conteudo/PaginaDaPeca";

const api = vi.hoisted(() => ({ patch: vi.fn(async () => ({})), post: vi.fn() }));
const PECA = {
  id: "44444444-4444-4444-8444-444444444444",
  numero: 1,
  titulo: "Nova peça",
  status: "rascunho",
  formato: null,
  canais: [],
  linha_editorial: null,
  origem: null,
  prioridade: null,
  data_prevista: null,
  versao: 0,
  enviado_em: null,
  aprovado_em: null,
  aprovado_pela_agencia: false,
  position: 1,
  blocos: [],
  legenda: "abcdefghij",
  criativos: [],
  producao: null,
  instrucoes: null,
};

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/lib/api/client", () => ({
  apiClient: {
    ...api,
    get: vi.fn(async (url: string) => {
      if (url.endsWith("/pecas"))
        return { data: { pecas: [PECA], linhas: [], canais: ["instagram"], pode_editar: true } };
      if (url.includes("/pecas/"))
        return {
          data: {
            peca: PECA,
            gancho_id: null,
            etapas: {},
            legenda_limite: 4,
            historico: [],
            pode_editar: true,
            org_id: "11111111-1111-4111-8111-111111111111",
          },
        };
      if (url.includes("/planejamento"))
        return { data: { hoje: "2026-12-22", planos: [], datas: [] } };
      if (url.endsWith("/playbook"))
        return { data: { playbook: {}, linhas: [], ganchos: [], usos: [], pode_editar: true } };
      if (url.endsWith("/resultados")) return { data: { resultados: [] } };
      return { data: { canais: [], instrucoes_padrao: null, modelos: [] } };
    }),
  },
}));

afterEach(cleanup);

describe("página da peça", () => {
  it("mostra os blocos, o que passou na legenda e marca o planejamento", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PaginaDaPeca id={PECA.id} de="calendario" />
      </QueryClientProvider>,
    );
    const planejamento = await screen.findByRole("button", { name: "Planejamento" });
    expect(planejamento.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(planejamento);
    expect(planejamento.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText(/10 de 4\s+caracteres\. Passou 6\./)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Criar gancho novo", hidden: true })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Planejamento: marcar como pronto" }));
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(`/api/v1/marketing/conteudo/pecas/${PECA.id}`, {
        etapas: { planejamento: true },
      }),
    );
    expect(planejamento.getAttribute("aria-expanded")).toBe("false");
  });
});
