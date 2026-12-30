"use client";

import { useState } from "react";
import { toast } from "sonner";

import { EditorDeTexto } from "@/components/anotacoes/EditorDeTexto";
import { useSalvarRoteiro } from "@/hooks/vendas/useRoteiros";
import { LUGAR_DA_AGENDA } from "@/lib/anotacoes/midia/arquivos";
import { cn } from "@/lib/utils";
import type { TextoDoRoteiro } from "@/lib/vendas/roteiros";

import { CAMPO, PRIMARIO, Rotulado, SECUNDARIO } from "../treino/pecas";

/** Escrever um roteiro: o nome e as etapas. O mesmo em Vendas › Roteiro e no tipo de agendamento. */
export function EditorDoRoteiro({
  id,
  inicial,
  tipos = [],
  aoSalvar,
  aoCancelar,
}: {
  /** `null` = um roteiro novo. */
  id: string | null;
  inicial: TextoDoRoteiro;
  /** Onde ele já aparece: a mudança vale em todos. */
  tipos?: readonly { nome: string }[];
  aoSalvar: (id: string) => void;
  aoCancelar: () => void;
}) {
  const salvar = useSalvarRoteiro();
  const [nome, setNome] = useState(inicial.nome);
  const [documento, setDocumento] = useState(inicial.documento);
  return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
      <Rotulado rotulo="Nome do roteiro">
        {(campo) => (
          <input
            id={campo}
            className={cn(CAMPO, "h-12")}
            value={nome}
            maxLength={80}
            placeholder="Ex.: Reunião de diagnóstico"
            onChange={(e) => setNome(e.target.value)}
          />
        )}
      </Rotulado>
      <div className="grid min-w-0 gap-2">
        <p className="text-base font-medium">Etapas e falas</p>
        <p className="text-base text-muted-foreground">
          Cada título é uma etapa da reunião. Embaixo, escreva o que falar. Troque o que está entre
          [colchetes] ou deixe para completar na hora.
        </p>
        <div className="min-w-0 rounded-xl border bg-card py-3 pr-3">
          <EditorDeTexto
            inicial={inicial.documento}
            editavel
            lugar={LUGAR_DA_AGENDA}
            aoMudar={setDocumento}
          />
        </div>
      </div>
      {tipos.length > 0 ? (
        <p className="rounded-xl bg-secondary px-4 py-3 text-base">
          Aparece em {tipos.map((t) => t.nome).join(", ")}. A mudança vale para{" "}
          {tipos.length === 1 ? "este tipo" : "todos eles"}.
        </p>
      ) : null}
      <div className="grid gap-2 sm:flex sm:justify-end">
        <button
          type="button"
          className={cn(SECUNDARIO, "order-last sm:order-first")}
          onClick={aoCancelar}
        >
          Cancelar
        </button>
        <button
          type="button"
          className={PRIMARIO}
          disabled={!nome.trim() || salvar.isPending}
          onClick={() =>
            salvar.mutate(
              { id, nome: nome.trim(), metodo: inicial.metodo, documento },
              {
                onSuccess: (salvo) => {
                  toast.success(id ? "Roteiro salvo." : "Roteiro criado.");
                  aoSalvar(salvo);
                },
              },
            )
          }
        >
          {salvar.isPending ? "Salvando…" : id ? "Salvar roteiro" : "Criar roteiro"}
        </button>
      </div>
    </div>
  );
}
