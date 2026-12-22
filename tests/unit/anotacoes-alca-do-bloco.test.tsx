// @vitest-environment jsdom
/**
 * A alça dos 6 pontos é da LINHA em que o mouse está: levar o mouse do texto até ela não pode
 * trocar o item filho pelo item mãe (era o defeito: fora do texto valia o bloco da borda).
 */
import { render, waitFor } from "@testing-library/react";
import type { Editor } from "@tiptap/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";

import EditorDeNotas from "@/components/anotacoes/EditorDeNotas";
import { blocoNaCoordenada } from "@/components/anotacoes/kit/operacoes";
import type { NoDoDocumento } from "@/lib/anotacoes/documento";

const ALTURA = 20;

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  document.elementFromPoint ??= () => null;
});
afterEach(() => vi.restoreAllMocks());

const texto = (t: string): NoDoDocumento => ({
  type: "paragraph",
  content: [{ type: "text", text: t }],
});
const item = (type: string, t: string, ...filhos: NoDoDocumento[]): NoDoDocumento => ({
  type,
  content: [texto(t), ...filhos],
});
const lista = (type: string, ...content: NoDoDocumento[]): NoDoDocumento => ({ type, content });

/** O jsdom não desenha: cada linha de texto do editor ganha 20px de altura, uma embaixo da outra. */
function desenharLinhas() {
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement,
  ) {
    const linhas = [...document.querySelectorAll(".an-editor p, .an-editor summary")];
    const minhas = linhas.flatMap((l, i) => (this === l || this.contains(l) ? [i] : []));
    if (minhas.length === 0) return new DOMRect();
    return new DOMRect(100, minhas[0]! * ALTURA, 500, minhas.length * ALTURA);
  });
}

it("cada linha tem a própria alça, do texto até a margem", async () => {
  const { container } = render(
    <EditorDeNotas
      inicial={[
        texto("Solto"),
        lista(
          "taskList",
          item(
            "taskItem",
            "Mãe",
            lista(
              "taskList",
              item("taskItem", "Filha", lista("taskList", item("taskItem", "Neta"))),
              item("taskItem", "Outra filha"),
            ),
          ),
        ),
        lista("bulletList", item("listItem", "Ponto", lista("orderedList", item("listItem", "1")))),
        {
          type: "details",
          attrs: { open: true },
          content: [
            { type: "detailsSummary", content: [{ type: "text", text: "Tópico" }] },
            { type: "detailsContent", content: [texto("Dentro"), texto("Dentro 2")] },
          ],
        },
        { type: "callout", content: [texto("Destaque"), texto("Segunda linha")] },
        texto("Fim"),
      ]}
      editavel
      paginas={[]}
      paginaId="p"
      aoMudar={() => undefined}
      aoAbrir={() => undefined}
      aoCriarSubpagina={async () => null}
      aoRemoverSubpagina={() => undefined}
      aoReordenarSubpaginas={() => undefined}
    />,
  );
  await waitFor(() => expect(container.querySelectorAll(".an-editor p").length).toBeGreaterThan(5));
  const editor = (container.querySelector(".an-editor") as unknown as { editor: Editor }).editor;
  // O tópico só mostra o conteúdo depois do primeiro desenho; aqui ele é aberto à força.
  container.querySelectorAll("[hidden]").forEach((el) => el.removeAttribute("hidden"));
  desenharLinhas();

  const linhas = [...container.querySelectorAll(".an-editor p, .an-editor summary")];
  linhas.forEach((linha, i) => {
    const y = i * ALTURA + ALTURA / 2;
    // no texto, no recuo da lista e já na margem, onde a alça fica
    const achados = [300, 120, 20].map((x) => blocoNaCoordenada(editor, x, y));
    expect(new Set(achados).size, linha.textContent ?? "").toBe(1);
    const bloco = editor.state.doc.nodeAt(achados[0]!)!;
    expect(bloco.textContent.startsWith(linha.textContent ?? ""), linha.textContent ?? "").toBe(
      true,
    );
    expect(["taskList", "bulletList", "orderedList", "detailsContent"]).not.toContain(
      bloco.type.name,
    );
  });
});
