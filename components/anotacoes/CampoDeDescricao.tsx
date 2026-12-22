"use client";

import { useEffect, useRef, useState } from "react";

import { EditorDeTexto } from "@/components/anotacoes/EditorDeTexto";
import { mesmoDocumento, type Documento } from "@/lib/anotacoes/documento";
import type { LugarDosArquivos } from "@/lib/anotacoes/midia/arquivos";
import { escreverDescricao, lerDescricao } from "@/lib/tarefas/descricao";
import { cn } from "@/lib/utils";

const ESPERA_PARA_SALVAR_MS = 700;

/**
 * O editor de anotações num campo cuja coluna é TEXTO (a descrição da tarefa, as notas da campanha).
 * Grava sozinho ao parar de digitar, ao sair do campo e ao fechar a tela. O `valor` é lido UMA vez:
 * para trocar de registro, mude a `key`.
 */
export function CampoDeDescricao({
  valor,
  podeEditar,
  aoSalvar,
  aCadaTecla = false,
  limite,
  avisoDeTamanho,
  lugar,
  envioDasImagens,
  rotulo,
  className,
}: {
  valor: string | null;
  podeEditar: boolean;
  aoSalvar: (texto: string | null) => void;
  /** O texto vale na hora (um rascunho que ainda vai ser criado por um botão). */
  aCadaTecla?: boolean;
  limite: number;
  avisoDeTamanho: string;
  lugar: LugarDosArquivos;
  envioDasImagens?: string;
  rotulo: string;
  className?: string;
}) {
  const [inicial] = useState(() => lerDescricao(valor));
  const [grandeDemais, setGrandeDemais] = useState(false);
  const pendente = useRef<Documento | null>(null);
  const editou = useRef(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const atual = useRef({ aoSalvar, limite });
  useEffect(() => {
    atual.current = { aoSalvar, limite };
  });

  const [gravar] = useState(() => () => {
    clearTimeout(temporizador.current);
    const documento = pendente.current;
    if (!documento) return;
    pendente.current = null;
    const texto = escreverDescricao(documento);
    const passou = texto !== null && texto.length > atual.current.limite;
    setGrandeDemais(passou);
    if (!passou) atual.current.aoSalvar(texto);
  });
  // Fechar o painel (ou sair da página) não perde o que ainda não foi gravado.
  useEffect(() => gravar, [gravar]);

  const mudar = (documento: Documento) => {
    // O editor arruma o texto ao abrir (linha vazia no fim): isso não é edição.
    if (!editou.current && mesmoDocumento(inicial, documento)) return;
    editou.current = true;
    pendente.current = documento;
    if (aCadaTecla) return gravar();
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(gravar, ESPERA_PARA_SALVAR_MS);
  };

  return (
    <div
      className="flex min-w-0 flex-1 flex-col"
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && gravar()}
    >
      <div
        role="group"
        aria-label={rotulo}
        className={cn(
          "flex min-w-0 flex-1 flex-col rounded-xl border bg-card p-3 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20 [&>.an-papel]:flex-1",
          podeEditar && "cursor-text",
          className,
        )}
      >
        <EditorDeTexto
          inicial={inicial}
          editavel={podeEditar}
          lugar={lugar}
          envioDasImagens={envioDasImagens}
          aoMudar={mudar}
          soTexto={!podeEditar}
        />
      </div>
      {grandeDemais ? (
        <p role="alert" className="mt-1 text-sm text-error-fg">
          {avisoDeTamanho}
        </p>
      ) : null}
    </div>
  );
}
