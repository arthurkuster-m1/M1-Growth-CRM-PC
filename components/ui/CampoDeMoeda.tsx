"use client";

import {
  useCallback,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
  type Ref,
} from "react";

import {
  REAL,
  centavosDaMoeda,
  digitarMoeda,
  normalizarMoeda,
  textoDaMoeda,
} from "@/lib/moeda-digitada";

/**
 * O campo de dinheiro do app inteiro: "1000" já aparece como "R$ 1.000,00" enquanto se digita, e a
 * vírgula leva aos centavos. As contas estão em `lib/moeda-digitada.ts`.
 */

type DoInput = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "value" | "defaultValue" | "onChange" | "type"
>;

/** Liga um `<input>` à máscara: devolve o que fazer a cada tecla e mantém o cursor no lugar. */
export function useMascaraDeMoeda(
  texto: string,
  opcoes: { simbolo?: string; aceitaNegativo?: boolean },
) {
  const campo = useRef<HTMLInputElement | null>(null);
  const cursor = useRef<number | null>(null);
  const peloPonto = useRef(false);
  const [, redesenhar] = useReducer((n: number) => n + 1, 0);

  // Depois de o React escrever o texto formatado, o cursor iria para o fim: volta para onde estava.
  useLayoutEffect(() => {
    const el = campo.current;
    const onde = cursor.current;
    cursor.current = null;
    if (el && onde !== null && el === document.activeElement) el.setSelectionRange(onde, onde);
  });

  const digitar = useCallback(
    (e: ChangeEvent<HTMLInputElement>): string => {
      const nativo = e.nativeEvent as Partial<InputEvent>;
      campo.current = e.currentTarget;
      const r = digitarMoeda({
        antes: texto,
        agora: e.target.value,
        cursor: e.target.selectionStart ?? e.target.value.length,
        dado: nativo.data,
        tipo: nativo.inputType,
        peloPonto: peloPonto.current,
        ...opcoes,
      });
      cursor.current = r.cursor;
      peloPonto.current = r.peloPonto;
      redesenhar(); // o texto pode não mudar (vírgula repetida): mesmo assim o cursor precisa voltar
      return r.texto;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [texto, opcoes.simbolo, opcoes.aceitaNegativo],
  );
  return digitar;
}

/** O valor guardado é o TEXTO já formatado ("R$ 1.500,00"); quem salva lê com `centavosDaMoeda`. */
export function CampoDeMoeda({
  valor,
  aoMudar,
  ariaLabel,
  simbolo = REAL,
  ref,
  ...resto
}: DoInput & {
  valor: string;
  aoMudar: (valor: string) => void;
  ariaLabel?: string;
  simbolo?: string;
  ref?: Ref<HTMLInputElement>;
}) {
  const texto = normalizarMoeda(valor, simbolo);
  const digitar = useMascaraDeMoeda(texto, { simbolo });
  return (
    <input
      inputMode="decimal"
      autoComplete="off"
      placeholder={`${simbolo} 0,00`}
      aria-label={ariaLabel}
      {...resto}
      ref={ref}
      type="text"
      value={texto}
      onChange={(e) => aoMudar(digitar(e))}
    />
  );
}

/** O mesmo campo para quem guarda CENTAVOS (`null` = vazio). */
export function CampoDeCentavos({
  centavos,
  aoMudar,
  aceitaNegativo = false,
  simbolo = REAL,
  ref,
  ...resto
}: DoInput & {
  centavos: number | null;
  aoMudar: (centavos: number | null) => void;
  aceitaNegativo?: boolean;
  simbolo?: string;
  ref?: Ref<HTMLInputElement>;
}) {
  const [escrito, setEscrito] = useState(() => textoDaMoeda(centavos || null, simbolo));
  // O texto da pessoa vale enquanto disser o mesmo número; mudou por fora, mostra o novo.
  const texto =
    (centavosDaMoeda(escrito) ?? 0) === (centavos ?? 0)
      ? escrito
      : textoDaMoeda(centavos || null, simbolo);
  const digitar = useMascaraDeMoeda(texto, { simbolo, aceitaNegativo });
  return (
    <input
      inputMode={aceitaNegativo ? "text" : "decimal"}
      autoComplete="off"
      placeholder={`${simbolo} 0,00`}
      {...resto}
      ref={ref}
      type="text"
      value={texto}
      onChange={(e) => {
        const novo = digitar(e);
        setEscrito(novo);
        aoMudar(centavosDaMoeda(novo));
      }}
    />
  );
}
