"use client";

/**
 * CARTÃO DE LINK (como a "menção de link" do Notion): um link vira um cartão com miniatura, título e site. No YouTube a miniatura vem do próprio
 * endereço (sem rede) e o título é buscado uma vez, quando o cartão aparece, e fica guardado no cartão. Outros sites mostram o nome do site e o endereço.
 */
import { useEffect } from "react";
import { Extension, type Editor, Node, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes, type NodeViewProps } from "@tiptap/react";
import { ArrowSquareOut, Link as LinkIcone, PlayCircle } from "@/lib/ui/icons";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { Node as PMNode } from "@tiptap/pm/model";
import { buscarTituloDaPagina, buscarTituloDoYoutube, dadosDoLink, ehHttp, linkDaLinha, linksDeVideoColados, youtubeId } from "@/lib/anotacoes/links";
import { atributosDeDom } from "./blocos";

function CartaoView({ node, updateAttributes, editor }: NodeViewProps) {
  const url = String(node.attrs.url ?? ""), titulo = String(node.attrs.titulo ?? ""), autor = String(node.attrs.autor ?? "");
  const { site, miniatura } = dadosDoLink(url), foto = String(node.attrs.miniatura ?? "") || miniatura;
  // título que faltava (cartão criado pela anotação rápida): busca uma vez e guarda no cartão (só quem pode editar grava)
  useEffect(() => {
    if (titulo || !youtubeId(url)) return;
    const ac = new AbortController();
    void buscarTituloDoYoutube(url, ac.signal).then((d) => { if (d && editor.isEditable && !editor.isDestroyed) updateAttributes({ titulo: d.titulo, autor: d.autor }); });
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, titulo]);
  return (
    <NodeViewWrapper className="an-link-no" contentEditable={false} {...atributosDeDom(node.attrs)}>
      <a className="an-link" href={ehHttp(url) ? url : undefined} target="_blank" rel="noopener noreferrer" data-testid="cartao-link">
        {foto ? <span className="an-link__foto"><img src={foto} alt="" loading="lazy" referrerPolicy="no-referrer" />{youtubeId(url) && <PlayCircle size={30} weight="fill" aria-hidden />}</span> : <span className="an-link__icone"><LinkIcone size={22} aria-hidden /></span>}
        <span className="an-link__texto">
          <b>{titulo || (youtubeId(url) ? "Vídeo do YouTube" : site)}</b>
          <small>{[site, autor].filter(Boolean).join(" · ")}</small>
          {!titulo && !youtubeId(url) && <small className="an-link__url">{url}</small>}
        </span>
        <ArrowSquareOut size={16} aria-hidden className="an-link__abrir" />
      </a>
    </NodeViewWrapper>
  );
}

export const CartaoDeLink = Node.create({
  name: "cartaoLink", group: "block", atom: true, selectable: true, draggable: true,
  addAttributes() {
    const texto = (nome: string, dado: string) => ({ default: "", parseHTML: (el: HTMLElement) => el.getAttribute(dado) ?? "", renderHTML: (a: Record<string, unknown>) => (a[nome] ? { [dado]: String(a[nome]) } : {}) });
    return { url: texto("url", "data-url"), titulo: texto("titulo", "data-titulo"), autor: texto("autor", "data-autor"), miniatura: texto("miniatura", "data-miniatura") };
  },
  parseHTML() { return [{ tag: "div[data-cartao-link]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-cartao-link": "" })]; },
  addNodeView() { return ReactNodeViewRenderer(CartaoView); },
});

type Forma = "texto" | "mencao" | "cartao" | "botao";
const ROTULO: Record<Forma, string> = { texto: "Texto", mencao: "Menção", cartao: "Cartão", botao: "Botão" };
type Achado = { forma: "cartao" | "inline"; from: number; to: number; pai: { from: number; to: number; vazio: boolean } | null };

