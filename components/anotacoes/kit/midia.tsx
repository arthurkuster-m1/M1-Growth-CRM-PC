"use client";

/**
 * IMAGENS E ARQUIVOS no texto: o bloco de imagem (upload, colar com Ctrl+V, arrastar do computador, link; alças laterais mudam o tamanho mantendo a proporção;
 * alinhar à esquerda/centro/direita; legenda; clicar abre em tela cheia) e o cartão de arquivo (ícone do formato, nome, tamanho; clicar baixa).
 * O arquivo em si fica no Storage (lib/anotacoes/midia); o texto guarda só o caminho.
 */
import { Extension, Node, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes, type Editor, type NodeViewProps } from "@tiptap/react";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { File as ArquivoIcone, FileDoc, FileImage, FilePdf, FilePpt, FileText, FileXls, FileZip, ArrowsOut, AlignCenterHorizontal, AlignLeft, AlignRight, X } from "@/lib/ui/icons";
import { useCallback, useEffect, useRef, useState, type PointerEvent as EventoDePonteiro } from "react";
import { createPortal } from "react-dom";
import { useToast, pedirTexto } from "@/components/anotacoes/ds";
import { prepararImagem } from "@/lib/anotacoes/midia/imagem";
import { EVENTO_ARQUIVOS, LUGAR_DAS_NOTAS, obterArquivos, type LugarDosArquivos } from "@/lib/anotacoes/midia/arquivos";
import { ehEnderecoDeImagem, ehImagemDeNota, formatarTamanho, formatoDoArquivo, limitarLargura, TAMANHO_MAXIMO_DO_ARQUIVO, type Alinhamento, type FormatoDoArquivo } from "@/lib/anotacoes/midia/regras";
import { atributosDeDom } from "./blocos";

/** De onde este editor lê e para onde envia (cada tela tem as suas rotas; ver `KitMidia`). */
const lugarDe = (editor: Editor): LugarDosArquivos => (editor.storage as unknown as { kitMidia?: { lugar: LugarDosArquivos } }).kitMidia?.lugar ?? LUGAR_DAS_NOTAS;

/* ───── tela cheia ───── */
function TelaCheia({ src, legenda, aoFechar }: { src: string; legenda: string; aoFechar: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); aoFechar(); } };
    document.addEventListener("keydown", tecla, true);
    return () => document.removeEventListener("keydown", tecla, true);
  }, [aoFechar]);
  return createPortal(
    <div className="an-lightbox" role="dialog" aria-modal="true" aria-label="Imagem em tela cheia" data-testid="lightbox" onClick={aoFechar}>
      <button type="button" className="an-lightbox__fechar" aria-label="Fechar" onClick={aoFechar}><X size={22} weight="bold" aria-hidden /></button>
      <img src={src} alt={legenda} onClick={(e) => e.stopPropagation()} />
      {legenda && <p onClick={(e) => e.stopPropagation()}>{legenda}</p>}
    </div>,
    document.body,
  );
}

/** O endereço que o <img> usa: o do aparelho (ou baixado do Storage), ou o link de fora. */
function useEnderecoDaImagem(editor: Editor, path: string, url: string): { src: string | null; enviando: boolean; falhou: boolean } {
  const [src, setSrc] = useState<string | null>(ehEnderecoDeImagem(url) && !path ? url : null);
  const [enviando, setEnviando] = useState(false);
  const [falhou, setFalhou] = useState(false);
  useEffect(() => {
    let vivo = true;
    if (!path) { setSrc(ehEnderecoDeImagem(url) ? url : null); return; }
    setFalhou(false);
    void obterArquivos(lugarDe(editor)).then(async (g) => {
      if (!g || !vivo) return;
      const u = await g.obterUrl(path);
      if (vivo) { setSrc(u); setFalhou(!u); setEnviando(g.pendente(path)); }
    });
    const aoMudar = () => { void obterArquivos().then((g) => { if (g && vivo) setEnviando(g.pendente(path)); }); };
    window.addEventListener(EVENTO_ARQUIVOS, aoMudar);
    return () => { vivo = false; window.removeEventListener(EVENTO_ARQUIVOS, aoMudar); };
  }, [editor, path, url]);
  return { src, enviando, falhou };
}

/* ───── imagem ───── */
const ALINHA: { v: Alinhamento; rotulo: string; icone: React.ReactNode }[] = [
  { v: "esq", rotulo: "Alinhar à esquerda", icone: <AlignLeft size={16} aria-hidden /> },
  { v: "centro", rotulo: "Centralizar", icone: <AlignCenterHorizontal size={16} aria-hidden /> },
  { v: "dir", rotulo: "Alinhar à direita", icone: <AlignRight size={16} aria-hidden /> },
];

