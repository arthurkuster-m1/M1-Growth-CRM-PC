/**
 * O "kit Notion" do editor: o jeito de o teclado se comportar. Fica separado do editor para ser fácil de achar e de provar.
 *  · Enter: no fim de uma citação sai dela para um texto novo; num toggle FECHADO cria outro toggle abaixo (aberto: texto dentro dele, que é o padrão do Tiptap).
 *  · Backspace no começo de um título, citação ou código vira texto (como no Notion).
 *  · "> " vira toggle e "\" " vira citação; Ctrl/⌘+Shift+0…9 transformam o bloco atual (ver atalhos.ts).
 */
import { Extension, InputRule, wrappingInputRule } from "@tiptap/react";
import type { Editor } from "@tiptap/react";
import Blockquote from "@tiptap/extension-blockquote";
import { TextSelection } from "@tiptap/pm/state";
import { alternarToggles, backspaceSobeParaOTitulo, deleteTrazALinhaDeBaixo, linhaViraToggle, toggleMuda } from "./toggle";
import { limitesDe } from "./selecao";
import { ATALHOS_DE_TRANSFORMACAO, GATILHO_CITACAO, GATILHO_TOGGLE, type TipoDeBloco } from "./atalhos";

/** Citação sem o "> " do Tiptap (que aqui é toggle): o gatilho dela é o `"` + espaço. */
export const Citacao = Blockquote.extend({
  addInputRules() { return [wrappingInputRule({ find: GATILHO_CITACAO, type: this.type })]; },
});

const nomesAcima = (editor: Editor) => { const { $from } = editor.state.selection; return Array.from({ length: $from.depth + 1 }, (_, d) => $from.node(d).type.name); };

/** Tira o bloco de dentro de listas e citação (um nível por vez), sem sair de toggle, tabela ou colunas. */
function sairDeListasECitacao(editor: Editor) {
  for (let i = 0; i < 12; i++) {
    const nomes = nomesAcima(editor).reverse();
    const alvo = nomes.find((n) => n === "taskItem" || n === "listItem" || n === "blockquote");
    if (!alvo) return;
    const antes = editor.state.doc;
    if (alvo === "blockquote") editor.commands.lift("blockquote"); else editor.commands.liftListItem(alvo);
    if (editor.state.doc === antes) return;   // não saiu: para (evita laço)
  }
}

/** Transforma o bloco onde está o cursor no tipo pedido (os atalhos Ctrl/⌘+Shift+número). Devolve se fez algo. */
export function transformarBloco(editor: Editor, tipo: TipoDeBloco, criarSubpagina?: (() => Promise<string | null>) | null): boolean {
  if (!editor.isEditable) return false;
  if (editor.state.selection.$from.parent.type.name === "detailsSummary" && tipo !== "pagina") {
    // o cursor está no título de um toggle: dá para virar título comum, texto ou outro nível de toggle (o resto não se aplica a um título)
    const alvo = tipo === "texto" ? { titulo: 0 } : tipo === "h1" || tipo === "h2" || tipo === "h3" ? { titulo: Number(tipo.slice(1)) } : tipo === "toggle" ? { nivel: null } : tipo.startsWith("toggle-h") ? { nivel: Number(tipo.slice(-1)) } : null;
    const tr = alvo ? toggleMuda(editor.state, alvo) : null;
    if (!tr) return false;
    editor.view.dispatch(tr.scrollIntoView());
    editor.view.focus();
    return true;
  }
  if (tipo === "pagina") {
    if (!criarSubpagina) return false;
    void criarSubpagina().then((id) => { if (id) editor.chain().focus().insertContent({ type: "subpagina", attrs: { pageId: id } }).run(); });
    return true;
  }
  sairDeListasECitacao(editor);
  const c = editor.chain().focus();
  switch (tipo) {
    case "texto": return c.setParagraph().run();
    case "h1": return c.setHeading({ level: 1 }).run();
    case "h2": return c.setHeading({ level: 2 }).run();
    case "h3": return c.setHeading({ level: 3 }).run();
    case "tarefas": return c.toggleTaskList().run();
    case "marcadores": return c.toggleBulletList().run();
    case "numerada": return c.toggleOrderedList().run();
    case "toggle": return editor.chain().focus().command(({ tr }) => linhaViraToggle(tr)).run() || editor.chain().focus().setDetails().run();
    case "toggle-h1": case "toggle-h2": case "toggle-h3": {
      // título (ou texto) com texto vira o título de um toggle do nível pedido, com uma linha vazia dentro; linha vazia vira o toggle direto
      const nivel = Number(tipo.slice(-1));
      return editor.chain().focus().command(({ tr }) => linhaViraToggle(tr, nivel)).run() || editor.chain().focus().setDetails().updateAttributes("details", { open: true, nivel }).run();
    }
    case "codigo": return c.setCodeBlock().run();
  }
}

/** Sobra texto na linha depois de apagar o gatilho ("> ")? Então esse texto vira o título do toggle. */
const linhaTemTexto = (state: { doc: { resolve: (p: number) => { parent: { type: { name: string }; content: { size: number } } } } }, range: { from: number; to: number }) => { const p = state.doc.resolve(range.from).parent; return (p.type.name === "paragraph" && p.content.size - (range.to - range.from) > 0) || p.type.name === "heading"; };

