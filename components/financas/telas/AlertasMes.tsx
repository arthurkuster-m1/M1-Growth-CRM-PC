"use client";

import { useState } from "react";

import { ListaDeAlertas, useListaDeAlertas } from "@/components/alertas/ListaDeAlertas";
import { brl } from "@/components/financas/kit";
import { caminhoDasFinancas } from "@/components/financas/rota";
import type { Alerta as AlertaUnico } from "@/lib/alertas/alertas";
import { dataBR } from "@/lib/financas/formato";
import type { Alerta } from "@/lib/financas/mes";
import { Bell, CaretDown, CaretUp, CreditCard, Gauge, WarningCircle } from "@/lib/ui/icons";

const TOM = { error: "alta", warning: "media", info: "info" } as const;

/** O alerta das contas no formato único: "Fatura Nubank | Venceu 10/11", "Teto do mês | Passou R$ 200". */
export function alertaDasFinancas(a: Alerta): AlertaUnico {
  const valor = a.valor ?? 0;
  // "passou" com R$ 0,00 de estouro = bateu exatamente no teto: é "no limite", não estouro
  const estourou = a.grupo === "passou" && valor > 0;
  const deOrcamento = a.grupo === "passou" || a.grupo === "proximo";
  const base = {
    id: a.id,
    chave: `financas:${a.id}:${valor}:${a.vence ?? ""}`,
    assunto: deOrcamento ? `orcamento:${a.nome ?? a.id}` : a.id,
    tom: deOrcamento ? (estourou ? "alta" : "media") : TOM[a.tom],
    textos: [a.texto],
  } satisfies Partial<AlertaUnico>;
  const ir = (rotulo: string, para = a.para) =>
    para ? [{ rotulo, href: caminhoDasFinancas(para) }] : [];

  if (a.grupo === "falta_pagar")
    return {
      ...base,
      titulo: `Fatura ${a.nome}`,
      rotulo: a.vence ? `${a.vencida ? "Venceu" : "Vence"} ${dataBR(a.vence, true)}` : "A pagar",
      dados: [
        { rotulo: "Falta pagar", valor: brl(valor) },
        { rotulo: "Vencimento", valor: a.vence ? dataBR(a.vence, true) : "sem vencimento" },
      ],
      botoes: ir("Abrir a fatura"),
    };
  if (deOrcamento)
    return {
      ...base,
      titulo: a.nome ?? "Orçamento",
      rotulo: estourou ? `Passou ${brl(valor)}` : valor > 0 ? `Resta ${brl(valor)}` : "No limite",
      rotuloDoGrupo: "Verificar orçamento",
      dados: a.teto ? [{ rotulo: "Limite", valor: brl(a.teto) }] : [],
      uso: a.uso,
      botoes: ir("Ver lançamentos", a.para ?? "/financas/lancamentos"),
    };
  if (a.grupo === "atrasados")
    return {
      ...base,
      titulo: "Lançamentos atrasados",
      rotulo: valor === 1 ? "1 para conferir" : `${valor} para conferir`,
      botoes: ir("Ver lançamentos"),
    };
  return {
    ...base,
    titulo: a.nome ?? "Finanças",
    rotulo: a.id.startsWith("sem-conta-") ? "Sem conta de pagamento" : "Conferir",
    botoes: ir("Abrir"),
  };
}

const GRAVIDADE = { alta: 0, media: 1, info: 2, neutra: 3 } as const;

/**
 * Os alertas das contas: o resumo no topo (fechado por padrão) e, ao abrir, a mesma linha de alerta
 * do resto do app, os mais graves primeiro.
 */
export function AlertasMes({ alertas }: { alertas: Alerta[] }) {
  const [aberto, setAberto] = useState(false);
  const lista = useListaDeAlertas(
    alertas.map(alertaDasFinancas).sort((a, b) => GRAVIDADE[a.tom] - GRAVIDADE[b.tom]),
  );
  if (alertas.length === 0) return null;
  const nomes = (grupo: (a: Alerta) => boolean) =>
    new Set(alertas.filter(grupo).map((a) => a.nome ?? a.id)).size;
  const faturas = nomes((a) => a.grupo === "falta_pagar");
  const passou = nomes((a) => a.grupo === "passou" && (a.valor ?? 0) > 0);
  const perto = nomes(
    (a) => a.grupo === "proximo" || (a.grupo === "passou" && (a.valor ?? 0) <= 0),
  );

  return (
    <section
      className={`fi-card alr ${aberto ? "" : "alr--fechado"}`}
      aria-label="Alertas"
      data-testid="alertas"
    >
      <button
        type="button"
        className="alr-topo alr-toggle"
        aria-expanded={aberto}
        onClick={() => setAberto((v) => !v)}
        data-testid="alertas-toggle"
      >
        <span className="alr-toggle__nome">
          <Bell size={16} weight="duotone" aria-hidden />
          Alertas
        </span>
        <div className="alr-resumo" data-testid="alertas-resumo">
          {faturas > 0 && (
            <span className="alr-chip is-erro">
              <CreditCard size={14} weight="bold" aria-hidden />
              {faturas} {faturas === 1 ? "fatura a pagar" : "faturas a pagar"}
            </span>
          )}
          {passou > 0 && (
            <span className="alr-chip is-erro">
              <WarningCircle size={14} weight="bold" aria-hidden />
              {passou} {passou === 1 ? "passou" : "passaram"} do orçamento
            </span>
          )}
          {perto > 0 && (
            <span className="alr-chip is-aviso">
              <Gauge size={14} weight="bold" aria-hidden />
              {perto} perto do limite
            </span>
          )}
        </div>
        <span className="alr-toggle__seta" aria-hidden>
          {aberto ? <CaretUp size={14} weight="bold" /> : <CaretDown size={14} weight="bold" />}
        </span>
      </button>
      {aberto && (
        <ListaDeAlertas
          lista={lista}
          vazio={<p className="text-sm text-muted-foreground">Você ocultou todos os alertas.</p>}
        />
      )}
    </section>
  );
}
