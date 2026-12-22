"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";

import { BOTAO, BOTAO_PRINCIPAL, CAMPO, copiarTexto } from "@/components/conteudo/Pecas";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useAcoesDoPlaybook } from "@/hooks/conteudo/usePlaybook";
import {
  importarDoTexto,
  pedidoDoPlaybook,
  totalDaImportacao,
  type Importacao,
} from "@/lib/conteudo/playbook";
import { Copy } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function resumoDaImportacao(i: Importacao): string {
  const partes = [
    i.ganchos.length > 0 ? plural(i.ganchos.length, "gancho", "ganchos") : "",
    i.linhas.length > 0 ? plural(i.linhas.length, "linha editorial", "linhas editoriais") : "",
    Object.keys(i.formatos).length > 0
      ? plural(Object.keys(i.formatos).length, "formato", "formatos")
      : "",
    i.grade.length > 0 ? plural(i.grade.length, "publicação na grade", "publicações na grade") : "",
    Object.keys(i.metas).length > 0 ? plural(Object.keys(i.metas).length, "meta", "metas") : "",
  ].filter(Boolean);
  return partes.length > 1
    ? `${partes.slice(0, -1).join(", ")} e ${partes.at(-1)}`
    : (partes[0] ?? "");
}

export function useImportarParaOPlaybook() {
  const { importar } = useAcoesDoPlaybook();
  const [ocupado, setOcupado] = useState(false);
  return {
    ocupado,
    trazer: async (conteudo: Importacao): Promise<boolean> => {
      setOcupado(true);
      const r = await importar(conteudo);
      setOcupado(false);
      if (!r) return false;
      toast.success(
        r.ganchos + r.linhas === 0
          ? "Pronto. Os ganchos e as linhas desse texto já estavam aqui."
          : `Pronto: ${plural(r.ganchos, "gancho novo", "ganchos novos")} e ${plural(r.linhas, "linha nova", "linhas novas")}.`,
      );
      return true;
    },
  };
}

/** COLAR DE UMA VEZ: uma lista de ganchos, ou as tabelas do playbook que vêm do cofre. */
export function ImportarParaOPlaybook({ aoFechar }: { aoFechar: () => void }) {
  const [texto, setTexto] = useState("");
  const { trazer, ocupado } = useImportarParaOPlaybook();
  const lido = useMemo(() => importarDoTexto(texto), [texto]);
  const achou = totalDaImportacao(lido) > 0;
  return (
    <Dialog open onOpenChange={(a) => (a ? null : aoFechar())}>
      <DialogContent className="p-4 sm:max-w-xl sm:p-6">
        <DialogTitle>Colar de uma vez</DialogTitle>
        <DialogDescription>
          Cole uma lista com um gancho por linha, ou as tabelas do playbook do cofre. O que já
          existe aqui não muda.
        </DialogDescription>
        <button
          type="button"
          className={BOTAO}
          onClick={() =>
            void copiarTexto(
              pedidoDoPlaybook(),
              "Pedido copiado. Troque o que está entre [colchetes].",
            )
          }
        >
          <Copy size={16} aria-hidden />
          Copiar pedido para a IA
        </button>
        <textarea
          value={texto}
          rows={9}
          autoFocus
          maxLength={100_000}
          aria-label="Texto para colar"
          placeholder={
            "O erro que faz [público] perder [resultado]\nNinguém te conta isto sobre [tema]"
          }
          onChange={(e) => setTexto(e.target.value)}
          className={cn(CAMPO, "py-2.5 leading-relaxed")}
        />
        {texto.trim() ? (
          <div className="grid gap-2 rounded-xl bg-secondary/50 p-3 text-sm" aria-live="polite">
            <p className="font-medium">
              {achou ? `Encontrei ${resumoDaImportacao(lido)}.` : "Não reconheci nada neste texto."}
            </p>
            {lido.ganchos.length > 0 ? (
              <ul className="grid max-h-36 gap-1 overflow-y-auto text-muted-foreground">
                {lido.ganchos.map((g) => (
                  <li key={g.texto} className="[overflow-wrap:anywhere]">
                    {g.texto}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <button type="button" onClick={aoFechar} className={BOTAO}>
            Cancelar
          </button>
          <button
            type="button"
            disabled={!achou || ocupado}
            onClick={() => void trazer(lido).then((deu) => (deu ? aoFechar() : null))}
            className={BOTAO_PRINCIPAL}
          >
            Guardar
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
