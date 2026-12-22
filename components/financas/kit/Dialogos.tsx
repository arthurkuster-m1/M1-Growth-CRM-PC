"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "./Button";

/**
 * Janelas de confirmação e de texto com a cara do app (no lugar dos avisos do navegador: confirm/prompt).
 * `await confirmar("…")` e `await pedirTexto("…")`; <DialogosHost /> fica uma vez na raiz do app.
 */
type Pedido =
  | {
      tipo: "confirmar";
      mensagem: string;
      titulo?: string;
      rotulo: string;
      perigo: boolean;
      resolver: (v: boolean) => void;
    }
  | {
      tipo: "texto";
      mensagem: string;
      titulo?: string;
      rotulo: string;
      inicial: string;
      placeholder?: string;
      resolver: (v: string | null) => void;
    };

let fila: Pedido[] = [];
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());
const empilhar = (p: Pedido) => {
  fila = [...fila, p];
  avisar();
};
const desempilhar = () => {
  fila = fila.slice(1);
  avisar();
};

export const confirmar = (
  mensagem: string,
  o: { titulo?: string; rotulo?: string; perigo?: boolean } = {},
): Promise<boolean> =>
  new Promise((resolver) =>
    empilhar({
      tipo: "confirmar",
      mensagem,
      titulo: o.titulo,
      rotulo: o.rotulo ?? "Confirmar",
      perigo: o.perigo ?? false,
      resolver,
    }),
  );

export const pedirTexto = (
  mensagem: string,
  o: { titulo?: string; rotulo?: string; inicial?: string; placeholder?: string } = {},
): Promise<string | null> =>
  new Promise((resolver) =>
    empilhar({
      tipo: "texto",
      mensagem,
      titulo: o.titulo,
      rotulo: o.rotulo ?? "OK",
      inicial: o.inicial ?? "",
      placeholder: o.placeholder,
      resolver,
    }),
  );

export function DialogosHost() {
  const lista = useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => {
        ouvintes.delete(f);
      };
    },
    () => fila,
    () => fila,
  );
  const p = lista[0];
  if (!p) return null;
  return <Janela key={lista.length + p.mensagem} p={p} />;
}

function Janela({ p }: { p: Pedido }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [texto, setTexto] = useState(p.tipo === "texto" ? p.inicial : "");
  const feito = useRef(false);
  const fechar = (ok: boolean) => {
    if (feito.current) return;
    feito.current = true;
    if (p.tipo === "confirmar") p.resolver(ok);
    else p.resolver(ok ? texto : null);
    desempilhar();
  };
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="fi-aviso"
      aria-labelledby="fi-aviso-t"
      onCancel={(e) => {
        e.preventDefault();
        fechar(false);
      }}
      onClick={(e) => {
        if (e.target === ref.current) fechar(false);
      }}
    >
      <form
        className="fi-aviso__corpo"
        onSubmit={(e) => {
          e.preventDefault();
          fechar(true);
        }}
      >
        {p.titulo ? (
          <h2 id="fi-aviso-t" className="t-h3">
            {p.titulo}
          </h2>
        ) : (
          <span id="fi-aviso-t" hidden />
        )}
        <p className="t-body">{p.mensagem}</p>
        {p.tipo === "texto" && (
          <input
            className="fi-input"
            autoFocus
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder={p.placeholder}
            aria-label={p.mensagem}
          />
        )}
        <div className="fi-aviso__acoes">
          <Button type="button" variant="secondary" onClick={() => fechar(false)}>
            Cancelar
          </Button>
          <Button
            type="submit"
            variant={p.tipo === "confirmar" && p.perigo ? "danger" : "primary"}
            autoFocus={p.tipo === "confirmar"}
          >
            {p.rotulo}
          </Button>
        </div>
      </form>
    </dialog>
  );
}
