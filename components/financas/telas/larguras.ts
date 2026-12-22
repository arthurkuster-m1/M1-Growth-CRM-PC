import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as PE,
} from "react";

export const LARGURA_MINIMA = 56;
export const LARGURA_MAXIMA = 600;
export const limitarLargura = (px: number) =>
  Math.min(LARGURA_MAXIMA, Math.max(LARGURA_MINIMA, Math.round(px)));

/** Lê as larguras guardadas (só as colunas conhecidas, com valor válido); o que faltar usa o padrão. */
export function lerLarguras(
  bruto: string | null,
  padroes: Record<string, number>,
): Record<string, number> {
  let guardado: unknown = null;
  try {
    guardado = bruto ? JSON.parse(bruto) : null;
  } catch {
    /* guardado estragado: usa o padrão */
  }
  const g = guardado && typeof guardado === "object" ? (guardado as Record<string, unknown>) : {};
  return Object.fromEntries(
    Object.entries(padroes).map(([k, p]) => [
      k,
      typeof g[k] === "number" && Number.isFinite(g[k]) ? limitarLargura(g[k] as number) : p,
    ]),
  );
}

/**
 * Larguras das colunas de uma tabela que o usuário arrasta (como numa planilha), lembradas neste aparelho.
 * `padroes` = { idDaColuna: px }. Devolve as larguras, `arrastar(id)` (para o onPointerDown da alça) e `restaurar()`.
 */
export function useLargurasDeColunas(chave: string, padroes: Record<string, number>) {
  const guardar = `larguras:${chave}`;
  const padraoRef = useRef(padroes);
  const [larguras, setLarguras] = useState<Record<string, number>>(() => {
    try {
      return lerLarguras(localStorage.getItem(guardar), padroes);
    } catch {
      return lerLarguras(null, padroes);
    }
  });
  // colunas que apareceram depois (ex.: "mês a mês" ligado) ganham o padrão
  const todas = { ...padroes, ...larguras };
  const salvar = useCallback(
    (l: Record<string, number>) => {
      try {
        localStorage.setItem(guardar, JSON.stringify(l));
      } catch {
        /* sem armazenamento */
      }
    },
    [guardar],
  );
  const ultimas = useRef(larguras);
  useLayoutEffect(() => {
    padraoRef.current = padroes;
    ultimas.current = larguras;
  });
  useEffect(() => {
    setLarguras((l) => ({ ...padraoRef.current, ...l }));
  }, [Object.keys(padroes).join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  const arrastar = useCallback(
    (id: string) => (e: PE<HTMLElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const x0 = e.clientX,
        w0 = ultimas.current[id] ?? padraoRef.current[id] ?? 100;
      const alvo = e.currentTarget;
      alvo.setPointerCapture(e.pointerId);
      const mover = (ev: PointerEvent) =>
        setLarguras((l) => ({ ...l, [id]: limitarLargura(w0 + ev.clientX - x0) }));
      const soltar = () => {
        alvo.removeEventListener("pointermove", mover);
        alvo.removeEventListener("pointerup", soltar);
        alvo.removeEventListener("pointercancel", soltar);
        salvar(ultimas.current);
      };
      alvo.addEventListener("pointermove", mover);
      alvo.addEventListener("pointerup", soltar);
      alvo.addEventListener("pointercancel", soltar);
    },
    [salvar],
  );
  const restaurar = useCallback(() => {
    setLarguras({ ...padraoRef.current });
    try {
      localStorage.removeItem(guardar);
    } catch {
      /* ok */
    }
  }, [guardar]);
  return { larguras: todas, arrastar, restaurar };
}
