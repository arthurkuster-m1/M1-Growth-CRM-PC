"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import type { CellProps } from "react-datasheet-grid";
import { calcularExpressao, centavosParaCampo } from "@/lib/financas/formato";
import { digitarMoeda } from "@/lib/moeda-digitada";

/**
 * Como a célula foi aberta para edição (comportamento do Excel): DIGITANDO sobre a célula selecionada apaga o que tinha e começa do zero;
 * Enter, F2 ou duplo clique entram no texto, com o cursor no fim, para continuar de onde está.
 * A tabela marca isso (`marcarEntradaDaCelula`) e as células leem ao receber o foco.
 */
export const entradaDaCelula = { digitando: false };
export function marcarEntradaDaCelula(e: {
  key?: string;
  type: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
}) {
  if (e.type === "keydown")
    entradaDaCelula.digitando =
      !!e.key && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
  else entradaDaCelula.digitando = false; // clique / duplo clique
}
// A tabela escuta o teclado no documento (fase de captura): para ficarmos ANTES dela, registramos aqui, ao carregar o módulo.
if (typeof document !== "undefined") {
  document.addEventListener("keydown", marcarEntradaDaCelula, true);
  document.addEventListener("mousedown", marcarEntradaDaCelula, true);
  document.addEventListener("dblclick", marcarEntradaDaCelula, true);
}
/** Ao abrir a edição: digitando → seleciona tudo (a letra digitada substitui); senão cursor no fim. */
export function posicionarCursor(el: HTMLInputElement) {
  el.focus();
  if (entradaDaCelula.digitando) el.select();
  else {
    const n = el.value.length;
    el.setSelectionRange(n, n);
  }
}

/** Célula de texto da planilha. `columnData.valor`: aplica a máscara de valor (e resolve "=16+105,80" ao sair da célula). */
export function CelulaTexto({
  focus,
  active,
  rowData,
  setRowData,
  columnData,
}: CellProps<string | null | undefined, { valor?: boolean }>) {
  const ref = useRef<HTMLInputElement>(null);
  const atual = useRef(rowData);
  // antes dos outros efeitos: eles leem sempre o valor mais novo da linha
  useLayoutEffect(() => {
    atual.current = rowData;
  });
  const esc = useRef(false);
  const eraFoco = useRef(false);
  const valor = !!columnData?.valor;

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (focus) {
      el.value = atual.current ?? "";
      posicionarCursor(el);
      esc.current = false;
    } else {
      if (eraFoco.current && valor && !esc.current) {
        const v = atual.current ?? "";
        if (/^\s*=/.test(v)) {
          const r = calcularExpressao(v);
          if (r !== null && r >= 0) setRowData(centavosParaCampo(Math.round(r * 100)) || "0");
        }
      }
      el.blur();
    }
    eraFoco.current = focus;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus]);
  useEffect(() => {
    if (!focus && ref.current) ref.current.value = rowData ?? "";
  }, [focus, rowData]);

  return (
    <input
      ref={ref}
      className={`dsg-input ${valor ? "dsg-input-align-right" : ""}`}
      tabIndex={-1}
      autoComplete="off"
      spellCheck={false}
      inputMode={valor ? "decimal" : undefined}
      defaultValue={rowData ?? ""}
      placeholder={active && valor ? "0,00" : undefined}
      style={{ pointerEvents: focus ? "auto" : "none" }}
      onChange={(e) => {
        let v = e.target.value;
        // Dinheiro como no app inteiro ("1000" → "1.000,00"); "=" no começo é conta e fica como está.
        if (valor && !/^\s*=/.test(v)) {
          const nativo = e.nativeEvent as Partial<InputEvent>;
          const r = digitarMoeda({
            antes: atual.current ?? "",
            agora: v,
            cursor: e.target.selectionStart ?? v.length,
            dado: nativo.data,
            tipo: nativo.inputType,
            simbolo: "",
            aceitaNegativo: true,
          });
          v = r.texto;
          atual.current = v;
          e.target.value = v;
          e.target.setSelectionRange(r.cursor, r.cursor);
        }
        setRowData(v.trim() || null);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") esc.current = true;
      }}
    />
  );
}