function ImagemView({ node, updateAttributes, editor }: NodeViewProps) {
  const path = String(node.attrs.path ?? ""), url = String(node.attrs.url ?? "");
  const nome = String(node.attrs.nome ?? "");
  const alinhar = (["esq", "centro", "dir"].includes(String(node.attrs.alinhar)) ? node.attrs.alinhar : "centro") as Alinhamento;
  const largura = limitarLargura(Number(node.attrs.largura ?? 100));
  const legenda = String(node.attrs.legenda ?? "");
  const { src, enviando, falhou } = useEnderecoDaImagem(editor, path, url);
  const [aoVivo, setAoVivo] = useState<number | null>(null);
  const [cheia, setCheia] = useState(false);
  const [comLegenda, setComLegenda] = useState(legenda !== "");
  const caixa = useRef<HTMLDivElement>(null);
  const mexeu = useRef(false);
  const editavel = editor.isEditable;

  const comecarRedimensionar = (lado: "esq" | "dir") => (e: EventoDePonteiro<HTMLSpanElement>) => {
    const fig = caixa.current, pai = fig?.parentElement;
    if (!fig || !pai) return;
    e.preventDefault(); e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const x0 = e.clientX, l0 = fig.getBoundingClientRect().width, total = pai.getBoundingClientRect().width;
    const fator = alinhar === "centro" ? 2 : 1;   // centralizada, os dois lados crescem juntos
    mexeu.current = false;
    const mover = (ev: PointerEvent) => {
      const dx = (ev.clientX - x0) * (lado === "dir" ? 1 : -1) * fator;
      if (Math.abs(dx) > 3) mexeu.current = true;
      setAoVivo(limitarLargura(((l0 + dx) / total) * 100));
    };
    const soltar = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", mover); window.removeEventListener("pointerup", soltar); window.removeEventListener("pointercancel", soltar);
      const dx = (ev.clientX - x0) * (lado === "dir" ? 1 : -1) * fator;
      updateAttributes({ largura: limitarLargura(((l0 + dx) / total) * 100) });
      setAoVivo(null);
      window.setTimeout(() => { mexeu.current = false; }, 0);
    };
    window.addEventListener("pointermove", mover); window.addEventListener("pointerup", soltar); window.addEventListener("pointercancel", soltar);
  };

  return (
    <NodeViewWrapper className={`an-imagem is-${alinhar}`} contentEditable={false} data-testid="imagem" {...atributosDeDom(node.attrs)}>
      <div ref={caixa} className="an-imagem__caixa" style={{ width: `${aoVivo ?? largura}%` }}>
        {src ? (
          <img src={src} alt={legenda || nome} draggable={false} onClick={() => { if (!mexeu.current) setCheia(true); }} data-testid="imagem-img" />
        ) : (
          <div className="an-imagem__vazia">{falhou ? "Não consegui carregar a imagem." : "Carregando a imagem…"}</div>
        )}
        {enviando && <span className="an-imagem__selo" data-testid="imagem-enviando">Enviando…</span>}
        {editavel && src && (
          <>
            <span className="an-imagem__alca an-imagem__alca--esq" role="separator" aria-label="Arrastar para mudar o tamanho" data-testid="imagem-alca-esq" onPointerDown={comecarRedimensionar("esq")} />
            <span className="an-imagem__alca an-imagem__alca--dir" role="separator" aria-label="Arrastar para mudar o tamanho" data-testid="imagem-alca-dir" onPointerDown={comecarRedimensionar("dir")} />
            <div className="an-imagem__barra" role="toolbar" aria-label="Imagem">
              {ALINHA.map((a) => <button key={a.v} type="button" className={alinhar === a.v ? "is-ativo" : ""} aria-pressed={alinhar === a.v} aria-label={a.rotulo} title={a.rotulo} data-testid={`imagem-alinhar-${a.v}`} onClick={() => updateAttributes({ alinhar: a.v })}>{a.icone}</button>)}
              <button type="button" className={comLegenda ? "is-ativo" : ""} aria-pressed={comLegenda} onClick={() => setComLegenda((v) => !v)} data-testid="imagem-legenda-botao">Legenda</button>
              <button type="button" aria-label="Abrir em tela cheia" title="Abrir em tela cheia" onClick={() => setCheia(true)}><ArrowsOut size={16} aria-hidden /></button>
            </div>
          </>
        )}
      </div>
      {(comLegenda || legenda) && (editavel
        ? <input className="an-imagem__legenda" value={legenda} placeholder="Escreva uma legenda…" aria-label="Legenda da imagem" data-testid="imagem-legenda" onChange={(e) => updateAttributes({ legenda: e.target.value.slice(0, 300) })} />
        : <p className="an-imagem__legenda">{legenda}</p>)}
      {cheia && src && <TelaCheia src={src} legenda={legenda} aoFechar={() => setCheia(false)} />}
    </NodeViewWrapper>
  );
}

