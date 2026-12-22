"use client";

/**
 * Os BLOCOS QUE SÓ O CRM TEM dentro do editor de anotações: oferta, calculadora da meta, ficha, paleta, antes e depois e
 * imagem com texto. É UM nó (`blocoCrm`) com o dado do bloco da Estratégia em `dados`, desenhado pelo MESMO `BlocosRender`
 * da Estratégia — só que sempre pronto para escrever: um clique no texto e já se digita. O lápis abre o formulário com tudo
 * (cores, links, imagens, preço…).
 */
import {
  Node,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  mergeAttributes,
  useEditorState,
  type NodeViewProps,
} from "@tiptap/react";
import { useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { BlocosRender } from "@/components/marketing/BlocosRender";
import type { EdicaoNoLugar } from "@/components/marketing/CampoNoLugar";
import { EnderecoDasImagens } from "@/components/marketing/EnderecoDasImagens";
import { FormularioDoBloco } from "@/components/marketing/FormularioDoBloco";
import { PaginaDaOferta } from "@/components/marketing/PaginaDaOferta";
import {
  blocoDoCrmEmBranco,
  lerBlocoDoCrm,
  NO_DO_CRM,
  type BlocoDoCrm,
  type TipoDoCrm,
} from "@/lib/anotacoes/blocosDoCrm";
import type { Bloco } from "@/lib/marketing/blocos";
import {
  ArrowsLeftRight,
  Calculator,
  IdentificationCard,
  ImageIcon,
  Palette,
  PencilSimple,
  Tag,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { atributosDeDom, novoIdDeBloco } from "./blocos";

const NOMES: Record<TipoDoCrm, string> = {
  oferta: "Oferta",
  calculadora: "Calculadora da meta",
  ficha: "Ficha",
  paleta: "Paleta de cores",
  "antes-depois": "Antes e depois",
  "imagem-texto": "Imagem com texto",
};
const ROTULOS = { antes: "Antes", depois: "Depois", abrirLink: "Abrir link" };

/** Os que acabaram de nascer pelo menu "/": abrem já com o formulário à vista. */
const recemCriados = new Set<string>();

function BlocoCrmView({ node, editor, getPos, updateAttributes }: NodeViewProps) {
  const editavel = useEditorState({ editor, selector: ({ editor: ed }) => ed.isEditable });
  const { base: baseDasImagens } = useContext(EnderecoDasImagens);
  const pagina = useContext(PaginaDaOferta);
  const externo = useMemo(() => lerBlocoDoCrm(node.attrs.dados), [node.attrs.dados]);
  const [bloco, setBloco] = useState<BlocoDoCrm | null>(externo);
  const ultimo = useRef(JSON.stringify(externo));
  useEffect(() => {
    const s = JSON.stringify(externo);
    if (s === ultimo.current) return; // é o que acabamos de gravar
    ultimo.current = s;
    setBloco(externo); // veio de fora (desfazer)
  }, [externo]);

  const nasceu = bloco ? recemCriados.has(bloco.id) : false;
  const [aberto, setAberto] = useState(nasceu);
  const [foco, setFoco] = useState<string | null>(null);
  const id = bloco?.id;
  useEffect(() => {
    if (id) recemCriados.delete(id);
  }, [id]);

  const mudar = useCallback(
    (novo: Bloco) => {
      const lido = lerBlocoDoCrm(novo);
      // O que se digita aparece sempre; só vai para a página o que o servidor aceita (ex.: um link pela metade espera).
      setBloco(novo as BlocoDoCrm);
      if (!lido) return;
      ultimo.current = JSON.stringify(lido);
      updateAttributes({ dados: lido });
    },
    [updateAttributes],
  );
  const sair = useCallback(() => {
    const pos = getPos();
    if (pos === undefined) return;
    editor
      .chain()
      .focus(pos + node.nodeSize)
      .run();
  }, [editor, getPos, node.nodeSize]);

  if (!bloco) return <NodeViewWrapper className="an-crm" contentEditable={false} />;

  const nome = NOMES[bloco.tipo];
  const edicao: EdicaoNoLugar | undefined = editavel
    ? { ativoId: bloco.id, aoMudar: mudar, foco, pedirFoco: setFoco, sair }
    : undefined;
  const rotulo = aberto ? `Fechar as opções: ${nome}` : `Editar: ${nome}`;

  return (
    <NodeViewWrapper
      className={cn("an-crm", aberto && "is-aberto")}
      contentEditable={false}
      data-testid={`bloco-${bloco.tipo}`}
      aria-label={nome}
      {...atributosDeDom(node.attrs)}
    >
      {editavel ? (
        <button
          type="button"
          className={cn("an-v-lapis an-crm__lapis", aberto && "is-aberto")}
          aria-label={rotulo}
          title={rotulo}
          aria-pressed={aberto}
          data-testid="bloco-lapis"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setAberto((v) => !v)}
        >
          <PencilSimple size={15} weight={aberto ? "fill" : "regular"} aria-hidden />
        </button>
      ) : null}
      <BlocosRender blocos={[bloco]} rotulos={{ ...ROTULOS, baseDasImagens }} edicao={edicao} />
      {editavel && aberto ? (
        <div className="an-crm__painel">
          <FormularioDoBloco
            bloco={bloco}
            aoMudar={mudar}
            tituloDaPagina={pagina.titulo}
            chaveDaPagina={pagina.chave}
          />
          <button
            type="button"
            className="an-btn an-btn--primary an-btn--sm"
            onClick={() => setAberto(false)}
          >
            Concluir
          </button>
        </div>
      ) : null}
    </NodeViewWrapper>
  );
}

export const BlocoCrm = Node.create({
  name: NO_DO_CRM,
  group: "block",
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes() {
    return {
      dados: {
        default: null,
        parseHTML: (el: HTMLElement) => {
          try {
            return lerBlocoDoCrm(JSON.parse(el.getAttribute("data-dados") ?? "null"));
          } catch {
            return null;
          }
        },
        renderHTML: (a: Record<string, unknown>) =>
          a.dados ? { "data-dados": JSON.stringify(a.dados) } : {},
      },
    };
  },
  parseHTML() {
    return [{ tag: "div[data-bloco-crm]" }];
  },
  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-bloco-crm": "" })];
  },
  addNodeView() {
    return ReactNodeViewRenderer(BlocoCrmView);
  },
});

