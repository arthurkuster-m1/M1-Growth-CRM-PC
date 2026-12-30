// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ConvitesDaAgencia } from "@/components/agencia/ConvitesDaAgencia";
import { apiClient } from "@/lib/api/client";

vi.mock("@/lib/api/client", () => ({ apiClient: { get: vi.fn(), post: vi.fn() } }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));

const convite = (id: string, status: string) => ({
  id,
  email: `${id}@exemplo.com`,
  role: "manager",
  status,
  email_dispatched: true,
  expires_at: "2030-01-01T12:00:00.000Z",
  accept_url: `https://app.exemplo/${id}`,
});

const abrir = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ConvitesDaAgencia agencia="Agência Exemplo" />
    </QueryClientProvider>,
  );

describe("convites no Modo agência", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: [convite("ana", "pendente"), convite("bia", "aceito"), convite("caio", "revogado")],
    });
    vi.mocked(apiClient.post).mockReset();
  });

  it("lista só os convites que ainda esperam resposta", async () => {
    abrir();
    expect(await screen.findByText("ana@exemplo.com")).toBeTruthy();
    expect(screen.queryByText("bia@exemplo.com")).toBeNull();
    expect(screen.queryByText("caio@exemplo.com")).toBeNull();
  });

  it("envia o papel escolhido e entrega o link quando o e-mail não sai", async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: {
        sent: [
          {
            email: "novo@exemplo.com",
            accept_url: "https://app.exemplo/novo",
            email_dispatched: false,
            email_error: "not_configured",
          },
        ],
        failed: [],
      },
    });
    abrir();
    fireEvent.click(screen.getByRole("button", { name: "Convidar funcionário" }));
    fireEvent.change(screen.getByLabelText("E-mail"), { target: { value: "Novo@Exemplo.com" } });
    fireEvent.click(screen.getByRole("radio", { name: /Gestor/ }));
    fireEvent.click(screen.getByRole("button", { name: "Enviar convite" }));
    await waitFor(() =>
      expect(apiClient.post).toHaveBeenCalledWith("/api/v1/team/invite", {
        invitations: [{ email: "novo@exemplo.com", role: "manager" }],
      }),
    );
    expect(await screen.findByText("https://app.exemplo/novo")).toBeTruthy();
  });
});