export const Imagem = Node.create({
  name: "imagem", group: "block", atom: true, selectable: true, draggable: true,
  addAttributes() {
    const texto = (nome: string, dado: string, padrao = "") => ({ default: padrao, parseHTML: (el: HTMLElement) => el.getAttribute(dado) ?? padrao, renderHTML: (a: Record<string, unknown>) => (a[nome] ? { [dado]: String(a[nome]) } : {}) });
    return { path: texto("path", "data-path"), url: texto("url", "data-url"), nome: texto("nome", "data-nome"), legenda: texto("legenda", "data-legenda"), alinhar: texto("alinhar", "data-alinhar", "centro"), largura: { default: 100, parseHTML: (el: HTMLElement) => limitarLargura(Number(el.getAttribute("data-largura") ?? 100)), renderHTML: (a: Record<string, unknown>) => ({ "data-largura": String(a.largura ?? 100) }) } };
  },
  parseHTML() { return [{ tag: "div[data-imagem]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-imagem": "" })]; },
  addNodeView() { return ReactNodeViewRenderer(ImagemView); },
});

/* ───── arquivo ───── */
const ICONE_DO_FORMATO: Record<FormatoDoArquivo, React.ReactNode> = {
  pdf: <FilePdf size={26} weight="duotone" aria-hidden />, documento: <FileDoc size={26} weight="duotone" aria-hidden />, planilha: <FileXls size={26} weight="duotone" aria-hidden />,
  apresentacao: <FilePpt size={26} weight="duotone" aria-hidden />, compactado: <FileZip size={26} weight="duotone" aria-hidden />, imagem: <FileImage size={26} weight="duotone" aria-hidden />,
  texto: <FileText size={26} weight="duotone" aria-hidden />, outro: <ArquivoIcone size={26} weight="duotone" aria-hidden />,
};

function ArquivoView({ node, editor }: NodeViewProps) {
  const toast = useToast();
  const path = String(node.attrs.path ?? ""), nome = String(node.attrs.nome ?? "arquivo");
  const tamanho = Number(node.attrs.tamanho ?? 0), tipo = String(node.attrs.tipo ?? "");
  const [enviando, setEnviando] = useState(false);
  useEffect(() => {
    let vivo = true;
    const ver = () => { void obterArquivos().then((g) => { if (g && vivo) setEnviando(g.pendente(path)); }); };
    ver();
    window.addEventListener(EVENTO_ARQUIVOS, ver);
    return () => { vivo = false; window.removeEventListener(EVENTO_ARQUIVOS, ver); };
  }, [path]);
  async function baixar() {
    const g = await obterArquivos(lugarDe(editor));
    if (!g || !(await g.baixar(path, nome))) toast("Não consegui baixar o arquivo agora.");
  }
  return (
    <NodeViewWrapper className="an-arquivo-no" contentEditable={false} {...atributosDeDom(node.attrs)}>
      <button type="button" className="an-arquivo" onClick={() => void baixar()} data-testid="cartao-arquivo" title="Baixar">
        <span className="an-arquivo__icone">{ICONE_DO_FORMATO[formatoDoArquivo(nome, tipo)]}</span>
        <span className="an-arquivo__texto"><b>{nome}</b><small>{formatarTamanho(tamanho)}{enviando ? " · enviando…" : ""}</small></span>
      </button>
    </NodeViewWrapper>
  );
}

export const ArquivoDaNota = Node.create({
  name: "arquivo", group: "block", atom: true, selectable: true, draggable: true,
  addAttributes() {
    const texto = (nome: string, dado: string) => ({ default: "", parseHTML: (el: HTMLElement) => el.getAttribute(dado) ?? "", renderHTML: (a: Record<string, unknown>) => (a[nome] ? { [dado]: String(a[nome]) } : {}) });
    return { path: texto("path", "data-path"), nome: texto("nome", "data-nome"), tipo: texto("tipo", "data-tipo"), tamanho: { default: 0, parseHTML: (el: HTMLElement) => Number(el.getAttribute("data-tamanho") ?? 0) || 0, renderHTML: (a: Record<string, unknown>) => ({ "data-tamanho": String(a.tamanho ?? 0) }) } };
  },
  parseHTML() { return [{ tag: "div[data-arquivo]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-arquivo": "" })]; },
  addNodeView() { return ReactNodeViewRenderer(ArquivoView); },
});

