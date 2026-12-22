/**
 * LOCALIZAR E SUBSTITUIR da página: acha o texto (com ou sem diferenciar maiúsculas, com ou sem palavra inteira), destaca todos os
 * resultados, anda de um em um e substitui — um, ou todos de uma vez (inclusive por nada, para apagar em massa). Tudo num único passo de
 * "desfazer". A busca olha cada bloco de texto separadamente: um achado nunca atravessa parágrafos nem cartões.
 */
import { Extension, type Editor } from "@tiptap/core";
import type { Node as NoPM } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet, type EditorView } from "@tiptap/pm/view";

export interface OpcoesDaBusca { maiusculas: boolean; palavraInteira: boolean }
export interface Achado { de: number; ate: number }
export const OPCOES_PADRAO: OpcoesDaBusca = { maiusculas: false, palavraInteira: false };

const escapar = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const LETRA = "\\p{L}\\p{N}_";

/** Todos os achados do documento, em ordem. Termo vazio = nenhum. */
export function acharNoDocumento(doc: NoPM, termo: string, opcoes: OpcoesDaBusca = OPCOES_PADRAO): Achado[] {
  if (!termo) return [];
  const corpo = escapar(termo);
  const re = new RegExp(opcoes.palavraInteira ? `(?<![${LETRA}])${corpo}(?![${LETRA}])` : corpo, opcoes.maiusculas ? "gu" : "giu");
  const achados: Achado[] = [];
  doc.descendants((no, pos) => {
    if (!no.isTextblock) return true;
    // texto do bloco + mapa de cada letra para a posição no documento; o que não é texto (menção, quebra de linha) vira um separador
    let texto = "";
    const mapa: number[] = [];
    no.forEach((filho, off) => {
      const ini = pos + 1 + off;
      if (filho.isText) { const t = filho.text ?? ""; for (let i = 0; i < t.length; i++) mapa.push(ini + i); texto += t; }
      else { mapa.push(ini); texto += "\n"; }
    });
    re.lastIndex = 0;
    for (let m = re.exec(texto); m; m = re.exec(texto)) {
      if (m[0].length === 0) { re.lastIndex++; continue; }
      achados.push({ de: mapa[m.index]!, ate: mapa[m.index + m[0].length - 1]! + 1 });
    }
    return false;
  });
  return achados;
}

export interface EstadoDaBusca { termo: string; opcoes: OpcoesDaBusca; achados: Achado[]; ativo: number; decos: DecorationSet }
export const chaveDaBusca = new PluginKey<EstadoDaBusca>("an-localizar");
type Meta = { termo?: string; opcoes?: OpcoesDaBusca; ativo?: number };

const vazio = (): EstadoDaBusca => ({ termo: "", opcoes: OPCOES_PADRAO, achados: [], ativo: 0, decos: DecorationSet.empty });
function montar(doc: NoPM, termo: string, opcoes: OpcoesDaBusca, ativoPedido: number): EstadoDaBusca {
  const achados = acharNoDocumento(doc, termo, opcoes);
  const ativo = achados.length === 0 ? 0 : Math.min(Math.max(0, ativoPedido), achados.length - 1);
  const decos = DecorationSet.create(doc, achados.map((a, i) => Decoration.inline(a.de, a.ate, { class: i === ativo ? "an-achado an-achado--ativo" : "an-achado" })));
  return { termo, opcoes, achados, ativo, decos };
}

export const Localizar = Extension.create<{ aoAbrir: () => void }>({
  name: "localizar",
  addOptions() { return { aoAbrir: () => undefined }; },
  addKeyboardShortcuts() {
    // Ctrl/⌘ + F (ou H) abre o painel em vez da busca do navegador, enquanto o cursor está no texto
    return { "Mod-f": () => { this.options.aoAbrir(); return true; }, "Mod-h": () => { this.options.aoAbrir(); return true; } };
  },
  addProseMirrorPlugins() {
    return [new Plugin<EstadoDaBusca>({
      key: chaveDaBusca,
      state: {
        init: vazio,
        apply(tr, antigo, _o, novo) {
          const meta = tr.getMeta(chaveDaBusca) as Meta | undefined;
          if (!meta && !tr.docChanged) return antigo;
          return montar(novo.doc, meta?.termo ?? antigo.termo, meta?.opcoes ?? antigo.opcoes, meta?.ativo ?? antigo.ativo);
        },
      },
      props: { decorations: (s) => chaveDaBusca.getState(s)?.decos ?? DecorationSet.empty },
    })];
  },
});

export const estadoDaBusca = (view: EditorView): EstadoDaBusca => chaveDaBusca.getState(view.state) ?? vazio();

function rolarAteOAtivo(view: EditorView) {
  const e = estadoDaBusca(view), a = e.achados[e.ativo];
  if (!a) return;
  try { const { node } = view.domAtPos(a.de); const el = node.nodeType === 3 ? node.parentElement : (node as HTMLElement); el?.scrollIntoView({ block: "center", behavior: "smooth" }); } catch { /* fora da tela: sem rolagem */ }
}
export function definirBusca(view: EditorView, termo: string, opcoes: OpcoesDaBusca, ativo = 0) {
  view.dispatch(view.state.tr.setMeta(chaveDaBusca, { termo, opcoes, ativo } satisfies Meta));
  rolarAteOAtivo(view);
}
export function limparBusca(view: EditorView) { try { definirBusca(view, "", estadoDaBusca(view).opcoes); } catch { /* o editor já foi fechado */ } }
export function irParaAchado(view: EditorView, passo: 1 | -1) {
  const e = estadoDaBusca(view); if (e.achados.length === 0) return;
  view.dispatch(view.state.tr.setMeta(chaveDaBusca, { ativo: (e.ativo + passo + e.achados.length) % e.achados.length } satisfies Meta));
  rolarAteOAtivo(view);
}
function trocar(tr: ReturnType<EditorView["state"]["tr"]["setMeta"]>, a: Achado, texto: string) {
  if (texto === "") tr.delete(a.de, a.ate); else tr.insertText(texto, a.de, a.ate);
}
/** Troca o achado em destaque; o próximo passa a ser o ativo. Devolve se trocou. */
export function substituirAtual(view: EditorView, texto: string): boolean {
  const e = estadoDaBusca(view), a = e.achados[e.ativo];
  if (!a || !view.editable) return false;
  const tr = view.state.tr; trocar(tr, a, texto);
  view.dispatch(tr);
  rolarAteOAtivo(view);
  return true;
}
/** Troca todos de uma vez (num só "desfazer"). `texto` vazio apaga. Devolve quantos. */
export function substituirTodos(view: EditorView, texto: string): number {
  const e = estadoDaBusca(view);
  if (e.achados.length === 0 || !view.editable) return 0;
  const tr = view.state.tr;
  for (let i = e.achados.length - 1; i >= 0; i--) trocar(tr, e.achados[i]!, texto);   // de trás para frente: as posições anteriores não mudam
  view.dispatch(tr);
  return e.achados.length;
}
export const viewDe = (editor: Editor) => editor.view;
