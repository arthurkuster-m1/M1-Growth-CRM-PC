"use client";

import {
  forwardRef,
  useState,
  useEffect,
  useId,
  useRef,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type TextareaHTMLAttributes,
  cloneElement,
} from "react";
import { cx } from "./cx";
import { CampoDeCentavos, useMascaraDeMoeda } from "@/components/ui/CampoDeMoeda";
import { centavosDaMoeda, textoDaMoeda } from "@/lib/moeda-digitada";
import {
  contaDoValor,
  descricaoDaConta,
  fecharConta,
  operar,
  totalDaConta,
  type Conta,
} from "@/lib/financas/conta";

/** Rótulo + campo + dica/erro, ligados por id (leitor de tela lê tudo junto). */
export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: ReactElement<{ id?: string; "aria-describedby"?: string; "aria-invalid"?: boolean }>;
}) {
  const id = useId();
  const nota = error ?? hint;
  return (
    <div className="fi-field">
      <label className="fi-label" htmlFor={id}>
        {label}
      </label>
      {cloneElement(children, {
        id,
        "aria-describedby": nota ? `${id}-nota` : undefined,
        "aria-invalid": error ? true : undefined,
      })}
      {nota && (
        <span id={`${id}-nota`} className={error ? "fi-error-text" : "fi-hint"}>
          {nota}
        </span>
      )}
    </div>
  );
}

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement> & { money?: boolean }
>(function Input({ className, money, ...p }, ref) {
  return (
    <input ref={ref} className={cx("fi-input", money && "fi-input--money", className)} {...p} />
  );
});

/** `autoAjuste`: a caixa abre do tamanho do texto e acompanha o que é digitado; o redimensionar manual continua valendo. */
export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { autoAjuste?: boolean }
>(function Textarea({ className, autoAjuste, ...p }, ref) {
  const interno = useRef<HTMLTextAreaElement | null>(null);
  useEffect(() => {
    const el = interno.current;
    if (!autoAjuste || !el) return;
    const ajustar = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight + (el.offsetHeight - el.clientHeight)}px`;
    };
    ajustar();
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, [autoAjuste, p.value]);
  return (
    <textarea
      ref={(el) => {
        interno.current = el;
        if (typeof ref === "function") ref(el);
        else if (ref) ref.current = el;
      }}
      className={cx("fi-textarea", className)}
      {...p}
    />
  );
});

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className="fi-switch"
      onClick={() => onChange(!checked)}
    />
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  block,
  className,
}: {
  options: { value: T; label: ReactNode }[];
  value: T;
  onChange: (v: T) => void;
  block?: boolean;
  className?: string;
}) {
  return (
    <div className={cx("fi-segmented", block && "fi-segmented--block", className)} role="group">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <div className="fi-chips" role="group">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          className="fi-chip"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Campo de dinheiro (o mesmo do app inteiro): "1000" vira "R$ 1.000,00" ao digitar; a vírgula leva aos centavos. Valor em centavos.
 *  Com `permitirNegativo`, "-" (ou "−") deixa o valor negativo (reembolso, estorno). */
export const ValorInput = forwardRef<
  HTMLInputElement,
  { value: number; onChange: (centavos: number) => void; permitirNegativo?: boolean } & Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "value" | "defaultValue" | "onChange" | "type"
  >
>(function ValorInput({ value, onChange, permitirNegativo, className, ...p }, ref) {
  return (
    <CampoDeCentavos
      {...p}
      ref={ref}
      className={cx("fi-input", "fi-input--money", className)}
      centavos={value}
      aceitaNegativo={permitirNegativo}
      aoMudar={(c) => onChange(c ?? 0)}
    />
  );
});

/** Campo de valor que também faz conta: "+" ou "−" confirmam o número e abrem o próximo; Enter (ou "=") fecha no total.
 *  O campo mostra o que está sendo digitado; a conta aparece pequena, em cinza, embaixo, com o total. `onChange` recebe sempre o total. */
export const ValorConta = forwardRef<
  HTMLInputElement,
  { value: number; onChange: (centavos: number) => void; permitirNegativo?: boolean } & Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "value" | "onChange" | "type"
  >
>(function ValorConta({ value, onChange, permitirNegativo, className, ...p }, ref) {
  const [c, setC] = useState<Conta>(() => contaDoValor(value));
  const fora = (t: number) => (permitirNegativo ? t : Math.max(t, 0));
  // o pai mudou o valor (zerou depois de lançar, por exemplo): recomeça a conta
  useEffect(() => {
    if (fora(totalDaConta(c)) !== value) setC(contaDoValor(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  const aplicar = (n: Conta) => {
    setC(n);
    onChange(fora(totalDaConta(n)));
  };
  const prefixo = c.termos.length === 0 && c.neg && permitirNegativo ? "-" : "";
  // O que a pessoa escreveu vale enquanto disser o mesmo número que está na conta.
  const [escrito, setEscrito] = useState("");
  const doValor = (cents: number) =>
    cents === 0 ? prefixo : textoDaMoeda(prefixo ? -cents : cents);
  const texto =
    Math.abs(centavosDaMoeda(escrito) ?? 0) === c.atual && escrito.startsWith("-") === !!prefixo
      ? escrito
      : doValor(c.atual);
  const digitar = useMascaraDeMoeda(texto, { aceitaNegativo: !!prefixo });
  const desc = descricaoDaConta(c);
  return (
    <div className="fi-valorconta">
      <input
        ref={ref}
        className={cx("fi-input", "fi-input--money", className)}
        inputMode="text"
        autoComplete="off"
        placeholder="R$ 0,00"
        value={texto}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === "=") && c.termos.length > 0) {
            e.preventDefault();
            aplicar(fecharConta(c));
          }
        }}
        onChange={(e) => {
          const t = e.target.value;
          const novo = digitar(e);
          const sinais = (t.match(/[-−–]/g) ?? []).length,
            esperados = prefixo ? 1 : 0;
          // "+" e "−" confirmam o que já estava no campo e começam o próximo número.
          if (t.includes("+") || sinais > esperados) {
            setEscrito("");
            return aplicar(operar(c, t.includes("+") ? "+" : "-", !!permitirNegativo));
          }
          setEscrito(novo);
          const n: Conta = { ...c, atual: Math.abs(centavosDaMoeda(novo) ?? 0) };
          aplicar(sinais < esperados ? { ...n, neg: false } : n);
        }}
        {...p}
      />
      {(desc || c.atual > 0) && (
        <div className="fi-valorconta__linha">
          <span className="fi-valorconta__conta" data-testid="valor-conta">
            {desc}
          </span>
          <span className="fi-valorconta__ops">
            <button
              type="button"
              aria-label="Somar"
              onClick={() => aplicar(operar(c, "+", !!permitirNegativo))}
            >
              +
            </button>
            <button
              type="button"
              aria-label="Subtrair"
              onClick={() => aplicar(operar(c, "-", !!permitirNegativo))}
            >
              −
            </button>
            {c.termos.length > 0 && (
              <button
                type="button"
                aria-label="Fechar a conta"
                onClick={() => aplicar(fecharConta(c))}
              >
                =
              </button>
            )}
          </span>
        </div>
      )}
    </div>
  );
});
