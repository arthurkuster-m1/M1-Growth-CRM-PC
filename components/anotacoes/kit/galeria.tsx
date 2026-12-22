"use client";

/**
 * GALERIA: um bloco que guarda várias subpáginas e as mostra como CARDS (os mesmos da tela inicial das Anotações) dentro de uma página.
 * No computador os cards ficam em 3 ou 4 colunas (conforme a largura); no celular, um embaixo do outro.
 * Cada card é uma subpágina de verdade (uma página filha desta): é o mesmo cartão `subpagina`, só que dentro do contêiner `galeria`
 * ele aparece como card em vez de linha. Dá para arrastar cartões para dentro e para fora da galeria.
 */
import { Node, NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, mergeAttributes, type NodeViewProps } from "@tiptap/react";
import { Plus } from "@/lib/ui/icons";
import { useContext, useState } from "react";
import { Button, Sheet } from "@/components/anotacoes/ds";
import { CORES_DOS_CARDS } from "@/lib/anotacoes/cartao";
import { ICONES_DE_PAGINA } from "@/components/anotacoes/SeletorDeIcone";
import { atributosDeDom } from "./blocos";
import { Contexto } from "./contexto";

/** A janela "Aparência do card": a cor da capa (fica neste card, guardada na página que tem a galeria) e o emoji (é o ícone da própria subpágina). */
export function AparenciaDoCard({ aberto, aoFechar, capa, icone, aoCor, aoEmoji }: {
  aberto: boolean; aoFechar: () => void; capa: string | null; icone: string | null;
  aoCor: (capa: string | null) => void; aoEmoji: ((icone: string | null) => void) | null;
}) {
  return (
    <Sheet open={aberto} onClose={aoFechar} title="Aparência do card">
      <p className="an-menu__titulo">Cor</p>
      <div className="an-capas" role="radiogroup" aria-label="Cor do card">
        <button type="button" role="radio" aria-checked={capa === null} className={`an-capa-opcao is-automatica${capa === null ? " is-atual" : ""}`} onClick={() => aoCor(null)} title="Automática (varia de página para página)">Auto</button>
        {CORES_DOS_CARDS.map((c) => (
          <button key={c.nome} type="button" role="radio" aria-checked={capa === c.nome} aria-label={c.rotulo} title={c.rotulo}
            className={`an-capa-opcao${capa === c.nome ? " is-atual" : ""}`} style={{ background: `linear-gradient(110deg, ${c.par[0]}, ${c.par[1]})` }} onClick={() => aoCor(c.nome)} />
        ))}
      </div>
      {aoEmoji && (
        <>
          <p className="an-menu__titulo">Emoji</p>
          <div className="an-icones" role="listbox" aria-label="Emoji do card">
            {ICONES_DE_PAGINA.map((i) => <button key={i} type="button" role="option" aria-selected={i === icone} className={i === icone ? "is-atual" : undefined} onClick={() => aoEmoji(i)}>{i}</button>)}
          </div>
          {icone && <Button variant="ghost" block onClick={() => aoEmoji(null)}>Tirar o emoji</Button>}
        </>
      )}
    </Sheet>
  );
}

function GaleriaDaPagina({ node, editor, getPos }: NodeViewProps) {
  const { criarSubpagina } = useContext(Contexto);
  const [criando, setCriando] = useState(false);

  /** Cria uma página nova dentro desta e põe o card no fim da galeria. */
  async function nova() {
    if (!criarSubpagina || criando) return;
    setCriando(true);
    try {
      const id = await criarSubpagina();
      const pos = getPos();
      if (!id || pos === undefined) return;
      const atual = editor.state.doc.nodeAt(pos);
      if (atual?.type.name !== "galeria") return;
      editor.chain().insertContentAt(pos + atual.nodeSize - 1, { type: "subpagina", attrs: { pageId: id } }).run();
    } finally { setCriando(false); }
  }

  return (
    <NodeViewWrapper className="an-galeria" {...atributosDeDom(node.attrs)} data-testid="galeria">
      <NodeViewContent className="an-galeria__cards" />
      {criarSubpagina && (
        <button type="button" className="an-galeria__nova" contentEditable={false} disabled={criando} onClick={() => void nova()} data-testid="galeria-nova">
          <Plus size={18} weight="bold" aria-hidden />
          <span>Nova página</span>
        </button>
      )}
    </NodeViewWrapper>
  );
}

export const Galeria = Node.create({
  name: "galeria", group: "block", content: "subpagina*", defining: true, isolating: true,
  parseHTML() { return [{ tag: "div[data-galeria]" }]; },
  renderHTML({ HTMLAttributes }) { return ["div", mergeAttributes(HTMLAttributes, { "data-galeria": "" }), 0]; },
  addNodeView() { return ReactNodeViewRenderer(GaleriaDaPagina); },
});