/** As entradas do menu "/". */
export const ITENS_DO_CRM: {
  id: TipoDoCrm;
  titulo: string;
  descricao: string;
  palavras: string[];
  icone: ReactNode;
}[] = [
  {
    id: "oferta",
    titulo: NOMES.oferta,
    descricao: "O produto com promessa, o que inclui, preço, garantia e objeções.",
    palavras: ["oferta", "produto", "preco", "proposta", "servico", "garantia", "bonus"],
    icone: <Tag size={18} />,
  },
  {
    id: "calculadora",
    titulo: NOMES.calculadora,
    descricao: "Da meta de faturamento às vendas, leads, investimento e CAC.",
    palavras: ["calculadora", "meta", "cac", "ltv", "roas", "leads", "investimento", "faturamento"],
    icone: <Calculator size={18} />,
  },
  {
    id: "ficha",
    titulo: NOMES.ficha,
    descricao: "Uma apresentação curta com botões de links.",
    palavras: ["ficha", "cliente", "apresentacao", "resumo", "links", "briefing"],
    icone: <IdentificationCard size={18} />,
  },
  {
    id: "paleta",
    titulo: NOMES.paleta,
    descricao: "As cores da marca, com nome e código.",
    palavras: ["paleta", "cores", "marca", "identidade", "branding", "hex"],
    icone: <Palette size={18} />,
  },
  {
    id: "antes-depois",
    titulo: NOMES["antes-depois"],
    descricao: "Dois lados para comparar, com texto e imagem.",
    palavras: ["antes", "depois", "comparar", "transformacao", "resultado"],
    icone: <ArrowsLeftRight size={18} />,
  },
  {
    id: "imagem-texto",
    titulo: NOMES["imagem-texto"],
    descricao: "Uma imagem ao lado de um texto.",
    palavras: ["imagem", "texto", "lado", "foto"],
    icone: <ImageIcon size={18} />,
  },
];

/** O conteúdo que o menu insere. */
export function novoBlocoDoCrm(tipo: TipoDoCrm) {
  const id = novoIdDeBloco();
  recemCriados.add(id);
  return { type: NO_DO_CRM, attrs: { dados: blocoDoCrmEmBranco(tipo, id) } };
}
