"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { DotsSixVertical, PencilSimple, X } from "@/lib/ui/icons";

const ALTURA = 44,
  ALTURA_ALTA = 76;
type Pos = { x: number; y: number };

/**
 * Barra fina de uma linha (altura fixa) para o que está selecionado: alça de seis pontos, quantos, valor total, "Alterar" e o X que limpa.
 * Aparece por padrão em cima dos títulos das colunas da tabela (`ancora` devolve o <thead>), sem cobrir nenhuma linha de dados; a alça arrasta para qualquer lugar da tela
 * e, depois de arrastada, ela fica onde foi deixada.
 */
export function BarraFlutuante({
  n,
  total,
  ancora,
  onAlterar,
  onLimpar,
  children,
  nome,
  botao = "Alterar",
  alta = false,
}: {
  /** duas linhas: em cima a alça, a contagem e os botões; embaixo os valores (cabem no celular) */ alta?: boolean;
  /** o que se seleciona (padrão: recorrências) */ nome?: {
    um: string;
    varios: string;
    regiao: string;
  };
  /** texto do botão de editar */ botao?: string;
  n: number;
  total: ReactNode;
  ancora: () => HTMLElement | null;
  onAlterar: () => void;
  onLimpar: () => void;
  children?: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const ALTURA_ = alta ? ALTURA_ALTA : ALTURA;
  const [padrao, setPadrao] = useState<Pos & { w: number }>({ x: 8, y: 8, w: 320 });
  const [livre, setLivre] = useState<Pos | null>(null);
  const arrasto = useRef<{ dx: number; dy: number } | null>(null);

  // acompanha o título da tabela (rolagem, tamanho da tela, mudança da seleção) até a pessoa arrastar
  useLayoutEffect(() => {
    if (livre) return;
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const el = ancora();
      const vw = window.innerWidth;
      if (!el) {
        setPadrao({ x: 8, y: 8, w: Math.min(360, vw - 16) });
        return;
      }
      const r = el.getBoundingClientRect();
      const w = Math.min(Math.max(r.width, 280), vw - 16);
      setPadrao((p) => {
        const x = Math.min(Math.max(r.left, 8), vw - w - 8),
          y = Math.max(8, Math.min(r.bottom - ALTURA_, window.innerHeight - ALTURA_ - 8));
        return p.x === x && p.y === y && p.w === w ? p : { x, y, w };
      });
    };
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener("scroll", agendar, true);
    window.addEventListener("resize", agendar);
    return () => {
      window.removeEventListener("scroll", agendar, true);
      window.removeEventListener("resize", agendar);
      if (quadro) cancelAnimationFrame(quadro);
    };
  });
  useEffect(() => {
    if (n === 0) setLivre(null);
  }, [n]); // limpou: da próxima vez volta ao lugar padrão

  const pos = livre ?? padrao;
  const aoComecar = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    arrasto.current = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const aoMover = (e: React.PointerEvent) => {
    const a = arrasto.current;
    if (!a) return;
    const w = ref.current?.offsetWidth ?? 320;
    setLivre({
      x: Math.min(Math.max(e.clientX - a.dx, 0), window.innerWidth - w),
      y: Math.min(Math.max(e.clientY - a.dy, 0), window.innerHeight - ALTURA_),
    });
  };
  const aoSoltar = () => {
    arrasto.current = null;
  };

  return createPortal(
    <div
      ref={ref}
      className={`sel-flutua ${alta ? "sel-flutua--alta" : ""}`}
      role="region"
      aria-label={nome?.regiao ?? "Recorrências selecionadas"}
      data-testid="barra-selecao-flutuante"
      style={{ left: pos.x, top: pos.y, width: livre ? undefined : padrao.w, height: ALTURA_ }}
    >
      <button
        type="button"
        className="sel-flutua__alca"
        aria-label="Arrastar a barra de seleção"
        title="Arrastar"
        onPointerDown={aoComecar}
        onPointerMove={aoMover}
        onPointerUp={aoSoltar}
        onPointerCancel={aoSoltar}
      >
        <DotsSixVertical size={20} weight="bold" aria-hidden />
      </button>
      <b className="sel-flutua__n">
        {n} {n === 1 ? (nome?.um ?? "selecionada") : (nome?.varios ?? "selecionadas")}
      </b>
      <span className="sel-flutua__total t-money">{total}</span>
      <button
        type="button"
        className="sel-flutua__btn"
        onClick={onAlterar}
        data-testid="alterar-selecionadas"
      >
        <PencilSimple size={16} aria-hidden />
        <span>{botao}</span>
      </button>
      {children}
      <button
        type="button"
        className="sel-flutua__x"
        onClick={onLimpar}
        aria-label="Limpar a seleção"
        title="Limpar a seleção"
      >
        <X size={16} weight="bold" aria-hidden />
      </button>
    </div>,
    document.body,
  );
}
