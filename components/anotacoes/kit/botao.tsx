"use client";

/**
 * BOTÃO DE TEXTO: um trecho da linha que aparece como um botãozinho (borda e texto coloridos) e leva a um endereço.
 * É uma MARCA de texto, como o negrito: o texto continua sendo texto (dá para buscar, copiar e escrever botões na mesma linha).
 * Escolha o texto, o link e a cor numa janelinha: pelo menu do texto selecionado, pelo "/botao", ao colar um link ("Botão") ou pelo lápis que aparece ao lado de um botão que já existe. Clicar no botão leva direto ao link.
 * O botão e o link comum não convivem no mesmo trecho (a marca do botão exclui a do link, e o editor garante isso sozinho).
 */
import { Mark, getMarkRange, mergeAttributes, type Editor } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import type { EditorView } from "@tiptap/pm/view";
import { useEffect, useState } from "react";
import { Button, Field, Input, Sheet } from "@/components/anotacoes/ds";
import { CORES, NOMES_DAS_CORES, ehCor, type NomeDaCor } from "./blocos";

/** O que a janela precisa para abrir: o trecho do texto (de/até) e o que já tem (vazio num botão novo). */
export interface DadosDoBotao { modo: "novo" | "editar"; de: number; ate: number; texto: string; href: string; cor: NomeDaCor | null }

/**
 * Deixa o endereço pronto para guardar: "exemplo.com" vira https://exemplo.com, "a@b.com" vira mailto:, e só http(s), mailto e tel passam
 * (javascript: e parecidos são recusados). Devolve nulo se não dá para usar.
 */
export function normalizarEndereco(entrada: string): string | null {
  const t = entrada.trim();
  if (!t || /\s/.test(t)) return null;
  const comEsquema = /^[a-z][a-z0-9+.-]*:/i.test(t) ? t : /^[^/@]+@[^/@]+$/.test(t) ? `mailto:${t}` : `https://${t}`;
  try {
    const u = new URL(comEsquema);
    if (!["http:", "https:", "mailto:", "tel:"].includes(u.protocol)) return null;
    if ((u.protocol === "http:" || u.protocol === "https:") && !/^[^.]+(\.[^.]+)+$|^localhost$/i.test(u.hostname)) return null;   // "https://abc" sem ponto não é um site
    return comEsquema;
  } catch { return null; }
}

const endereco = (v: unknown): string | null => (typeof v === "string" && normalizarEndereco(v) === v.trim() ? v : null);

/** O lápis de editar que aparece ao lado do botão (ao passar o mouse; no celular, ao tocar). Um só por página, solto no <body>. */
function criarLapis() {
  let el: HTMLButtonElement | null = null, alvo: HTMLElement | null = null, escondeEm = 0, limpar: (() => void) | null = null;
  const esconder = () => { clearTimeout(escondeEm); if (el) el.hidden = true; alvo = null; };
  const posicionar = () => {
    if (!el || !alvo || !alvo.isConnected) { esconder(); return; }
    const rs = alvo.getClientRects(), r = rs[rs.length - 1]!;
    el.style.left = `${Math.min(window.innerWidth - 34, r.right + 4)}px`; el.style.top = `${r.top + (r.height - 28) / 2}px`;
  };
  const api = {
    get mostrandoPara() { return alvo; },
    mostrar(_view: EditorView, e: HTMLElement) { alvo = e; if (el) { el.hidden = false; posicionar(); clearTimeout(escondeEm); escondeEm = window.setTimeout(esconder, 4000); } },
    ligar(view: EditorView, editar: (de: number) => void) {
      el = document.createElement("button"); el.type = "button"; el.hidden = true; el.className = "an-botao-lapis"; el.setAttribute("aria-label", "Editar o botão"); el.title = "Editar o botão"; el.setAttribute("data-testid", "botao-lapis");
      el.innerHTML = '<svg viewBox="0 0 256 256" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M227.31 73.37 182.63 28.68a16 16 0 0 0-22.63 0L36.69 152A15.86 15.86 0 0 0 32 163.31V208a16 16 0 0 0 16 16h44.69a15.86 15.86 0 0 0 11.31-4.69l83.67-83.66 3.48 13.9-36.8 36.79a8 8 0 0 0 11.32 11.32l40-40a8 8 0 0 0 2.11-7.6l-6.9-27.61L227.31 96a16 16 0 0 0 0-22.63ZM92.69 208H48v-44.69l88-88L180.69 120ZM192 108.68 147.31 64l24-24L216 84.68Z"/></svg>';
      document.body.appendChild(el);
      el.addEventListener("pointerdown", (e) => e.preventDefault());
      el.addEventListener("click", () => { const e = alvo; esconder(); if (e) { try { editar(view.posAtDOM(e, 0) + 1); } catch { /* o botão saiu da tela */ } } });
      el.addEventListener("pointerenter", () => clearTimeout(escondeEm));
      el.addEventListener("pointerleave", () => { escondeEm = window.setTimeout(esconder, 300); });
      const dentro = (e: Event) => { if (matchMedia("(hover: none)").matches) return; const a = (e.target as HTMLElement).closest?.("a[data-botao]") as HTMLElement | null; if (a && view.editable) { alvo = a; el!.hidden = false; posicionar(); clearTimeout(escondeEm); } };
      const fora = (e: Event) => { const a = (e.target as HTMLElement).closest?.("a[data-botao]"); if (a && !matchMedia("(hover: none)").matches) escondeEm = window.setTimeout(esconder, 300); };
      view.dom.addEventListener("pointerover", dentro); view.dom.addEventListener("pointerout", fora);
      window.addEventListener("scroll", esconder, true);
      limpar = () => { view.dom.removeEventListener("pointerover", dentro); view.dom.removeEventListener("pointerout", fora); window.removeEventListener("scroll", esconder, true); };
    },
    desligar() { limpar?.(); clearTimeout(escondeEm); el?.remove(); el = null; alvo = null; },
  };
  return api;
}

