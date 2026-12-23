"use client";

import { createContext } from "react";

import { variaveisDoLead, type FotoDoLead, type Variavel } from "@/lib/automation/variaveis";
import { CaretDown } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** Põe uma variável no campo em edição; `null` quando o passo aberto não tem texto para receber. */
export const UsarVariavel = createContext<((chave: string) => void) | null>(null);

/** Uma lista de dados com nome e valor. Com `onUsar`, clicar põe a variável no campo que está sendo preenchido. */
export function ListaDeVariaveis({
  variaveis,
  soComValor = false,
  onUsar,
}: {
  variaveis: readonly Variavel[];
  soComValor?: boolean;
  onUsar?: ((chave: string) => void) | null;
}) {
  const lista = soComValor ? variaveis.filter((v) => v.valor) : variaveis;
  if (lista.length === 0) {
    return <p className="p-2 text-sm text-muted-foreground">Nenhum dado.</p>;
  }
  return (
    <ul className="space-y-0.5">
      {lista.map((v) => {
        const conteudo = (
          <>
            <span className="block text-sm font-medium">{v.rotulo}</span>
            <span
              className={cn(
                "block text-sm break-words",
                v.valor ? "text-foreground/80" : "text-muted-foreground italic",
              )}
            >
              {v.valor || "vazio"}
            </span>
          </>
        );
        return (
          <li key={v.chave}>
            {onUsar ? (
              <button
                type="button"
                title={`Usar {{${v.chave}}}`}
                // O campo de texto não perde o cursor ao clicar aqui.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onUsar(v.chave)}
                className="min-h-11 w-full rounded-lg border border-transparent px-2 py-1 text-left hover:border-primary hover:bg-accent-soft"
              >
                {conteudo}
              </button>
            ) : (
              <div className="px-2 py-1">{conteudo}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export function Grupo({
  titulo,
  detalhe,
  aberto = false,
  children,
}: {
  titulo: React.ReactNode;
  detalhe?: string;
  aberto?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details open={aberto} className="group rounded-xl border border-border bg-card">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-3 py-2 text-sm [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{titulo}</span>
          {detalhe && <span className="block truncate text-muted-foreground">{detalhe}</span>}
        </span>
        <CaretDown
          size={14}
          aria-hidden
          className="shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
        />
      </summary>
      <div className="border-t border-border p-1.5">{children}</div>
    </details>
  );
}

export const DadosDoLead = ({ foto }: { foto: FotoDoLead }) => (
  <ListaDeVariaveis variaveis={variaveisDoLead(foto)} soComValor />
);

export const nomeDoLead = (foto: Pick<FotoDoLead, "nome" | "telefone">) =>
  foto.nome ?? foto.telefone ?? "Lead sem nome";
