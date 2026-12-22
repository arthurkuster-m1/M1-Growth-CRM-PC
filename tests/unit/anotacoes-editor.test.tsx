// @vitest-environment jsdom
/**
 * O editor de Anotações é o do app Família Kuster: escreve-se direto na página (sem abrir bloco
 * nenhum), abre o que foi gravado nos formatos antigos e tem os blocos só do CRM.
 */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import EditorDeNotas, {
  itensDoMenu,
  type ControleDoEditor,
} from "@/components/anotacoes/EditorDeNotas";
import { textoDoDocumento } from "@/lib/anotacoes/busca";
import { blocoDoCrmEmBranco } from "@/lib/anotacoes/blocosDoCrm";
import { lerDocumento, type Documento } from "@/lib/anotacoes/documento";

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

function abrir(
  inicial: unknown,
  extra: { editavel?: boolean; aoMudar?: (d: Documento) => void } = {},
) {
  return render(
    <EditorDeNotas
      inicial={lerDocumento(inicial)}
      editavel={extra.editavel ?? true}
      paginas={[]}
      paginaId="p1"
      aoMudar={extra.aoMudar ?? (() => undefined)}
      aoAbrir={() => undefined}
      aoCriarSubpagina={async () => null}
      aoMudarIcone={() => undefined}
      aoRemoverSubpagina={() => undefined}
    />,
  );
}

describe("EditorDeNotas", () => {
  it("abre uma página gravada no formato da Estratégia", async () => {
    abrir([
      { id: "a", tipo: "texto", texto: "Reunião de segunda" },
      { id: "b", tipo: "titulo", nivel: 2, texto: "Pauta" },
    ]);
    await waitFor(() => expect(screen.getByText("Reunião de segunda")).toBeTruthy());
    expect(screen.getByRole("heading", { name: "Pauta" })).toBeTruthy();
  });

  it("a página é um texto só, já pronto para escrever: nenhum clique abre campo", async () => {
    abrir([{ type: "paragraph", content: [{ type: "text", text: "Primeira" }] }]);
    const texto = await screen.findByText("Primeira");
    expect(texto.closest('[contenteditable="true"]')).toBeTruthy();
    expect(document.querySelectorAll("textarea")).toHaveLength(0);
  });

  it("o bloco do CRM aparece com o texto editável e o lápis abre as opções", async () => {
    const ficha = { ...blocoDoCrmEmBranco("ficha", "f"), intro: "Padaria do Zé" };
    const aoMudar = vi.fn();
    abrir([{ type: "blocoCrm", attrs: { dados: ficha } }], { aoMudar });
    const campo = await screen.findByDisplayValue("Padaria do Zé");
    fireEvent.change(campo, { target: { value: "Padaria do João" } });
    await waitFor(() => expect(JSON.stringify(aoMudar.mock.lastCall)).toContain("Padaria do João"));
    fireEvent.click(screen.getByTestId("bloco-lapis"));
    expect(screen.getByRole("button", { name: "Concluir" })).toBeTruthy();
  });

  it("quem só lê vê tudo pronto, sem campo de edição", async () => {
    const ficha = { ...blocoDoCrmEmBranco("ficha", "f"), intro: "Padaria do Zé" };
    abrir(
      [
        { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "Contrato" }] },
        { type: "blocoCrm", attrs: { dados: ficha } },
      ],
      { editavel: false },
    );
    expect(await screen.findByRole("heading", { name: "Contrato" })).toBeTruthy();
    expect(await screen.findByText("Padaria do Zé")).toBeTruthy();
    expect(document.querySelector('[contenteditable="true"], textarea, input')).toBeNull();
  });

  it("o menu tem os blocos do CRM e não tem diagrama nem canvas", () => {
    const ids = itensDoMenu(
      async () => null,
      () => undefined,
    ).map((i) => i.id);
    expect(ids).toEqual(
      expect.arrayContaining(["oferta", "calculadora", "ficha", "paleta", "antes-depois"]),
    );
    expect(ids).not.toContain("diagrama");
    expect(ids).not.toContain("canvas");
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("no roteiro de uma peça há o bloco Anotação, e o gancho entra no começo", async () => {
    const ids = (comAnotacao: boolean) =>
      itensDoMenu(null, () => undefined, comAnotacao).map((i) => i.id);
    expect(ids(true)[0]).toBe("anotacao");
    expect(ids(false)).not.toContain("anotacao");
    expect(ids(true)).not.toContain("subpagina");

    let controle: ControleDoEditor | null = null;
    const aoMudar = vi.fn<(d: Documento) => void>();
    render(
      <EditorDeNotas
        inicial={lerDocumento([
          { id: "a", tipo: "texto", texto: "Fala" },
          { id: "b", tipo: "destaque", tom: "anotacao", texto: "Câmera lenta" },
        ])}
        editavel
        semPaginas
        comAnotacao
        paginas={[]}
        paginaId=""
        aoMudar={aoMudar}
        aoAbrir={() => undefined}
        aoCriarSubpagina={async () => null}
        aoRemoverSubpagina={() => undefined}
        aoReordenarSubpaginas={() => undefined}
        aoControle={(c) => {
          controle = c;
        }}
      />,
    );
    await screen.findByText("Anotação");
    expect(aoMudar).not.toHaveBeenCalled();
    const nos = (t: string) => lerDocumento([{ id: "x", tipo: "texto", texto: t }]);
    controle!.inserir(nos("Gancho"), "inicio");
    controle!.inserir(nos("Final"), "fim");
    const doc = aoMudar.mock.calls.at(-1)![0];
    expect(doc.map((n) => n.type)).toEqual([
      "paragraph",
      "paragraph",
      "callout",
      "paragraph",
      "paragraph",
    ]);
    expect(textoDoDocumento(doc)).toBe("Gancho\nFala\nCâmera lenta\nFinal");
    expect(doc[2]!.attrs?.interna).toBe(true);
    controle!.inserir(nos("Só isto"), "tudo");
    expect(textoDoDocumento(aoMudar.mock.calls.at(-1)![0])).toBe("Só isto");
  });
});
