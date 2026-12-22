"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { ArrowDown, ArrowUp, X } from "@/lib/ui/icons";
import { useToast } from "@/components/anotacoes/ds";
import { OPCOES_PADRAO, definirBusca, estadoDaBusca, irParaAchado, limparBusca, substituirAtual, substituirTodos, type OpcoesDaBusca } from "./localizar";

/**
 * O painel de Localizar e substituir (Ctrl/⌘+F ou H, ou o botão da página). Escrever em "Localizar" destaca tudo; Enter vai para o próximo
 * (Shift+Enter, o anterior). "Substituir por" vazio APAGA o que foi achado — um a um ou tudo de uma vez.
 */
export function PainelLocalizar({ editor, editavel, aoFechar }: { editor: Editor; editavel: boolean; aoFechar: () => void }) {
  const toast = useToast();
  const [termo, setTermo] = useState(() => { const { from, to, empty } = editor.state.selection; const t = empty ? "" : editor.state.doc.textBetween(from, to, " "); return t.length > 0 && t.length <= 80 && !t.includes("\n") ? t : ""; });
  const [troca, setTroca] = useState("");
  const [opcoes, setOpcoes] = useState<OpcoesDaBusca>(OPCOES_PADRAO);
  const [, redesenhar] = useReducer((n: number) => n + 1, 0);
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => { campo.current?.focus(); campo.current?.select(); }, []);
  useEffect(() => { definirBusca(editor.view, termo, opcoes); }, [editor, termo, opcoes]);
  useEffect(() => { editor.on("transaction", redesenhar); return () => { editor.off("transaction", redesenhar); }; }, [editor]);
  useEffect(() => () => limparBusca(editor.view), [editor]);

  const { achados, ativo } = estadoDaBusca(editor.view);
  const n = achados.length;
  const resumo = termo === "" ? "" : n === 0 ? "Nada encontrado" : `${ativo + 1} de ${n}`;
  const todos = () => { const q = substituirTodos(editor.view, troca); if (q) toast(troca === "" ? `${q} ${q === 1 ? "trecho apagado" : "trechos apagados"}` : `${q} ${q === 1 ? "trecho trocado" : "trechos trocados"}`); };
  const teclas = (e: React.KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); aoFechar(); } };

  return (
    <div className="an-localizar-ancora">
    <div className="an-localizar" role="search" aria-label="Localizar e substituir" onKeyDown={teclas} onClick={(e) => e.stopPropagation()} data-testid="painel-localizar">
      <div className="an-localizar__linha">
        <input ref={campo} className="an-localizar__campo" value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Localizar" aria-label="Localizar"
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); irParaAchado(editor.view, e.shiftKey ? -1 : 1); } }} data-testid="localizar-termo" />
        <span className="an-localizar__resumo" aria-live="polite" data-testid="localizar-resumo">{resumo}</span>
        <button type="button" className="an-localizar__bt" onClick={() => irParaAchado(editor.view, -1)} disabled={n === 0} aria-label="Anterior" title="Anterior (Shift+Enter)"><ArrowUp size={16} /></button>
        <button type="button" className="an-localizar__bt" onClick={() => irParaAchado(editor.view, 1)} disabled={n === 0} aria-label="Próximo" title="Próximo (Enter)"><ArrowDown size={16} /></button>
        <button type="button" className="an-localizar__bt" onClick={aoFechar} aria-label="Fechar" title="Fechar (Esc)"><X size={16} /></button>
      </div>
      {editavel && (
        <div className="an-localizar__linha">
          <input className="an-localizar__campo" value={troca} onChange={(e) => setTroca(e.target.value)} placeholder="Substituir por (vazio apaga)" aria-label="Substituir por"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); substituirAtual(editor.view, troca); } }} data-testid="localizar-troca" />
          <button type="button" className="an-localizar__acao" onClick={() => substituirAtual(editor.view, troca)} disabled={n === 0} data-testid="localizar-substituir">Substituir</button>
          <button type="button" className="an-localizar__acao an-localizar__acao--forte" onClick={todos} disabled={n === 0} data-testid="localizar-todos">{troca === "" ? "Apagar todos" : "Substituir todos"}</button>
        </div>
      )}
      <div className="an-localizar__linha an-localizar__opcoes">
        <label><input type="checkbox" checked={opcoes.maiusculas} onChange={(e) => setOpcoes({ ...opcoes, maiusculas: e.target.checked })} /> Maiúsculas e minúsculas</label>
        <label><input type="checkbox" checked={opcoes.palavraInteira} onChange={(e) => setOpcoes({ ...opcoes, palavraInteira: e.target.checked })} /> Palavra inteira</label>
      </div>
    </div>
    </div>
  );
}
