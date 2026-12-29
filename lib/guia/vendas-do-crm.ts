/**
 * AS VENDAS DO CRM em números para a conta da meta: quantas, de quanto, a mensalidade de quem está ativo e
 * quantos meses o cliente fica. Função PURA; quem lê o banco é `medido-no-crm.ts`.
 */
export interface OportunidadeGanha {
  value_cents: number | string | null;
  closed_at: string | null;
  is_recurring: boolean | null;
  recurrence_active: boolean | null;
  /** Prazo do contrato; `null` = sem prazo. */
  recurrence_months?: number | null;
  parcelas: Array<{
    amount_cents: number | string | null;
    status: string;
    due_on: string | null;
    paid_on: string | null;
  }> | null;
}

export interface VendasDoCrm {
  /** Nos últimos 30 dias. */
  vendas: number;
  /** Média dos últimos 90 dias; na recorrente, vale a mensalidade. */
  ticketCents: number | null;
  /** A soma das mensalidades de quem está ativo. */
  mensalidadesCents: number | null;
  ficaMeses: number | null;
}

/** Com menos contratos do que isto, a permanência média ainda é sorte. */
export const MINIMO_DE_CONTRATOS = 3;
const DIA = 86_400_000;

const media = (xs: number[]): number | null =>
  xs.length === 0 ? null : Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);

/** Quanto entra a cada venda: a parcela mais nova da assinatura, ou o valor da venda única. */
function valorDe(o: OportunidadeGanha): number {
  if (!o.is_recurring) return Number(o.value_cents ?? 0);
  const ultima = (o.parcelas ?? [])
    .filter((p) => p.status !== "cancelada")
    .sort((a, b) => (b.due_on ?? "").localeCompare(a.due_on ?? ""))[0];
  return Number(ultima?.amount_cents ?? 0) || Number(o.value_cents ?? 0);
}

export function resumirVendas(lista: readonly OportunidadeGanha[], agora: Date): VendasDoCrm {
  const fechadaHa = (o: OportunidadeGanha, dias: number) =>
    !!o.closed_at && new Date(o.closed_at).getTime() >= agora.getTime() - dias * DIA;
  const valores = lista
    .filter((o) => fechadaHa(o, 90))
    .map(valorDe)
    .filter((v) => v > 0);
  const ativas = lista.filter((o) => o.is_recurring && o.recurrence_active);
  // O prazo do contrato diz quanto o cliente fica; sem prazo, só quem já saiu conta a história inteira.
  const meses = lista
    .filter((o) => o.is_recurring)
    .map(
      (o) =>
        Number(o.recurrence_months ?? 0) ||
        (o.recurrence_active
          ? 0
          : (o.parcelas ?? []).filter((p) => p.status === "recebida").length),
    )
    .filter((n) => n > 0);
  return {
    vendas: lista.filter((o) => fechadaHa(o, 30)).length,
    ticketCents: media(valores),
    mensalidadesCents: ativas.length === 0 ? null : ativas.reduce((a, o) => a + valorDe(o), 0),
    ficaMeses: meses.length >= MINIMO_DE_CONTRATOS ? media(meses) : null,
  };
}