export const BotaoDeTexto = Mark.create({
  name: "botao", inclusive: false, excludes: "link botao",
  addAttributes() {
    return {
      href: { default: null, parseHTML: (el: HTMLElement) => endereco(el.getAttribute("href")), renderHTML: (a: Record<string, unknown>) => { const h = endereco(a.href); return h ? { href: h } : {}; } },
      cor: { default: null, parseHTML: (el: HTMLElement) => { const v = el.getAttribute("data-cor"); return ehCor(v) ? v : null; }, renderHTML: (a: Record<string, unknown>) => (ehCor(a.cor) ? { "data-cor": a.cor } : {}) },
    };
  },
  parseHTML() { return [{ tag: "a[data-botao]", priority: 100 }]; },
  renderHTML({ HTMLAttributes }) { return ["a", mergeAttributes({ class: "an-botao", "data-botao": "", target: "_blank", rel: "noopener noreferrer" }, HTMLAttributes), 0]; },
  addStorage() { return { abrir: null as ((d: DadosDoBotao) => void) | null }; },
  addProseMirrorPlugins() {
    const editor = this.editor, storage = this.storage, tipo = this.type, lapis = criarLapis();
    return [
      new Plugin({
        key: new PluginKey("botaoDeTexto"),
        props: {
          // O clique no botão nunca segue o link sozinho: quem decide é o editor.
          handleDOMEvents: {
            click: (_view, evento) => { if ((evento.target as HTMLElement).closest?.("a[data-botao]")) evento.preventDefault(); return false; },
          },
          // Clicar no botão leva direto ao link (nova aba). Editar é pelo lápis que aparece ao lado dele (no celular, o 1º toque mostra o lápis e o 2º abre o link).
          // Ctrl/⌘+clique e a página só de leitura seguem o clique de link do editor.
          handleClick(view, _pos, evento) {
            const el = (evento.target as HTMLElement).closest?.("a[data-botao]") as HTMLAnchorElement | null;
            if (!el || !editor.isEditable || evento.button !== 0 || evento.metaKey || evento.ctrlKey) return false;
            if (matchMedia("(hover: none)").matches && lapis.mostrandoPara !== el) { lapis.mostrar(view, el); return true; }
            const href = el.getAttribute("href");
            if (href) window.open(href, "_blank", "noopener,noreferrer");
            return true;
          },
        },
        view(view) {
          lapis.ligar(view, (de) => {
            const r = getMarkRange(view.state.doc.resolve(de), tipo); if (!r) return;
            const marca = view.state.doc.nodeAt(r.from)?.marks.find((m) => m.type === tipo), cor = marca?.attrs.cor;
            storage.abrir?.({ modo: "editar", de: r.from, ate: r.to, texto: view.state.doc.textBetween(r.from, r.to, ""), href: String(marca?.attrs.href ?? ""), cor: ehCor(cor) ? cor : null });
          });
          return { destroy: () => lapis.desligar() };
        },
      }),
    ];
  },
});

type ArmazemDoBotao = { abrir: ((d: DadosDoBotao) => void) | null };
const armazemDe = (editor: Editor) => (editor.storage as unknown as { botao?: ArmazemDoBotao }).botao;

