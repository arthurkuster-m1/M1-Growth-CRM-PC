"use client";

import { useState } from "react";

import { CAMPO, BOTAO_PRINCIPAL } from "@/components/conteudo/Pecas";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SeletorDeOpcao } from "@/components/motor/SeletorDeOpcao";
import { CORES_DA_OPCAO, type CorDaOpcao } from "@/lib/tarefas/opcoes-de-status";

/** A cor sai do NOME: a mesma linha tem a mesma cor em toda tela, sem guardar nada. */
export function corDaLinha(linha: string): CorDaOpcao {
  let soma = 0;
  for (const c of linha) soma = (soma * 31 + c.codePointAt(0)!) % 9973;
  return CORES_DA_OPCAO[soma % CORES_DA_OPCAO.length]!;
}

/** As linhas das Configurações e do Playbook, mais as que alguma peça já usa. */
export function opcoesDeLinha(linhas: readonly string[], emUso: readonly (string | null)[]) {
  const todas = [...new Set([...linhas, ...emUso.filter((l): l is string => Boolean(l))])];
  return todas.map((l) => ({ id: l, rotulo: l, cor: corDaLinha(l) }));
}

/** Escolhe a linha editorial numa lista, ou escreve uma nova ali mesmo. */
export function SeletorDaLinha({
  valor,
  opcoes,
  podeEditar,
  aoMudar,
}: {
  valor: string | null;
  opcoes: ReturnType<typeof opcoesDeLinha>;
  podeEditar: boolean;
  aoMudar: (linha: string | null) => void;
}) {
  return (
    <SeletorDeOpcao
      opcoes={opcoes}
      valorId={valor ?? undefined}
      podeEditar={podeEditar}
      rotulo="Linha editorial"
      aoEscolher={aoMudar}
      aoLimpar={() => aoMudar(null)}
      renderizarEditor={(voltar) => (
        <NovaLinha
          aoUsar={(l) => {
            aoMudar(l);
            voltar();
          }}
        />
      )}
    >
      {valor ? (
        <Etiqueta cor={corDaLinha(valor)}>{valor}</Etiqueta>
      ) : (
        <span className="text-sm text-muted-foreground">—</span>
      )}
    </SeletorDeOpcao>
  );
}

function NovaLinha({ aoUsar }: { aoUsar: (linha: string) => void }) {
  const [texto, setTexto] = useState("");
  return (
    <form
      className="grid gap-2 p-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (texto.trim()) aoUsar(texto.trim());
      }}
    >
      <label className="grid gap-1 text-sm">
        Nova linha editorial
        <input
          autoFocus
          value={texto}
          maxLength={120}
          onChange={(e) => setTexto(e.target.value)}
          className={CAMPO}
        />
      </label>
      <button type="submit" disabled={!texto.trim()} className={BOTAO_PRINCIPAL}>
        Usar esta linha
      </button>
    </form>
  );
}