/** Acha, perto de `de`, o cartão (ou o trecho com link/botão) desse endereço no documento. */
function achar(doc: PMNode, url: string, de: number): Achado | null {
  let melhor: Achado | null = null, dist = Infinity;
  doc.descendants((no, pos, pai) => {
    const d = Math.abs(pos - de);
    if (no.type.name === "cartaoLink" && no.attrs.url === url) { if (d < dist) { dist = d; melhor = { forma: "cartao", from: pos, to: pos + no.nodeSize, pai: null }; } }
    else if (no.isText && pai && no.marks.some((m) => (m.type.name === "link" || m.type.name === "botao") && m.attrs.href === url)) {
      if (d < dist) { dist = d; const ini = doc.resolve(pos).before(); melhor = { forma: "inline", from: pos, to: pos + no.nodeSize, pai: { from: ini, to: ini + pai.nodeSize, vazio: pai.childCount === 1 } }; }
    }
    return true;
  });
  return melhor;
}

const nomeDoSite = (url: string) => dadosDoLink(url).site;
let fecharEscolhaAnterior: (() => void) | null = null;
/** O aviso que aparece junto do link recém-colado: Texto | Menção | Cartão | Botão (como o menu de colar do Notion). Menção e Botão usam o título da página. */
function oferecerEscolha(editor: Editor, url: string, de: number, atual: Forma) {
  fecharEscolhaAnterior?.();
  const view = editor.view;
  const caixa = document.createElement("div");
  caixa.className = "an-colar"; caixa.setAttribute("role", "group"); caixa.setAttribute("aria-label", "Como colar o link"); caixa.setAttribute("data-testid", "colar-link-escolha");
  const botoes = {} as Record<Forma, HTMLButtonElement>;
  for (const f of ["texto", "mencao", "cartao", "botao"] as Forma[]) { const b = document.createElement("button"); b.type = "button"; b.className = "an-colar__op"; b.textContent = ROTULO[f]; botoes[f] = b; caixa.appendChild(b); }
  document.body.appendChild(caixa);
  let forma = atual, vivo = true, mexendo = false, titulo = "";
  const textoDe = (f: Forma) => (f === "texto" ? url : titulo || nomeDoSite(url));
  const marcar = () => { for (const f of Object.keys(botoes) as Forma[]) { botoes[f].classList.toggle("is-on", forma === f); botoes[f].setAttribute("aria-pressed", String(forma === f)); } };
  const posicionar = () => {
    try {
      const c = view.coordsAtPos(Math.min(Math.max(de, 1), view.state.doc.content.size));
      const largura = caixa.offsetWidth || 300;
      caixa.style.left = `${Math.max(8, Math.min(window.innerWidth - largura - 8, c.left))}px`;
      caixa.style.top = `${Math.min(window.innerHeight - 48, c.bottom + 6)}px`;
    } catch { fechar(); }
  };
  const fechar = () => { if (!vivo) return; vivo = false; ac.abort(); if (fecharEscolhaAnterior === fechar) fecharEscolhaAnterior = null; clearTimeout(tempo); caixa.remove(); document.removeEventListener("pointerdown", fora, true); document.removeEventListener("keydown", tecla, true); window.removeEventListener("scroll", fechar, true); view.dom.removeEventListener("input", aoDigitar); view.dom.removeEventListener("keydown", fechar); };
  const fora = (e: Event) => { if (!caixa.contains(e.target as globalThis.Node)) fechar(); };
  const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
  const aoDigitar = () => { if (!mexendo) fechar(); };
  const tempo = setTimeout(fechar, 12000);
  const ac = new AbortController();

  /** O trecho (inline) da forma pedida: o texto com a marca de link ou de botão. */
  const inline = (f: Exclude<Forma, "cartao">) => editor.state.schema.text(textoDe(f), [f === "botao" ? editor.state.schema.marks.botao!.create({ href: url, cor: null }) : editor.state.schema.marks.link!.create({ href: url })]);
  const trocar = (para: Forma) => {
    if (para === forma || !vivo) return;
    const a = achar(editor.state.doc, url, de);
    if (!a) { fechar(); return; }
    mexendo = true;
    const { state } = editor, tr = state.tr;
    if (para === "cartao") {
      const cartao = state.schema.nodes.cartaoLink!.create({ url, titulo: "", autor: "", miniatura: dadosDoLink(url).miniatura });
      if (a.forma === "inline" && a.pai) { if (a.pai.vazio) tr.replaceWith(a.pai.from, a.pai.to, cartao); else { tr.delete(a.from, a.to); tr.insert(tr.mapping.map(a.pai.to), cartao); } }
    } else if (a.forma === "cartao") tr.replaceWith(a.from, a.to, state.schema.nodes.paragraph!.create(null, inline(para)));
    else tr.replaceWith(a.from, a.to, inline(para));
    if (tr.docChanged) { editor.view.dispatch(tr); forma = para; de = a.from; marcar(); requestAnimationFrame(posicionar); }
    mexendo = false;
  };
  for (const f of Object.keys(botoes) as Forma[]) {
    botoes[f].addEventListener("pointerdown", (e) => e.preventDefault());   // o cursor fica no texto
    botoes[f].addEventListener("click", () => trocar(f));
  }
  // o título da página chega depois: quem já usa o título (menção/botão) troca o nome do site por ele
  void buscarTituloDaPagina(url, ac.signal).then((t) => {
    if (!t || !vivo) return; titulo = t;
    if (forma !== "mencao" && forma !== "botao") return;
    const a = achar(editor.state.doc, url, de);
    if (!a || a.forma !== "inline") return;
    mexendo = true; editor.view.dispatch(editor.state.tr.replaceWith(a.from, a.to, inline(forma))); mexendo = false;
  });
  fecharEscolhaAnterior = fechar;
  marcar(); posicionar();
  requestAnimationFrame(posicionar);
  document.addEventListener("pointerdown", fora, true); document.addEventListener("keydown", tecla, true);
  window.addEventListener("scroll", fechar, true); view.dom.addEventListener("input", aoDigitar); view.dom.addEventListener("keydown", fechar);
}

