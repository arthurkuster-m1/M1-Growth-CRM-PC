"use client";

import { useState } from "react";
import { toast } from "sonner";

import { BOTAO, BOTAO_PRINCIPAL } from "@/components/conteudo/Pecas";
import { Textarea } from "@/components/ui/textarea";
import { useAcoesDasPecas } from "@/hooks/conteudo/usePecas";
import type { Peca } from "@/lib/conteudo/pecas";
import { Check, PencilSimple } from "@/lib/ui/icons";

/** Aprovar ou pedir ajuste. Vale para a versão que a pessoa está vendo; outra versão é recusada. */
export function DecisaoDaPeca({ peca, pelaAgencia }: { peca: Peca; pelaAgencia: boolean }) {
  const { mudarStatus } = useAcoesDasPecas();
  const [pedindo, setPedindo] = useState(false);
  const [comentario, setComentario] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function decidir(acao: "aprovar" | "pedir_ajuste") {
    setOcupado(true);
    const deu = await mudarStatus(peca.id, acao, {
      versao: peca.versao,
      ...(acao === "pedir_ajuste" ? { comentario: comentario.trim() } : {}),
    });
    setOcupado(false);
    if (deu) toast.success(acao === "aprovar" ? "Peça aprovada." : "Pedido de ajuste enviado.");
  }

  return (
    <div className="grid grid-cols-1 gap-3 border-t pt-4">
      {pelaAgencia ? (
        <p className="text-sm text-muted-foreground">
          Se você decidir aqui, fica registrado que foi a agência, em nome do cliente.
        </p>
      ) : null}
      {pedindo ? (
        <form
          className="grid grid-cols-1 gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void decidir("pedir_ajuste");
          }}
        >
          <label className="grid gap-1.5 text-sm font-medium">
            O que precisa mudar?
            <Textarea
              autoFocus
              value={comentario}
              maxLength={4000}
              rows={4}
              onChange={(e) => setComentario(e.target.value)}
              placeholder="Ex.: trocar a foto da capa e tirar o preço da legenda."
            />
          </label>
          <div className="grid grid-cols-1 gap-2 sm:flex">
            <button
              type="submit"
              disabled={ocupado || !comentario.trim()}
              className={BOTAO_PRINCIPAL}
            >
              Enviar pedido de ajuste
            </button>
            <button
              type="button"
              disabled={ocupado}
              onClick={() => setPedindo(false)}
              className={BOTAO}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:flex">
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void decidir("aprovar")}
            className={BOTAO_PRINCIPAL}
          >
            <Check size={18} weight="bold" aria-hidden />
            Aprovar
          </button>
          <button
            type="button"
            disabled={ocupado}
            onClick={() => setPedindo(true)}
            className={BOTAO}
          >
            <PencilSimple size={18} aria-hidden />
            Pedir ajuste
          </button>
        </div>
      )}
    </div>
  );
}
