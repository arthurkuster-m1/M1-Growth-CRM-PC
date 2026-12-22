import { pedirTexto } from "@/components/anotacoes/ds";
/**
 * O que é do TRECHO de texto selecionado (menu de texto): a cor da letra e do fundo (marca própria, só do trecho), Ctrl/⌘+K para link
 * e colar um endereço sobre o texto selecionado vira link. Negrito, itálico, sublinhado, tachado (Ctrl+Shift+S) e código (Ctrl+E) vêm do Tiptap.
 */
import { Extension, Mark, mergeAttributes } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { ehCor, type NomeDaCor } from "./blocos";

const atributoDeCor = (nome: string, dado: string) => ({
  default: null,
  parseHTML: (el: HTMLElement) => { const v = el.getAttribute(dado); return ehCor(v) ? v : null; },
  renderHTML: (a: Record<string, unknown>) => (ehCor(a[nome]) ? { [dado]: a[nome] } : {}),
});

export const CorDoTexto = Mark.create({
  name: "corDoTexto",
  addAttributes() { return { cor: atributoDeCor("cor", "data-cor"), fundo: atributoDeCor("fundo", "data-fundo") }; },
  parseHTML() { return [{ tag: "span[data-cor]" }, { tag: "span[data-fundo]" }]; },
  renderHTML({ HTMLAttributes }) { return ["span", mergeAttributes(HTMLAttributes), 0]; },
});

/** Muda a cor da letra e/ou do fundo do trecho (nulo tira); sem nenhuma das duas, a marca some. */
export function pintarTrecho(editor: Editor, mudanca: { cor?: NomeDaCor | null; fundo?: NomeDaCor | null }): boolean {
  const atual = editor.getAttributes("corDoTexto") as { cor?: NomeDaCor | null; fundo?: NomeDaCor | null };
  const novo = { cor: atual.cor ?? null, fundo: atual.fundo ?? null, ...mudanca };
  const c = editor.chain().focus();
  return (novo.cor || novo.fundo ? c.setMark("corDoTexto", novo) : c.unsetMark("corDoTexto")).run();
}

export const ehEndereco = (t: string) => /^(https?:\/\/|mailto:)\S+$/i.test(t.trim());

/** Pede o endereço e põe (ou tira) o link do trecho selecionado. */
export function alternarLink(editor: Editor): boolean {
  if (editor.isActive("link")) return editor.chain().focus().extendMarkRange("link").unsetLink().run();
  if (editor.state.selection.empty) return false;
  void pedirTexto("Endereço do link (https://…)", { titulo: "Link", placeholder: "https://…" }).then((t) => {
    const url = t?.trim();
    if (!url) return;
    editor.chain().focus().setLink({ href: /^[a-z][a-z0-9+.-]*:/i.test(url) ? url : `https://${url}` }).run();
  });
  return true;
}

export const KitTexto = Extension.create({
  name: "kitTexto",
  addKeyboardShortcuts() { return { "Mod-k": ({ editor }) => alternarLink(editor) }; },
  addProseMirrorPlugins() {
    const editor = this.editor;
    return [new Plugin({
      key: new PluginKey("colarEnderecoSobreTexto"),
      props: {
        handlePaste(view, evento) {
          const texto = evento.clipboardData?.getData("text/plain") ?? "";
          if (view.state.selection.empty || !ehEndereco(texto) || !editor.isEditable) return false;
          return editor.chain().setLink({ href: texto.trim() }).run();
        },
      },
    })];
  },
});
