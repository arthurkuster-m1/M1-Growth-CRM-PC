import { Extension } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";

import { documentoDoMarkdown, pareceMarkdown } from "@/lib/anotacoes/blocos-simples";

/**
 * Colar um TEXTO em markdown (títulos com `#`, listas com `-`, cercas ```) vira os blocos de verdade.
 * Quando o que se cola já vem formatado (HTML, de um site ou documento), quem trata é o próprio editor.
 */
export const ColarMarkdown = Extension.create({
  name: "colarMarkdown",
  addProseMirrorPlugins() {
    const { editor } = this;
    return [
      new Plugin({
        props: {
          handlePaste(view, evento) {
            const dados = evento.clipboardData;
            const texto = dados?.getData("text/plain") ?? "";
            if (!view.editable || dados?.getData("text/html") || dados?.files.length) return false;
            if (view.state.selection.$from.parent.type.spec.code || !pareceMarkdown(texto)) {
              return false;
            }
            return editor.commands.insertContent(documentoDoMarkdown(texto));
          },
        },
      }),
    ];
  },
});
