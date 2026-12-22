"use client";

import { useRef, type ReactNode } from "react";
import { Info } from "@/lib/ui/icons";
import { usePopover } from "@/components/financas/kit/popover";
import { brl } from "@/components/financas/kit";
import { Field, Select } from "@/components/financas/kit";
import {
  dataBR,
  datasDaFatura,
  faturaPadrao,
  mesAnterior,
  mesCurto,
  mesSeguinte,
} from "@/lib/financas/formato";
import type { Conta } from "@/lib/financas/dados";

/** <option>s de conta em grupos: Contas, Cartões e, por último, Investimentos (raramente movimentados). Cada grupo mantém a ordem do app. */
export function OpcoesContas({ contas }: { contas: Conta[] }) {
  const grupos = [
    {
      rotulo: "Contas",
      lista: contas.filter((c) => c.tipo !== "cartao" && c.tipo !== "investida"),
    },
    { rotulo: "Cartões", lista: contas.filter((c) => c.tipo === "cartao") },
    { rotulo: "Investimentos", lista: contas.filter((c) => c.tipo === "investida") },
  ].filter((g) => g.lista.length > 0);
  const op = (c: Conta) => (
    <option key={c.id} value={c.id}>
      {c.nome}
    </option>
  );
  if (grupos.length <= 1) return <>{(grupos[0]?.lista ?? []).map(op)}</>;
  return (
    <>
      {grupos.map((g) => (
        <optgroup key={g.rotulo} label={g.rotulo}>
          {g.lista.map(op)}
        </optgroup>
      ))}
    </>
  );
}

/** Texto "Paga em 05/11/2026 · fecha em 28/10/2026 (compras de 29/09 a 28/10)" — o PAGAMENTO vem primeiro, é o que importa para o caixa. */
export function descreverFatura(
  mes: string,
  fechamento: number | null,
  vencimento: number | null,
  curta = false,
): string {
  const d = datasDaFatura(mes, fechamento, vencimento);
  const partes = [
    d.paga ? `Paga em ${dataBR(d.paga)}` : "Vencimento não cadastrado",
    d.fecha
      ? `fecha em ${dataBR(d.fecha)}${d.inicio && !curta ? ` (compras de ${dataBR(d.inicio, true)} a ${dataBR(d.fecha, true)})` : ""}`
      : null,
  ];
  return partes.filter(Boolean).join(" · ");
}

/** Em qual fatura a compra cai: já vem sugerida pelo fechamento e vencimento, mostra QUANDO PAGA, e dá para mudar. */
export function SeletorFatura({
  cartao,
  data,
  valor,
  onChange,
  compacto,
}: {
  cartao: Conta;
  data: string;
  valor: string | null;
  onChange: (mes: string) => void;
  /** dica numa linha só (sem o intervalo das compras) */ compacto?: boolean;
}) {
  const padrao = faturaPadrao(data, cartao.dia_fechamento, cartao.dia_vencimento);
  const atual = valor ?? padrao;
  const opcoes = [
    ...new Set([
      mesAnterior(padrao),
      padrao,
      mesSeguinte(padrao),
      mesSeguinte(mesSeguinte(padrao)),
      atual,
    ]),
  ].sort();
  const rotulo = (m: string) => {
    const d = datasDaFatura(m, cartao.dia_fechamento, cartao.dia_vencimento);
    return `${mesCurto(m)}${d.paga ? ` · paga ${dataBR(d.paga, true)}` : ""} ${m === padrao ? "(sugerida)" : ""}`;
  };
  return (
    <Field
      label="Fatura (mês do pagamento)"
      hint={
        cartao.dia_fechamento || cartao.dia_vencimento
          ? descreverFatura(atual, cartao.dia_fechamento, cartao.dia_vencimento, !!compacto)
          : "Cadastre fechamento e vencimento em Configurações › Cartões"
      }
    >
      <Select value={atual} onChange={(e) => onChange(e.target.value)}>
        {opcoes.map((m) => (
          <option key={m} value={m}>
            {rotulo(m)}
          </option>
        ))}
      </Select>
    </Field>
  );
}

/** Valor em reais para tabelas apertadas: no celular o "R$" some (classe .mes-tab__rs) e os números cabem. */
export const rs = (cents: number) => (
  <>
    <span className="mes-tab__rs">R$&nbsp;</span>
    {brl(cents).replace(/^-?R\$[\s\u00a0]*/, cents < 0 ? "-" : "")}
  </>
);

/** Pílula pequena com a porcentagem: verde e "+X%" se for positiva, vermelha e "−X%" se for negativa. */
export function PilulaPct({
  valor,
  dica,
  testid,
}: {
  valor: number | null;
  dica: string;
  testid: string;
}) {
  if (valor === null || !Number.isFinite(valor)) return null;
  const n = Math.round(Math.abs(valor) * 10) / 10,
    neg = valor < 0 && n > 0;
  const texto = `${neg ? "−" : n > 0 ? "+" : ""}${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
  return (
    <span
      className={`mes-pct ${neg ? "is-neg" : "is-pos"}`}
      title={dica}
      aria-label={`${texto}: ${dica}`}
      data-testid={testid}
    >
      {texto}
    </span>
  );
}

/** Bolinha amarela "i": ao tocar (ou passar o mouse, no computador) mostra os detalhes numa janelinha, em vez de deixar o texto sempre na tela. */
export function InfoPop({
  titulo,
  children,
  resumo,
}: {
  titulo: string;
  children: ReactNode;
  /** texto simples para o balão do mouse */ resumo?: string;
}) {
  const gatilho = useRef<HTMLButtonElement>(null);
  const { ref, aberto, setAberto } = usePopover(gatilho, { largura: 260 });
  return (
    <>
      <button
        ref={gatilho}
        type="button"
        className="info-pop"
        aria-label={`Detalhes de ${titulo}`}
        title={resumo}
        aria-haspopup="dialog"
        aria-expanded={aberto}
        onClick={() => setAberto(!aberto)}
        data-testid="info-pop"
      >
        <Info size={18} weight="fill" aria-hidden />
      </button>
      <div
        ref={ref}
        popover="auto"
        role="dialog"
        aria-label={`Detalhes de ${titulo}`}
        className="fi-pop info-pop__caixa"
      >
        <b>{titulo}</b>
        {children}
      </div>
    </>
  );
}
