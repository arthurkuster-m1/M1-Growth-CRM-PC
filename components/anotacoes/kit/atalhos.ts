/** Os gatilhos e atalhos de teclado do editor, como dados puros (o editor os liga; os testes conferem aqui sem precisar de tela). */

/** Os tipos de bloco que o Ctrl/Cmd+Shift+número (e o menu "Transformar em") sabem criar. */
export type TipoDeBloco = "texto" | "h1" | "h2" | "h3" | "tarefas" | "marcadores" | "numerada" | "toggle" | "toggle-h1" | "toggle-h2" | "toggle-h3" | "codigo" | "pagina";

/** Ctrl/Cmd+Shift+número, como no Notion: 0 texto · 1–3 títulos · 4 tarefas · 5 marcadores · 6 numerada · 7 toggle · 8 código · 9 nova página. */
export const TIPO_DO_NUMERO: Record<string, TipoDeBloco> = { "0": "texto", "1": "h1", "2": "h2", "3": "h3", "4": "tarefas", "5": "marcadores", "6": "numerada", "7": "toggle", "8": "codigo", "9": "pagina" };
export const NOME_DO_TIPO: Record<TipoDeBloco, string> = { texto: "Texto", h1: "Título 1", h2: "Título 2", h3: "Título 3", tarefas: "Lista de tarefas", marcadores: "Lista com marcadores", numerada: "Lista numerada", toggle: "Toggle", "toggle-h1": "H1 Toggle", "toggle-h2": "H2 Toggle", "toggle-h3": "H3 Toggle", codigo: "Código", pagina: "Nova página" };

/**
 * As teclas de cada transformação. `Mod` = Ctrl (Windows/Linux) ou ⌘ (Mac). Além do Ctrl/⌘+Shift+número pedido, vale também Ctrl/⌘+Alt+número:
 * no Mac, ⌘+Shift+3/4/5 são atalhos do sistema (captura de tela) e nunca chegam ao navegador.
 */
export const ATALHOS_DE_TRANSFORMACAO: { tecla: string; tipo: TipoDeBloco }[] = Object.entries(TIPO_DO_NUMERO).flatMap(([n, tipo]) => [{ tecla: `Mod-Shift-${n}`, tipo }, { tecla: `Mod-Alt-${n}`, tipo }]);

/** Gatilhos de markdown (o texto digitado antes do espaço) que ainda não existem no Tiptap ou que o Notion trata de outro jeito. */
export const GATILHO_TOGGLE = /^\s*>\s$/;               // "> " vira toggle (no Tiptap seria citação)
export const GATILHO_CITACAO = /^\s*["“”]\s$/;          // "\" " vira citação
