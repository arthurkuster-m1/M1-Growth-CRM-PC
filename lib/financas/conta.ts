/** Conta dentro do campo de valor: "100 + 50 − 20". Tudo em centavos. `termos` são as parcelas já confirmadas (com sinal); `atual` é o que está sendo digitado. */
export type Conta = { termos: number[]; atual: number; neg: boolean };

export const contaVazia = (): Conta => ({ termos: [], atual: 0, neg: false });
export const contaDoValor = (v: number): Conta => ({ termos: [], atual: Math.abs(v), neg: v < 0 });
export const totalDaConta = (c: Conta) =>
  c.termos.reduce((s, t) => s + t, 0) + (c.neg ? -c.atual : c.atual);

/** Digitou "+" ou "−": confirma o que estava no campo e escolhe o sinal do próximo. Sem nada digitado, "−" no começo vira valor negativo (reembolso) e "+" só troca o sinal. */
export function operar(c: Conta, op: "+" | "-", aceitaNegativo = true): Conta {
  if (c.atual === 0) {
    if (c.termos.length === 0 && op === "-" && !aceitaNegativo) return c;
    return { ...c, neg: op === "-" };
  }
  return { termos: [...c.termos, c.neg ? -c.atual : c.atual], atual: 0, neg: op === "-" };
}

/** Enter / "=": junta tudo no total, que volta para o campo. */
export function fecharConta(c: Conta): Conta {
  return contaDoValor(totalDaConta(c));
}

const f = (cents: number) =>
  (Math.abs(cents) / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

/** "100,00 + 50,00 − 20,00 = 130,00" (vazio quando não há conta, só um valor). */
export function descricaoDaConta(c: Conta): string {
  if (c.termos.length === 0) return "";
  const partes = c.termos.map((t, i) =>
    i === 0 ? (t < 0 ? "−" : "") + f(t) : `${t < 0 ? "−" : "+"} ${f(t)}`,
  );
  if (c.atual > 0) partes.push(`${c.neg ? "−" : "+"} ${f(c.atual)}`);
  const total = totalDaConta(c);
  return `${partes.join(" ")} = ${total < 0 ? "−" : ""}${f(total)}`;
}