/* ───── inserir ───── */
export type Avisar = (mensagem: string) => void;

/** Guarda cada arquivo (fotos são reduzidas) e põe o bloco no texto, na posição pedida (ou onde está o cursor). Devolve quantos entraram. */
export async function inserirArquivos(editor: Editor, arquivos: File[], avisar: Avisar, posicao?: number): Promise<number> {
  const g = await obterArquivos(lugarDe(editor));
  if (!g) { avisar("Entre de novo no app para enviar arquivos."); return 0; }
  let n = 0;
  const blocos: Record<string, unknown>[] = [];
  for (const arq of arquivos) {
    if (arq.size > TAMANHO_MAXIMO_DO_ARQUIVO) { avisar(`“${arq.name}” passa de 25 MB e não foi enviado.`); continue; }
    try {
      if (ehImagemDeNota(arq.type, arq.name)) {
        const img = await prepararImagem(arq);
        const path = await g.adicionar(img.blob, img.nome, img.tipo);
        blocos.push({ type: "imagem", attrs: { path, nome: arq.name || img.nome, alinhar: "centro", largura: 100 } });
      } else {
        const path = await g.adicionar(arq, arq.name, arq.type);
        blocos.push({ type: "arquivo", attrs: { path, nome: arq.name, tipo: arq.type, tamanho: arq.size } });
      }
      n++;
    } catch (e) { avisar((e as Error).message || `Não consegui guardar “${arq.name}”.`); }
  }
  if (blocos.length && !editor.isDestroyed) {
    const c = editor.chain().focus();
    (posicao === undefined ? c.insertContent(blocos) : c.insertContentAt(posicao, blocos)).run();
  }
  return n;
}

/** Abre a escolha de arquivos do aparelho. */
export function escolherArquivos(aceita: string, aoEscolher: (arquivos: File[]) => void) {
  const campo = document.createElement("input");
  campo.type = "file"; campo.multiple = true; if (aceita) campo.accept = aceita;
  campo.style.display = "none";
  campo.addEventListener("change", () => { const l = Array.from(campo.files ?? []); campo.remove(); if (l.length) aoEscolher(l); });
  campo.addEventListener("cancel", () => campo.remove());
  document.body.appendChild(campo);
  campo.click();
}

export async function inserirImagemPorLink(editor: Editor, avisar: Avisar) {
  const v = (await pedirTexto("Endereço da imagem (https://…)", { titulo: "Imagem por link", placeholder: "https://…" }))?.trim();
  if (!v) return;
  if (!ehEnderecoDeImagem(v)) { avisar("Use um endereço que comece com http:// ou https://"); return; }
  editor.chain().focus().insertContent({ type: "imagem", attrs: { url: v, nome: v.split("/").pop()?.split("?")[0] ?? "imagem", alinhar: "centro", largura: 100 } }).run();
}

/** Colar (Ctrl+V) e soltar arquivos do computador no texto. */
export const KitMidia = Extension.create<{ avisar: Avisar; lugar: LugarDosArquivos }, { lugar: LugarDosArquivos }>({
  name: "kitMidia",
  addOptions() { return { avisar: () => undefined, lugar: LUGAR_DAS_NOTAS }; },
  addStorage() { return { lugar: this.options.lugar }; },
  addProseMirrorPlugins() {
    const editor = this.editor;
    const avisar: Avisar = (m) => this.options.avisar(m);
    return [new Plugin({
      key: new PluginKey("midiaColadaOuSolta"),
      props: {
        handlePaste(_view, e) {
          const arquivos = Array.from(e.clipboardData?.files ?? []);
          if (!arquivos.length || !editor.isEditable) return false;
          void inserirArquivos(editor, arquivos, avisar);
          return true;
        },
        handleDrop(view, e) {
          const arquivos = Array.from(e.dataTransfer?.files ?? []);
          if (!arquivos.length || !editor.isEditable) return false;
          e.preventDefault();
          const alvo = view.posAtCoords({ left: e.clientX, top: e.clientY });
          const $p = alvo ? view.state.doc.resolve(alvo.pos) : null;
          void inserirArquivos(editor, arquivos, avisar, $p && $p.depth >= 1 ? $p.after(1) : undefined);
          return true;
        },
      },
    })];
  },
});

export const useAvisoDeMidia = () => { const toast = useToast(); return useCallback<Avisar>((m) => toast(m), [toast]); };
