/** A página do compromisso: nada do que foi digitado se perde, e "Voltar ao modelo" vale mesmo. */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { Documento } from "@/lib/anotacoes/documento";

const patch = vi.hoisted(() => vi.fn(async (_url: string, _corpo: unknown) => ({ data: {} })));
vi.mock("@/lib/api/client", () => ({ apiClient: { patch } }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));
vi.mock("@/components/anotacoes/EditorDeTexto", () => ({
  EditorDeTexto: (p: { inicial: Documento; aoMudar: (d: Documento) => void }) => (
    <button type="button" onClick={() => p.aoMudar([...p.inicial, { type: "horizontalRule" }])}>
      {JSON.stringify(p.inicial)}
    </button>
  ),
}));

import { EditorDoCompromisso } from "@/components/agenda/EditorDoCompromisso";

const linha = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
const abrir = (salvos: unknown[] | null, notasAntigas: string | null = null) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EditorDoCompromisso
        id="c1"
        salvos={salvos}
        modelo={[linha("do modelo")]}
        notasAntigas={notasAntigas}
        podeEditar
        aoSalvar={() => undefined}
      />
    </QueryClientProvider>,
  );

beforeEach(() => patch.mockClear());

describe("editor do compromisso", () => {
  it("fechar logo depois de digitar grava o que faltava, uma vez só", async () => {
    const { unmount } = abrir(null);
    fireEvent.click(screen.getByText(/do modelo/));
    expect(patch).not.toHaveBeenCalled();
    unmount();
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    expect(patch.mock.calls[0]).toEqual([
      "/api/v1/agenda/agendamentos/c1/blocos",
      { blocos: [linha("do modelo"), { type: "horizontalRule" }] },
    ]);
  });
  it("só abrir e fechar não grava nada", () => {
    abrir(null).unmount();
    expect(patch).not.toHaveBeenCalled();
  });
  it("lê o que foi salvo no formato antigo e mostra as anotações antigas depois do modelo", () => {
    const { unmount } = abrir([{ id: "a", tipo: "texto", texto: "salvo antes" }]);
    expect(screen.getByText(/salvo antes/)).toBeTruthy();
    unmount();
    abrir(null, "anotado em papel");
    expect(screen.getByText(/do modelo.*Anotações anteriores.*anotado em papel/)).toBeTruthy();
  });
  it("voltar ao modelo troca o texto na tela e descarta o que estava para salvar", async () => {
    const { unmount } = abrir([linha("adaptado")]);
    fireEvent.click(screen.getByText(/adaptado/));
    fireEvent.click(screen.getByText("Voltar ao modelo do tipo"));
    expect(screen.getByText(/do modelo/)).toBeTruthy();
    await waitFor(() => expect(patch).toHaveBeenCalledTimes(1));
    unmount();
    expect(patch.mock.calls.map((c) => c[1])).toEqual([{ blocos: null }]);
  });
});
