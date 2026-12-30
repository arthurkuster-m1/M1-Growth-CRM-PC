import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock("@/lib/api/client", () => ({ apiClient: api }));
vi.mock("@/hooks/auth/AuthProvider", () => ({
  useActiveOrgSeguro: () => ({ role: "manager" }),
  useUsuarioSeguro: () => ({ is_platform_admin: false }),
}));
vi.mock("@/hooks/auth/usePlano", () => ({ usePlanoAbre: () => true }));

import { IniciarReuniao } from "../treino/ModoReuniao";
import { TelaDoCliente } from "./TelaDoCliente";

/** Duas janelas do mesmo navegador: quem fala não se ouve. */
class Canal {
  static todos = new Set<Canal>();
  onmessage: ((e: { data: unknown }) => void) | null = null;
  constructor(readonly name: string) {
    Canal.todos.add(this);
  }
  postMessage(data: unknown) {
    for (const c of [...Canal.todos])
      if (c !== this && c.name === this.name)
        setTimeout(() => act(() => c.onmessage?.({ data })), 0);
  }
  close() {
    Canal.todos.delete(this);
  }
}

const arq = (n: number) => `00000000-0000-4000-8000-00000000000${n}-slide-00${n}.webp`;
const apresentacao = {
  nome: "Proposta",
  slides: [
    { arquivo: arq(1), etapa: "Abertura" },
    { arquivo: arq(2), etapa: null },
    { arquivo: arq(3), etapa: "Investimento" },
  ],
};
let slides: typeof apresentacao | null;
beforeEach(() => {
  Canal.todos.clear();
  vi.stubGlobal("BroadcastChannel", Canal);
  localStorage.clear();
  slides = apresentacao;
  api.get.mockImplementation(async (url: string) => ({
    data: url.includes("apresentacoes")
      ? { apresentacao: slides }
      : { editadas: {}, tecnicasEditadas: {} },
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const guia = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <IniciarReuniao
        id="c1"
        tipo="t1"
        titulo="Reunião"
        quando="hoje"
        cliente={{ nome: "Ana Souza", telefone: null }}
        link={null}
        etapas={[
          { titulo: "Abertura", falas: ["Oi."] },
          { titulo: "Motivo", falas: ["Por quê?"] },
          { titulo: "Investimento", falas: ["São mil."] },
        ]}
        vendas
      />
    </QueryClientProvider>,
  );
const botao = (name: string | RegExp) => screen.getByRole("button", { name });
const naTela = (n: number) => screen.findByRole("img", { name: `Slide ${n} de 3`, hidden: true });

it("o guia passa o slide na janela do cliente, pela etapa e pelas setas; e a janela avisa o guia", async () => {
  const abrir = vi.spyOn(window, "open").mockReturnValue({} as Window);
  guia();
  fireEvent.click(botao("Modo reunião"));
  fireEvent.click(await screen.findByRole("button", { name: "Abrir a apresentação" }));
  expect(abrir.mock.calls[0]![0]).toBe("/apresentar/c1");

  const cliente = render(<TelaDoCliente reuniao="c1" />);
  await naTela(1);
  expect(cliente.container.textContent).not.toContain("Ana");
  await screen.findByRole("button", { name: "Mostrar a apresentação" });

  fireEvent.click(botao("Iniciar reunião"));
  fireEvent.click(botao("Próximo slide"));
  await naTela(2);
  // Motivo não tem slide: o cliente continua vendo o mesmo.
  fireEvent.click(botao("Já falei, próxima"));
  await act(() => new Promise((r) => setTimeout(r, 20)));
  await naTela(2);
  fireEvent.click(botao("Já falei, próxima"));
  await naTela(3);

  fireEvent.keyDown(window, { key: "ArrowLeft" });
  await naTela(2);
  await screen.findByRole("button", { name: "Slide 2 de 3" });

  // A janela do cliente fechou: o botão de abrir volta para o guia.
  act(() => void window.dispatchEvent(new Event("pagehide")));
  await waitFor(() => botao("Abrir a apresentação"));
});

it("o guia recarregou no meio: continua no mesmo slide, e a janela do cliente segue ligada", async () => {
  localStorage.setItem(
    "vendas:reuniao:c1",
    JSON.stringify({ etapa: 1, inicio: Date.now() - 1000, slide: 1 }),
  );
  render(<TelaDoCliente reuniao="c1" />);
  screen.getByText(/Abra o modo reunião/);
  guia();
  fireEvent.click(botao("Continuar reunião"));
  await naTela(2);
  await screen.findByRole("button", { name: "Slide 2 de 3" });
});

it("sem apresentação, o gerente vê onde enviar, e o guia segue sem slides", async () => {
  slides = null;
  guia();
  fireEvent.click(botao("Modo reunião"));
  expect(await screen.findByRole("link", { name: /Envie o PDF/ })).toHaveAttribute(
    "href",
    "/app/vendas/roteiro",
  );
  fireEvent.click(botao("Iniciar reunião"));
  expect(screen.queryByRole("region", { name: "Slides" })).toBeNull();
});
