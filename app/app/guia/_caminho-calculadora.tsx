"use client";

import { useState } from "react";

import { projetar, reaisBR, type Caminho } from "@/lib/guia/caminho";
import { cn } from "@/lib/utils";

const numeroBR = (n: number, casas = 0) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

interface Valores {
  /** Contatos que não vêm da verba nova. */
  contatos: number;
  verba: number;
  conversao: number;
  ticket: number;
}

/**
 * A CALCULADORA do caminho: "e se a gente investir mais?", "e se converter melhor?". Nada aqui grava,
 * a não ser "Usar esta verba no plano". Começa no plano, para a pessoa mexer a partir dele.
 */
export function CalculadoraDoCaminho({
  caminho: c,
  aoUsarVerba,
}: {
  caminho: Caminho;
  aoUsarVerba: (cents: number) => void;
}) {
  const n = c.numeros;
  const ticket = n.ticket.valor || 30_000;
  const conversaoHoje = n.conversao.valor ?? c.conversaoUsada;
  const contatosHoje =
    n.contatos.valor ??
    (n.vendas.valor !== null ? Math.round((100 * n.vendas.valor) / conversaoHoje) : 0);
  const daAbordagem = c.fontes
    .filter((f) => f.id === "conhecidos" || f.id === "fria")
    .reduce((a, f) => a + (f.contatos ?? 0), 0);
  const deAnuncio = c.fontes.find((f) => f.id === "anuncios")?.contatos ?? 0;
  const verbaDoPlano = n.verba.valor ?? 0;

  const hoje: Valores = { contatos: contatosHoje, verba: 0, conversao: conversaoHoje, ticket };
  const plano: Valores = {
    contatos: contatosHoje + daAbordagem,
    verba: deAnuncio > 0 ? verbaDoPlano : 0,
    conversao: c.conversaoUsada,
    ticket,
  };
  const [v, setV] = useState<Valores>(plano);

  const somar = (x: Valores) => x.contatos + Math.floor(x.verba / c.custoUsadoCents);
  const resultado = (x: Valores) =>
    projetar({ contatos: somar(x), conversao: x.conversao, ticketCents: x.ticket });
  const agora = resultado(v);
  const antes = resultado(hoje);
  const semHoje = !n.ticket.valor || n.vendas.valor === null;
  const diferenca = agora.receitaCents - antes.receitaCents;
  const meta = n.metaMes.valor;
  const pct = meta ? Math.round((100 * agora.receitaCents) / meta) : null;
  const igual = (a: Valores, b: Valores) => JSON.stringify(a) === JSON.stringify(b);
  const mudar = (campo: keyof Valores) => (valor: number) =>
    setV((x) => ({ ...x, [campo]: valor }));

  return (
    <section
      aria-label="Calculadora"
      className="grid overflow-hidden rounded-3xl border bg-card shadow-sm lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
    >
      <div className="grid content-start gap-6 p-5 sm:p-8">
        <div className="grid gap-3">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
            E se a gente mexer em um número?
          </h2>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Começar de">
            {(
              [
                ["Como está hoje", hoje],
                ["Com o plano", plano],
              ] as const
            ).map(([rotulo, valores]) => (
              <button
                key={rotulo}
                type="button"
                aria-pressed={igual(v, valores)}
                onClick={() => setV(valores)}
                className={cn(
                  "min-h-11 rounded-full border px-4 text-base font-medium",
                  igual(v, valores) ? "border-primary bg-accent-soft text-primary" : "bg-card",
                )}
              >
                {rotulo}
              </button>
            ))}
          </div>
        </div>
        <Controle
          id="calc-verba"
          nome="Verba nova em anúncio, por mês"
          valor={v.verba}
          texto={reaisBR(v.verba)}
          nota={`${numeroBR(Math.floor(v.verba / c.custoUsadoCents))} contatos, a ${reaisBR(c.custoUsadoCents)} cada`}
          max={Math.max(500_000, 3 * verbaDoPlano, c.naoFecha?.verbaCents ?? 0)}
          passo={5_000}
          aoMudar={mudar("verba")}
        />
        <Controle
          id="calc-contatos"
          nome="Outros contatos por mês"
          valor={v.contatos}
          texto={numeroBR(v.contatos)}
          nota="indicação, conhecidos, conteúdo e quem já chega"
          max={Math.max(100, 2 * (c.contatosNecessarios ?? 0), 2 * plano.contatos)}
          passo={1}
          aoMudar={mudar("contatos")}
        />
        <Controle
          id="calc-conversao"
          nome="De cada 100 contatos, viram venda"
          valor={v.conversao}
          texto={numeroBR(v.conversao, 1)}
          nota="atendimento rápido, roteiro e retorno"
          max={Math.max(60, Math.ceil(v.conversao))}
          passo={1}
          aoMudar={mudar("conversao")}
        />
        <Controle
          id="calc-ticket"
          nome="Ticket médio"
          valor={v.ticket}
          texto={reaisBR(v.ticket)}
          nota={
            n.ticket.valor
              ? "preço, pacote ou um segundo produto"
              : "valor de exemplo: a empresa ainda não informou o ticket"
          }
          max={3 * ticket}
          passo={Math.max(100, Math.round(ticket / 50 / 100) * 100)}
          aoMudar={mudar("ticket")}
        />
      </div>

      <div
        className="flex flex-col justify-center gap-5 p-6 text-white sm:p-8"
        style={{ backgroundImage: "linear-gradient(160deg, #17305f 0%, #0f1f41 100%)" }}
        aria-live="polite"
      >
        <div className="grid gap-1">
          <span className="text-base text-white/80">Faturamento por mês</span>
          <span className="text-4xl leading-none font-bold tracking-tight tabular-nums sm:text-5xl">
            {reaisBR(agora.receitaCents)}
          </span>
          <span className="pt-1 text-lg text-white/90">
            {numeroBR(agora.vendas)} vendas, de {numeroBR(somar(v))} contatos
          </span>
        </div>
        {pct !== null ? (
          <div className="grid gap-2">
            <span className="h-3 overflow-hidden rounded-full bg-white/20">
              <span
                className="block h-full rounded-full transition-[width] duration-200"
                style={{
                  width: `${Math.min(100, pct)}%`,
                  backgroundColor: pct >= 100 ? "#6fdc9d" : "#ffb35c",
                }}
              />
            </span>
            <span className="text-base text-white/90">
              {pct >= 100 ? "Bate a" : `${pct}% da`} meta de {reaisBR(meta!)}
            </span>
          </div>
        ) : null}
        <p className="border-t border-white/20 pt-4 text-base leading-snug text-white/90">
          {semHoje
            ? "É uma simulação: sem os números de hoje não dá para comparar. Quando a empresa medir, vira conta certa."
            : diferenca === 0
              ? "É o resultado de hoje."
              : `${diferenca > 0 ? "São" : "Seriam"} ${reaisBR(Math.abs(diferenca))} ${diferenca > 0 ? "a mais" : "a menos"} por mês do que hoje. É uma estimativa, não uma promessa.`}
        </p>
        {v.verba !== verbaDoPlano && v.verba > 0 ? (
          <button
            type="button"
            onClick={() => aoUsarVerba(v.verba)}
            className="min-h-12 rounded-xl bg-white px-5 text-base font-semibold text-[#17305f]"
          >
            Usar {reaisBR(v.verba)} no plano
          </button>
        ) : null}
      </div>
    </section>
  );
}

function Controle({
  id,
  nome,
  valor,
  texto,
  nota,
  max,
  passo,
  aoMudar,
}: {
  id: string;
  nome: string;
  valor: number;
  texto: string;
  nota: string;
  max: number;
  passo: number;
  aoMudar: (v: number) => void;
}) {
  return (
    <div className="grid gap-1">
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={id} className="text-base font-medium">
          {nome}
        </label>
        <output htmlFor={id} className="shrink-0 text-xl font-bold tabular-nums">
          {texto}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={max}
        step={passo}
        value={valor}
        aria-valuetext={texto}
        onChange={(e) => aoMudar(Number(e.target.value))}
        className="h-11 w-full cursor-pointer accent-primary"
      />
      <span className="-mt-1 text-sm text-muted-foreground">{nota}</span>
    </div>
  );
}
