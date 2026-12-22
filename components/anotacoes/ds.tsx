"use client";

import {
  cloneElement,
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { createRoot } from "react-dom/client";
import { toast } from "sonner";

import { Botao, Folha } from "@/components/anotacoes/kit-visual";
import { cn } from "@/lib/utils";

/**
 * As peças do design system da Família Kuster que o motor de anotações usa (`components/anotacoes/kit`),
 * com os MESMOS nomes de lá: assim o kit fica igual nos dois aplicativos e só este arquivo muda.
 */
export const Button = Botao;
export const Sheet = Folha;

/** `const toast = useToast(); toast("texto")`. */
const avisar = (texto: string): void => {
  toast(texto);
};
export const useToast = () => avisar;

/** Rótulo + campo + dica/erro, ligados por id (o leitor de tela lê tudo junto). */
export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string | null;
  children: ReactElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }>;
}) {
  const id = useId();
  return (
    <div className="an-campo-form">
      <label htmlFor={id}>{label}</label>
      {cloneElement(children, {
        id,
        "aria-describedby": error ? `${id}-erro` : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {error ? (
        <span id={`${id}-erro`} className="an-erro-texto">
          {error}
        </span>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...resto }, ref) {
    return <input ref={ref} className={cn("an-entrada", className)} {...resto} />;
  },
);

/** Lista de seleção: a do próprio aparelho (no celular abre o seletor nativo). `placeholder` é a opção vazia. */
export function Select({
  className,
  placeholder,
  children,
  ...resto
}: SelectHTMLAttributes<HTMLSelectElement> & { placeholder?: string; children?: ReactNode }) {
  return (
    <select className={cn("an-escolha", className)} {...resto}>
      {children ?? <option value="">{placeholder}</option>}
    </select>
  );
}

interface PedidoDeTexto {
  mensagem: string;
  titulo?: string;
  rotulo?: string;
  inicial?: string;
  placeholder?: string;
}

function JanelaDeTexto({
  pedido,
  aoFechar,
}: {
  pedido: PedidoDeTexto;
  aoFechar: (texto: string | null) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [texto, setTexto] = useState(pedido.inicial ?? "");
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      className="an-aviso"
      aria-label={pedido.titulo ?? pedido.mensagem}
      onCancel={(e) => {
        e.preventDefault();
        aoFechar(null);
      }}
      onClick={(e) => {
        if (e.target === ref.current) aoFechar(null);
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          aoFechar(texto);
        }}
      >
        {pedido.titulo ? <h2 className="an-t-h2">{pedido.titulo}</h2> : null}
        <p className="an-t-corpo">{pedido.mensagem}</p>
        <input
          className="an-entrada"
          autoFocus
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder={pedido.placeholder}
          aria-label={pedido.mensagem}
        />
        <div className="an-aviso__acoes">
          <Botao variant="secondary" onClick={() => aoFechar(null)}>
            Cancelar
          </Botao>
          <Botao type="submit">{pedido.rotulo ?? "OK"}</Botao>
        </div>
      </form>
    </dialog>
  );
}

/** Pergunta um texto numa janela com a cara do app (no lugar do `prompt` do navegador). Nulo = desistiu. */
export function pedirTexto(
  mensagem: string,
  opcoes: Omit<PedidoDeTexto, "mensagem"> = {},
): Promise<string | null> {
  return new Promise((resolver) => {
    const caixa = document.createElement("div");
    document.body.appendChild(caixa);
    const raiz = createRoot(caixa);
    let feito = false;
    raiz.render(
      <JanelaDeTexto
        pedido={{ mensagem, ...opcoes }}
        aoFechar={(texto) => {
          if (feito) return;
          feito = true;
          resolver(texto);
          setTimeout(() => {
            raiz.unmount();
            caixa.remove();
          }, 0);
        }}
      />,
    );
  });
}
