"use client";

import { useRef, useState } from "react";

import { useEscreverTecnica } from "@/hooks/vendas/useTreinoDeVendas";
import { Plus, Sparkle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { TAMANHO_DA_ANOTACAO, pedidoDeEscreverSchema } from "@/lib/vendas/escrever-tecnica";
import type { Momento, TecnicaNova } from "@/lib/vendas/tecnicas";

import { JanelaDaLicao } from "./licao";
import { Aviso, CAMPO, Janela, PRIMARIO, Rotulado, SECUNDARIO } from "./pecas";

const vazia = (momento: Momento): TecnicaNova => ({
  momento,
  nome: "",
  ideia: "",
  quando: "",
  naoUse: "",
  explicacao: "",
  fale: "",
  evite: "",
  cena: "",
  certa: { texto: "", porque: "" },
  erradas: [
    { texto: "", porque: "" },
    { texto: "", porque: "" },
  ],
});

/** A agência cria uma técnica: cola a anotação e a IA escreve no formato, ou preenche tudo à mão. */
export function NovaTecnica({ momento }: { momento: Momento | null }) {
  const escrever = useEscreverTecnica();
  const [aberta, setAberta] = useState(false);
  const [anotacao, setAnotacao] = useState("");
  /** As que esperam revisão, e em qual a pessoa está. */
  const [fila, setFila] = useState<{ tecnicas: TecnicaNova[]; em: number; daIa: boolean } | null>(
    null,
  );
  const campo = useRef<HTMLTextAreaElement>(null);
  const vale = pedidoDeEscreverSchema.safeParse({ anotacao }).success;

  const fechar = () => {
    setAberta(false);
    // O que a IA escreveu espera a revisão: fechar sem querer não joga fora.
    if (!fila?.daIa) setFila(null);
  };
  const seguir = () => {
    if (fila && fila.em + 1 < fila.tecnicas.length) return setFila({ ...fila, em: fila.em + 1 });
    // Todas revistas: a anotação já virou técnica.
    setAnotacao("");
    setAberta(false);
    setFila(null);
  };

  return (
    <>
      <button
        type="button"
        className={cn(SECUNDARIO, "w-full sm:w-fit")}
        onClick={() => setAberta(true)}
      >
        <Plus size={18} aria-hidden />
        {escrever.isPending
          ? "A IA está escrevendo…"
          : fila
            ? "Revisar o que a IA escreveu"
            : "Nova técnica"}
      </button>
      {aberta && fila ? (
        <JanelaDaLicao
          key={fila.em}
          id={null}
          texto={fila.tecnicas[fila.em]!}
          titulo={
            fila.tecnicas.length > 1
              ? `Técnica ${fila.em + 1} de ${fila.tecnicas.length}`
              : "Nova técnica"
          }
          descricao="Leia, ajuste e salve. Vale para todas as empresas da agência."
          aoSalvar={seguir}
          aoFechar={fechar}
          outraAcao={
            fila.daIa
              ? {
                  rotulo: fila.em + 1 < fila.tecnicas.length ? "Pular esta" : "Descartar esta",
                  aoTocar: seguir,
                }
              : undefined
          }
        />
      ) : aberta ? (
        <Janela
          titulo="Nova técnica"
          descricao="Cole a sua anotação, e a IA escreve no formato das outras."
          foco={campo}
          aoFechar={fechar}
          rodape={
            <>
              <button
                type="button"
                className={PRIMARIO}
                disabled={!vale || escrever.isPending}
                onClick={() =>
                  escrever.mutate(anotacao.trim(), {
                    onSuccess: (tecnicas) => setFila({ tecnicas, em: 0, daIa: true }),
                  })
                }
              >
                <Sparkle size={18} aria-hidden />
                {escrever.isPending ? "Escrevendo…" : "Escrever com IA"}
              </button>
              <button
                type="button"
                className={SECUNDARIO}
                disabled={escrever.isPending}
                onClick={() =>
                  setFila({ tecnicas: [vazia(momento ?? "abrir")], em: 0, daIa: false })
                }
              >
                Preencher à mão
              </button>
            </>
          }
        >
          <Rotulado rotulo="Sua anotação">
            {(id) => (
              <textarea
                id={id}
                ref={campo}
                rows={9}
                value={anotacao}
                maxLength={TAMANHO_DA_ANOTACAO}
                placeholder="O que você aprendeu, do jeito que anotou"
                onChange={(e) => setAnotacao(e.target.value)}
                className={cn(CAMPO, "resize-y py-3")}
              />
            )}
          </Rotulado>
          {escrever.isPending ? (
            <p role="status" className="rounded-xl bg-accent-soft px-4 py-3 text-base">
              Isso pode levar um ou dois minutos. Deixe esta janela aberta.
            </p>
          ) : escrever.isError ? (
            <Aviso>{escrever.error.message || "A IA não respondeu. Tente de novo."}</Aviso>
          ) : (
            <p className="text-base">
              Se a anotação tiver mais de uma técnica, você revisa uma por vez. Nada é salvo sem
              você.
            </p>
          )}
        </Janela>
      ) : null}
    </>
  );
}