/** Abre a janela do botão para onde o cursor está: num botão existente edita; com texto escolhido (numa linha só) vira botão; sem nada cria um novo. */
export function abrirDialogoDoBotao(editor: Editor): void {
  const abrir = armazemDe(editor)?.abrir;
  if (!abrir) return;
  const { selection, doc } = editor.state;
  const tipo = editor.schema.marks.botao!;
  const dentro = getMarkRange(selection.$from, tipo);
  if (dentro) {
    const marca = doc.nodeAt(dentro.from)?.marks.find((m) => m.type === tipo);
    abrir({ modo: "editar", de: dentro.from, ate: dentro.to, texto: doc.textBetween(dentro.from, dentro.to, ""), href: String(marca?.attrs.href ?? ""), cor: ehCor(marca?.attrs.cor) ? marca!.attrs.cor : null });
    return;
  }
  const naMesmaLinha = selection.$from.sameParent(selection.$to);
  const [de, ate] = !selection.empty && naMesmaLinha ? [selection.from, selection.to] : [selection.from, selection.from];
  abrir({ modo: "novo", de, ate, texto: de === ate ? "" : doc.textBetween(de, ate, ""), href: String(editor.getAttributes("link").href ?? ""), cor: null });   // sobre um link, o endereço dele já vem preenchido
}

/** A janelinha onde se escreve o texto do botão, o link e a cor. Fica ligada ao editor (por `editor.storage.botao.abrir`). */
export function DialogoDoBotao({ editor }: { editor: Editor }) {
  const [dados, setDados] = useState<DadosDoBotao | null>(null);
  const [texto, setTexto] = useState("");
  const [href, setHref] = useState("");
  const [cor, setCor] = useState<NomeDaCor | null>(null);
  const [erro, setErro] = useState<{ campo: "texto" | "href"; msg: string } | null>(null);

  useEffect(() => {
    const armazem = armazemDe(editor);
    if (!armazem) return;
    armazem.abrir = (d) => { setDados(d); setTexto(d.texto); setHref(d.href); setCor(d.cor); setErro(null); };
    return () => { armazem.abrir = null; };
  }, [editor]);

  if (!dados) return null;
  const fechar = () => { setDados(null); editor.commands.focus(); };

  function salvar() {
    if (!dados) return;
    const t = texto.trim();
    if (!t) { setErro({ campo: "texto", msg: "Escreva o que vai ficar no botão." }); return; }
    const url = normalizarEndereco(href);
    if (!url) { setErro({ campo: "href", msg: "Esse endereço não funciona. Use algo como https://exemplo.com, um e-mail ou tel:+5511999999999." }); return; }
    const atributos = { href: url, cor };
    const c = editor.chain().focus();
    if (dados.de !== dados.ate && t === dados.texto) c.setTextSelection({ from: dados.de, to: dados.ate }).setMark("botao", atributos).setTextSelection(dados.ate).run();   // só marca (não mexe no texto: outras marcas e menções ficam)
    else c.insertContentAt({ from: dados.de, to: dados.ate }, { type: "text", text: t, marks: [{ type: "botao", attrs: atributos }] }).run();
    setDados(null);
  }
  function tirar() {
    if (!dados) return;
    const tipo = editor.schema.marks.botao!;
    editor.chain().focus().command(({ tr }) => { tr.removeMark(dados.de, dados.ate, tipo); return true; }).run();
    setDados(null);
  }

  return (
    <Sheet open onClose={fechar} title={dados.modo === "editar" ? "Editar botão" : "Botão com link"}>
      <form className="an-botao-form" onSubmit={(e) => { e.preventDefault(); salvar(); }}>
        <Field label="Texto do botão" error={erro?.campo === "texto" ? erro.msg : null}>
          <Input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: Abrir o contrato" autoFocus maxLength={80} data-testid="botao-texto" />
        </Field>
        <Field label="Link" error={erro?.campo === "href" ? erro.msg : null}>
          <Input value={href} onChange={(e) => setHref(e.target.value)} placeholder="https://…" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} data-testid="botao-link" />
        </Field>
        <div>
          <p className="an-menu__titulo">Cor do botão</p>
          <div className="an-botao-cores" role="radiogroup" aria-label="Cor do botão">
            <button type="button" role="radio" aria-checked={cor === null} className={`an-botao-amostra${cor === null ? " is-atual" : ""}`} aria-label="Cor padrão" title="Padrão" onClick={() => setCor(null)} />
            {CORES.map((c) => <button key={c} type="button" role="radio" aria-checked={cor === c} className={`an-botao-amostra${cor === c ? " is-atual" : ""}`} data-cor={c} aria-label={NOMES_DAS_CORES[c]} title={NOMES_DAS_CORES[c]} onClick={() => setCor(c)} />)}
          </div>
        </div>
        <p className="t-caption t-muted">Assim fica na linha: <span className="an-botao" data-cor={cor ?? undefined}>{texto.trim() || "Botão"}</span></p>
        <div className="an-botao-acoes">
          <Button type="submit" data-testid="botao-salvar">{dados.modo === "editar" ? "Salvar" : "Criar botão"}</Button>
          {dados.modo === "editar" && normalizarEndereco(href) && <a className="an-btn an-btn--ghost" href={normalizarEndereco(href)!} target="_blank" rel="noopener noreferrer">Abrir link</a>}
          {dados.modo === "editar" && <Button type="button" variant="ghost" onClick={tirar}>Tirar o botão</Button>}
        </div>
      </form>
    </Sheet>
  );
}
