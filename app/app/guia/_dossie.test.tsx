import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

const get = vi.fn();
let editados: Record<string, string> = {};
vi.mock("@/lib/api/client", () => ({
  apiClient: {
    get: (url: string) =>
      url.endsWith("/guia/prompts")
        ? Promise.resolve({ data: { disponivel: true, podeEditar: true, editados } })
        : get(url),
  },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock("./_raio-x", () => ({ RaioXDoCliente: () => null }));
const baixar = vi.fn();
vi.mock("@/lib/guia/copiar", async (original) => ({
  ...(await original<typeof import("@/lib/guia/copiar")>()),
  baixarMarkdown: (...a: unknown[]) => baixar(...a),
}));

import { DossieEIa } from "./_dossie";

const abrir = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <DossieEIa />
    </QueryClientProvider>,
  );

beforeEach(() => {
  editados = {};
  get.mockReset();
  baixar.mockReset();
  get.mockResolvedValue({
    data: {
      markdown: "# Dossiê do projeto — Clínica Sorriso",
      caracteres: 37,
      tokensAproximados: 10,
      tamanho: "completo",
      geradoEm: "2026-12-24T12:00:00Z",
      empresa: "Clínica Sorriso",
    },
  });
});

it("Baixar dossiê abre as duas opções; a do Agency Machine leva o completo, o pedido e os prompts editados", async () => {
  editados = { persona: "O meu jeito de escrever a persona." };
  const user = userEvent.setup();
  abrir();
  await user.click(screen.getByRole("radio", { name: /Resumido/ }));
  await user.click(screen.getByRole("button", { name: "Baixar dossiê" }));
  expect(await screen.findByRole("menuitem", { name: /Para ler ou guardar/ })).toBeTruthy();
  await user.click(screen.getByRole("menuitem", { name: /Para o Agency Machine/ }));
  await waitFor(() => expect(baixar).toHaveBeenCalledTimes(1));
  expect(get.mock.calls[0]![0]).toContain("tamanho=completo");
  const [nome, texto] = baixar.mock.calls[0] as [string, string];
  expect(nome).toBe("dossie-clinica-sorriso-2026-12-24-agency-machine.md");
  expect(texto).toContain("tipo: dossie-crm-m1");
  expect(texto).toContain("# Dossiê do projeto — Clínica Sorriso");
  expect(texto).toContain("### persona\n\n`````text\nO meu jeito de escrever a persona.");
});

it("Para ler ou guardar baixa só o dossiê, no tamanho escolhido", async () => {
  const user = userEvent.setup();
  abrir();
  await user.click(screen.getByRole("radio", { name: /Resumido/ }));
  await user.click(screen.getByRole("button", { name: "Baixar dossiê" }));
  await user.click(await screen.findByRole("menuitem", { name: /Para ler ou guardar/ }));
  await waitFor(() => expect(baixar).toHaveBeenCalledTimes(1));
  expect(get.mock.calls[0]![0]).toContain("tamanho=resumido");
  expect(baixar.mock.calls[0]).toEqual([
    "dossie-clinica-sorriso-2026-12-24.md",
    "# Dossiê do projeto — Clínica Sorriso",
  ]);
});

it("Editar prompt no Dossiê: a tecla Esc fecha, e o rascunho continua lá ao reabrir", async () => {
  const user = userEvent.setup();
  abrir();
  await user.click(await screen.findByRole("button", { name: "Editar prompt" }));
  await user.type(screen.getByLabelText("Texto do prompt"), "RASCUNHO MEU");
  await user.keyboard("{Escape}");
  await waitFor(() => expect(screen.queryByLabelText("Texto do prompt")).toBeNull());
  await user.click(screen.getByRole("button", { name: "Editar prompt" }));
  expect((screen.getByLabelText("Texto do prompt") as HTMLTextAreaElement).value).toContain(
    "RASCUNHO MEU",
  );
});
