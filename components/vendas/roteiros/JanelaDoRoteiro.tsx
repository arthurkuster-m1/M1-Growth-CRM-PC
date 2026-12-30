"use client";

import { useRef, useState } from "react";

import { useEditorNaJanela } from "@/components/anotacoes/useEditorNaJanela";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { RoteiroNaTela } from "@/lib/vendas/roteiros";

import { EditorDoRoteiro } from "./EditorDoRoteiro";
import { EscolherComeco, roteiroEmCimaDe } from "./pecas";

/** Criar ou editar um roteiro sem sair de onde a pessoa está (o tipo de agendamento). */
export function JanelaDoRoteiro({
  roteiro,
  meus,
  prontos,
  aoSalvar,
  aoFechar,
}: {
  /** O que editar; um pronto vira um roteiro novo em cima dele; `null` = pergunta de onde começar. */
  roteiro: RoteiroNaTela | null;
  meus: readonly RoteiroNaTela[];
  prontos: readonly RoteiroNaTela[];
  aoSalvar: (id: string) => void;
  aoFechar: () => void;
}) {
  const naJanela = useEditorNaJanela(true);
  const [comeco, setComeco] = useState<RoteiroNaTela | null | undefined>(roteiro ?? undefined);
  const mexeu = useRef(false);
  const sair = () => {
    if (!mexeu.current || window.confirm("Sair sem salvar o roteiro?")) aoFechar();
  };
  const editando = roteiro && !roteiro.pronto ? roteiro : null;
  return (
    <Dialog open onOpenChange={(abre) => !abre && sair()}>
      <DialogContent
        {...naJanela}
        // Um toque fora não pode jogar fora o que a pessoa escreveu.
        onInteractOutside={(e) => e.preventDefault()}
        className="flex h-dvh max-h-none w-screen max-w-3xl flex-col gap-0 overflow-hidden p-0 sm:h-[calc(100dvh-3rem)] sm:w-[calc(100vw-3rem)]"
      >
        <div className="border-b px-4 pt-5 pr-14 pb-4 sm:px-6">
          <DialogTitle className="text-left text-xl font-bold">
            {editando ? "Editar roteiro" : "Novo roteiro"}
          </DialogTitle>
          <DialogDescription className="text-left text-base">
            {comeco === undefined
              ? "De onde você quer começar?"
              : editando
                ? "O mesmo roteiro de Vendas › Roteiro."
                : "Ele fica guardado em Vendas › Roteiro."}
          </DialogDescription>
        </div>
        <div
          className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6"
          onInput={() => (mexeu.current = true)}
        >
          {comeco === undefined ? (
            <EscolherComeco meus={meus} prontos={prontos} aoEscolher={setComeco} />
          ) : (
            <EditorDoRoteiro
              id={editando?.id ?? null}
              inicial={
                editando
                  ? {
                      nome: editando.nome,
                      metodo: editando.metodo,
                      documento: editando.documento,
                    }
                  : roteiroEmCimaDe(comeco)
              }
              tipos={editando?.tipos}
              aoSalvar={aoSalvar}
              aoCancelar={aoFechar}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