/**
 * Colar um link sozinho no texto: o YouTube vira cartão (miniatura e título) e os outros ficam como texto com o endereço, e logo abaixo aparece a escolha
 * "Texto | Menção | Cartão | Botão" para trocar na hora. Vários links de vídeo colados de uma vez viram vários cartões. Link colado sobre texto selecionado e colagem em código seguem como sempre.
 */
export const ColarLinkDeVideo = Extension.create({
  name: "colarLinkDeVideo",
  addProseMirrorPlugins() {
    const editor = this.editor;
    return [new Plugin({
      key: new PluginKey("colarLinkDeVideo"),
      props: {
        handlePaste(view, e) {
          if (!editor.isEditable) return false;
          if (view.state.selection.$from.parent.type.spec.code) return false;   // dentro de código, cola o texto puro
          const texto = e.clipboardData?.getData("text/plain") ?? "";
          const links = linksDeVideoColados(texto);
          if (links && links.length > 1) {
            editor.chain().focus().insertContent(links.map((url) => ({ type: "cartaoLink", attrs: { url, titulo: "", autor: "", miniatura: dadosDoLink(url).miniatura } }))).run();
            return true;
          }
          const url = linkDaLinha(texto.split(/\r?\n/).filter((l) => l.trim()).length === 1 ? texto : "");
          if (!url || !view.state.selection.empty) return false;
          const de = view.state.selection.from, cartao = youtubeId(url) !== null;
          if (cartao) editor.chain().focus().insertContent({ type: "cartaoLink", attrs: { url, titulo: "", autor: "", miniatura: dadosDoLink(url).miniatura } }).run();
          else editor.chain().focus().insertContent({ type: "text", text: url, marks: [{ type: "link", attrs: { href: url } }] }).run();
          oferecerEscolha(editor, url, de, cartao ? "cartao" : "texto");
          return true;
        },
      },
    })];
  },
});
