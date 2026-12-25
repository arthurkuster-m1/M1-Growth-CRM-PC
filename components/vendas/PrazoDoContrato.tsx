"use client";

import { useRef } from "react";

import { cn } from "@/lib/utils";

const reais = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const dataBr = (iso: string) => iso.split("-").reverse().join("/");
const CAMPO =
  "h-11 w-full min-w-0 rounded-xl border bg-card px-3 text-base outline-hidden focus:border-primary/60 sm:text-sm";
const ATALHOS = [3, 6, 12];

/** "Fechei com esse cliente 6 meses": quantos meses, quanto por mês e o que isso gera. */
export function PrazoDoContrato({
  texto,
  aoDigitar,
  aoAplicar,
  escolhido,
  valor,
  aoMudarValor,
  parcelas,
}: {
  texto: string;
  aoDigitar: (texto: string) => void;
  aoAplicar: (meses: number | null) => void;
  /** Os meses já aplicados (null = ainda não escolheu). */
  escolhido: number | null;
  valor: string;
  aoMudarValor: (texto: string) => void;
  parcelas: ReadonlyArray<{ due_on: string; cents: number; recebida: boolean }>;
}) {
  const meses = Number(texto) || null;
  const aplicar = () => aoAplicar(meses);
  // Só passar pelo campo não refaz nada: as parcelas podem ter valores ajustados uma a uma.
  const aoEntrar = useRef("");
  const lembrar = (e: React.FocusEvent<HTMLInputElement>) => {
    aoEntrar.current = e.target.value;
  };
  const aoSair = (e: React.FocusEvent<HTMLInputElement>) => {
    if (e.target.value !== aoEntrar.current) aplicar();
  };
  const noEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    aoEntrar.current = e.currentTarget.value;
    aplicar();
  };
  const pagas = parcelas.filter((p) => p.recebida).length;
  const soma = parcelas.reduce((s, p) => s + p.cents, 0);
  const datas = parcelas.map((p) => p.due_on).sort();
  return (
    <div className="grid gap-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid content-start gap-1">
          <span className="text-sm text-muted-foreground">Valor por mês</span>
          <input
            value={valor}
            inputMode="decimal"
            onChange={(e) => aoMudarValor(e.target.value.replace(/[^\d.,]/g, ""))}
            onFocus={lembrar}
            onBlur={aoSair}
            onKeyDown={noEnter}
            className={CAMPO}
          />
        </label>
        <div className="grid content-start gap-1">
          <span className="text-sm text-muted-foreground">Duração do contrato, em meses</span>
          <div className="flex gap-2">
            {ATALHOS.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={escolhido === n}
                aria-label={`${n} meses`}
                onClick={() => aoAplicar(n)}
                className={cn(
                  "h-11 min-w-11 rounded-xl border bg-card px-3 text-sm font-semibold tabular-nums",
                  escolhido === n
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : "hover:bg-secondary",
                )}
              >
                {n}
              </button>
            ))}
            <input
              value={texto}
              inputMode="numeric"
              placeholder="Outro"
              aria-label="Duração do contrato, em meses"
              onChange={(e) => aoDigitar(e.target.value.replace(/\D/g, "").slice(0, 3))}
              onFocus={lembrar}
              onBlur={aoSair}
              onKeyDown={noEnter}
              className={cn(CAMPO, "flex-1")}
            />
          </div>
        </div>
      </div>
      <p className="rounded-lg bg-background/70 px-3 py-2 text-sm" data-testid="resumo-do-contrato">
        {escolhido && parcelas.length > 0 ? (
          <>
            <strong>
              {parcelas.length} {parcelas.length === 1 ? "parcela" : "parcelas"}
            </strong>{" "}
            de {dataBr(datas[0]!)} a {dataBr(datas.at(-1)!)} · total{" "}
            <strong className="tabular-nums">{reais(soma)}</strong>
            {pagas > 0
              ? ` · ${pagas} já ${pagas === 1 ? "recebida" : "recebidas"} (contam no prazo). Para renovar, aumente os meses.`
              : null}
          </>
        ) : (
          "Informe o valor por mês e toque na quantidade de meses para gerar as parcelas."
        )}
      </p>
    </div>
  );
}