export const KitNotion = Extension.create<{ criarSubpagina: (() => Promise<string | null>) | null }>({
  name: "kitNotion",
  priority: 1000,   // as teclas daqui vencem as padrão do Tiptap (que usa Ctrl+Shift+7/8/9 para outras coisas)
  addOptions() { return { criarSubpagina: null }; },

  addKeyboardShortcuts() {
    const atalhos: Record<string, () => boolean> = {};
    for (const { tecla, tipo } of ATALHOS_DE_TRANSFORMACAO) atalhos[tecla] = () => transformarBloco(this.editor, tipo, this.options.criarSubpagina);
    return {
      ...atalhos,

      Enter: ({ editor }) => {
        const { state } = editor;
        const { selection } = state;
        if (!selection.empty) return false;
        const { $from } = selection;
        // 1) Citação: Enter no fim da última linha dela sai para um texto novo logo abaixo (Shift+Enter continua dentro, como quebra de linha)
        for (let d = $from.depth - 1; d > 0; d--) {
          if ($from.node(d).type.name !== "blockquote") continue;
          const ehUltima = $from.index(d) === $from.node(d).childCount - 1;
          if (!ehUltima || $from.parent.type.name === "codeBlock" || $from.parentOffset !== $from.parent.content.size) return false;
          const depois = $from.after(d);
          const tr = state.tr.insert(depois, state.schema.nodes.paragraph!.create());
          tr.setSelection(TextSelection.near(tr.doc.resolve(depois + 1))).scrollIntoView();
          editor.view.dispatch(tr);
          return true;
        }
        // 2) Toggle FECHADO: Enter no título cria outro toggle abaixo, no mesmo nível (toggle aberto: o padrão, texto dentro dele)
        if ($from.parent.type.name === "detailsSummary") {
          const details = $from.node(-1);
          if (details.type.name !== "details" || details.attrs.open) return false;
          const depois = $from.after(-1);
          const { schema } = state;
          const novo = schema.nodes.details!.createAndFill(undefined, [schema.nodes.detailsSummary!.create(), schema.nodes.detailsContent!.createAndFill()!]);
          if (!novo) return false;
          const tr = state.tr.insert(depois, novo);
          tr.setSelection(TextSelection.near(tr.doc.resolve(depois + 2))).scrollIntoView();
          editor.view.dispatch(tr);
          return true;
        }
        return false;
      },

      // Ctrl/⌘+Enter: abre/fecha o toggle (ou todos os toggles selecionados)
      "Mod-Enter": ({ editor }) => {
        const l = limitesDe(editor.state);
        const tr = alternarToggles(editor.state, l ? { de: l.de, ate: l.ate } : null);
        if (!tr) return false;
        editor.view.dispatch(tr);
        return true;
      },

      // Delete no fim do título do toggle aberto: a primeira linha de dentro sobe para o título
      Delete: ({ editor }) => {
        const r = deleteTrazALinhaDeBaixo(editor.state);
        if (r === "nada") return true;
        if (!r) return false;
        editor.view.dispatch(r);
        return true;
      },

      Backspace: ({ editor }) => {
        // começo da primeira linha de dentro de um toggle: ela sobe e se junta ao título
        const sobe = backspaceSobeParaOTitulo(editor.state);
        if (sobe) { editor.view.dispatch(sobe); return true; }
        const { selection } = editor.state;
        if (!selection.empty || selection.$from.parentOffset !== 0) return false;
        const { $from } = selection;
        const pai = $from.parent.type.name;
        if (pai === "heading" || pai === "codeBlock") return editor.commands.setParagraph();         // no começo de um título ou código: vira texto
        for (let d = $from.depth - 1; d > 0; d--) {
          if ($from.node(d).type.name === "blockquote" && $from.index(d) === 0) return editor.commands.lift("blockquote");   // no começo da citação: sai dela
          if ($from.node(d).type.name === "listItem" || $from.node(d).type.name === "taskItem" || $from.node(d).type.name === "detailsContent") return false;
        }
        return false;
      },
    };
  },

  addInputRules() {
    return [
      // "> " vira toggle (o título dele fica vazio, pronto para escrever)
      // ">#", ">##", ">###" + espaço: título que recolhe (toggle heading)
      new InputRule({ find: /^\s*>(#{1,3})\s$/, handler: ({ state, chain, range, match }) => { const nivel = match[1]!.length; if (linhaTemTexto(state, range)) chain().deleteRange(range).command(({ tr }) => linhaViraToggle(tr, nivel)).run(); else chain().deleteRange(range).setDetails().updateAttributes("details", { open: true, nivel }).run(); } }),
      new InputRule({ find: GATILHO_TOGGLE, handler: ({ state, chain, range }) => { if (linhaTemTexto(state, range)) chain().deleteRange(range).command(({ tr }) => linhaViraToggle(tr)).run(); else chain().deleteRange(range).setDetails().run(); } }),
    ];
  },
});
