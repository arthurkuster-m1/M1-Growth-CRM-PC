// @vitest-environment jsdom
/** A descrição da tarefa (e as notas da campanha) no editor de anotações, dentro da gaveta. */
import type { Editor } from "@tiptap/core";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { CampoDeDescricao } from "@/components/anotacoes/CampoDeDescricao";
import { useEditorNaJanela } from "@/components/anotacoes/useEditorNaJanela";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { LUGAR_DA_AGENDA } from "@/lib/anotacoes/midia/arquivos";
import { textoDaDescricao } from "@/lib/tarefas/descricao";

vi.mock("@/components/anotacoes/EditorDeNotasCarregavel", async () => ({
  EditorDeNotasCarregavel: (await import("@/components/anotacoes/EditorDeNotas")).default,
}));

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  Element.prototype.scrollIntoView ??= () => undefined;
  document.elementFromPoint ??= () => null;
  Range.prototype.getClientRects ??= () => [] as unknown as DOMRectList;
  Range.prototype.getBoundingClientRect ??= () => new DOMRect();
});
afterEach(cleanup);

const ANTIGA = JSON.stringify({
  v: 1,
  b: [
    { id: "a", tipo: "h2", texto: "Plano" },
    { id: "b", tipo: "todo", texto: "Ligar", marcado: true },
    { id: "c", tipo: "toggle", texto: "Mais", filhos: [{ id: "d", tipo: "texto", texto: "x" }] },
    { id: "e", tipo: "prompt", texto: "Escreva" },
  ],
});

async function editor(): Promise<Editor> {
  return waitFor(() => {
    const e = (document.querySelector(".an-editor") as (Element & { editor?: Editor }) | null)
      ?.editor;
    if (!e) throw new Error("o editor ainda não abriu");
    return e;
  });
}

const campo = (valor: string | null, aoSalvar: (t: string | null) => void, extra = {}) => (
  <CampoDeDescricao
    rotulo="Descrição"
    valor={valor}
    podeEditar
    aoSalvar={aoSalvar}
    limite={500_000}
    avisoDeTamanho="grande demais"
    lugar={LUGAR_DA_AGENDA}
    {...extra}
  />
);

describe("a descrição no editor novo", () => {
  it.each([null, "texto puro\ncom duas linhas", ANTIGA])(
    "abrir e fechar sem mexer não grava nada (%#)",
    async (valor) => {
      const aoSalvar = vi.fn();
      const { unmount } = render(campo(valor, aoSalvar));
      await editor();
      await act(() => new Promise((r) => setTimeout(r, 900)));
      unmount();
      expect(aoSalvar).not.toHaveBeenCalled();
    },
  );

  it("fechar logo depois de escrever grava o que faltava, uma vez só", async () => {
    const aoSalvar = vi.fn();
    const { unmount } = render(campo("começo", aoSalvar));
    const e = await editor();
    act(() => void e.commands.insertContentAt(e.state.doc.content.size, "fim"));
    expect(aoSalvar).not.toHaveBeenCalled();
    unmount();
    expect(aoSalvar).toHaveBeenCalledTimes(1);
    expect(textoDaDescricao(aoSalvar.mock.lastCall![0])).toBe("começo · fim");
  });

  it("grande demais: avisa e não grava", async () => {
    const aoSalvar = vi.fn();
    render(campo(null, aoSalvar, { limite: 100, aCadaTecla: true }));
    const e = await editor();
    act(() => void e.commands.insertContent("a".repeat(200)));
    expect((await screen.findByRole("alert")).textContent).toBe("grande demais");
    expect(aoSalvar).not.toHaveBeenCalled();
  });

  it("colar markdown vira blocos; com HTML na área de transferência, não se mete", async () => {
    render(campo(null, vi.fn()));
    const e = await editor();
    const colar = (dados: Record<string, string>) =>
      e.view.someProp("handlePaste", (f) =>
        f(
          e.view,
          {
            clipboardData: { getData: (t: string) => dados[t] ?? "", files: [], items: [] },
            preventDefault: () => undefined,
          } as unknown as ClipboardEvent,
          e.state.doc.slice(0, 0),
        ),
      );
    act(() => void colar({ "text/plain": "- a\n- b", "text/html": "<p>x</p>" }));
    expect(document.querySelector(".an-editor ul")).toBeNull();
    act(() => void colar({ "text/plain": "# Título\n- a\n- b" }));
    expect(document.querySelectorAll(".an-editor ul li")).toHaveLength(2);
  });
});

function Gaveta({ aoFechar }: { aoFechar: () => void }) {
  const naJanela = useEditorNaJanela(true);
  return (
    <Sheet open onOpenChange={(aberta) => !aberta && aoFechar()}>
      <SheetContent {...naJanela} aria-describedby={undefined}>
        <SheetTitle>Tarefa</SheetTitle>
      </SheetContent>
    </Sheet>
  );
}

it("com um menu do editor aberto, o Esc e o clique nele não fecham a gaveta", async () => {
  const aoFechar = vi.fn();
  render(<Gaveta aoFechar={aoFechar} />);
  await act(() => new Promise((r) => setTimeout(r, 0)));
  const menu = document.createElement("div");
  menu.className = "an-menu";
  document.body.append(menu);
  fireEvent.pointerDown(menu);
  fireEvent.click(menu);
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
  expect(aoFechar).not.toHaveBeenCalled();
  menu.remove();
  fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape" });
  expect(aoFechar).toHaveBeenCalledTimes(1);
});
