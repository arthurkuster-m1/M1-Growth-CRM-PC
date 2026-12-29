"use client";

import { useState } from "react";

import { CampoDeCentavos } from "@/components/ui/CampoDeMoeda";
import {
  cenariosDoCaminho,
  paraOPlano,
  resultadoDoCenario,
  type Cenario,
} from "@/lib/guia/calculadora-do-caminho";
import { ehReal, reaisBR, type Caminho } from "@/lib/guia/caminho";
import { ArrowRight, Flask } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const numeroBR = (n: number, casas = 0) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: casas });
/** "4,4 vendas": abaixo de dez, a casa decimal explica o faturamento. */
const vendasBR = (n: number) =>
  `${numeroBR(n, n < 10 ? 1 : 0)} ${n > 0 && n <= 1 ? "venda" : "vendas"}`;
const plural = (n: number, um: string, varios: string) => `${numeroBR(n)} ${n === 1 ? um : varios}`;

/**
 * A CALCULADORA do Caminho: "e se a gente investir mais?", "e se converter melhor?". Serve também para a
 * empresa que ainda não vende: o que ela não tem entra como hipótese, com etiqueta, e "Usar no plano" leva
 * os números supostos para a conta. Mexer aqui não grava nada.
 */
export function CalculadoraDoCaminho({
  caminho: c,
  aoUsarNoPlano,
}: {
  caminho: Caminho;
  aoUsarNoPlano: (valores: Record<string, number>) => void;
}) {
  const n = c.numeros;
  const { lista, inicial } = cenariosDoCaminho(c);
  const [v, setV] = useState<Cenario>(inicial);
  const mudar = (campo: keyof Cenario) => (valor: number) =>
    setV((x) => ({ ...x, [campo]: valor }));
  const igual = (a: Cenario) =>
    (Object.keys(a) as Array<keyof Cenario>).every((k) => a[k] === v[k]);

  const agora = resultadoDoCenario(v);
  const hoje = lista.find((x) => x.id === "hoje")?.valores;
  const diferenca = hoje ? agora.receitaCents - resultadoDoCenario(hoje).receitaCents : null;
  const { valores, textos } = paraOPlano(c, v);

  return (
    <section
      aria-label="Calculadora"
      className="grid overflow-hidden rounded-3xl border bg-card shadow-sm lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
    >
      <div className="grid content-start gap-6 p-5 sm:p-8">
        <div className="grid gap-3">
          <div className="grid gap-1">
            <h2 className="text-xl font-bold tracking-tight sm:text-2xl">
              E se a gente mexer em um número?
            </h2>
            <p className="text-base text-muted-foreground">
              Arraste ou escreva. Ainda não tem o número? Use um suposto: nada muda no plano até
              você mandar.
            </p>
          </div>
          {lista.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Começar de">
              {lista.map(({ id, nome, valores: destes }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={igual(destes)}
                  onClick={() => setV(destes)}
                  className={cn(
                    "min-h-11 rounded-full border px-4 text-base font-medium",
                    igual(destes) ? "border-primary bg-accent-soft text-primary" : "bg-card",
                  )}
                >
                  {nome}
                </button>
              ))}
            </div>
          ) : null}
        </div>
        <Controle
          id="calc-ticket"
          nome="Ticket médio"
          dinheiro
          suposto={!ehReal(n.ticket)}
          valor={v.ticket}
          nota="quanto cada cliente gasta"
          max={Math.max(100_000, 3 * inicial.ticket)}
          passo={1_000}
          aoMudar={mudar("ticket")}
        />
        <Controle
          id="calc-contatos"
          nome="Contatos por mês, sem contar anúncio novo"
          valor={v.contatos}
          nota="indicação, conhecidos, conteúdo e quem já chega"
          max={Math.max(100, 2 * (c.contatosNecessarios ?? 0), 2 * inicial.contatos)}
          passo={1}
          aoMudar={mudar("contatos")}
        />
        <Controle
          id="calc-verba"
          nome="Verba nova em anúncio, por mês"
          dinheiro
          valor={v.verba}
          nota={`compra ${plural(agora.contatosDeAnuncio, "contato", "contatos")}`}
          max={Math.max(500_000, 3 * (n.verba.valor ?? 0), 2 * inicial.verba)}
          passo={5_000}
          aoMudar={mudar("verba")}
        />
        <Controle
          id="calc-custo"
          nome="Custo de cada contato de anúncio"
          dinheiro
          suposto={!ehReal(n.custoPorContato)}
          valor={v.custo}
          nota="gasto dividido pelos contatos que chegaram"
          max={Math.max(10_000, 3 * inicial.custo)}
          passo={100}
          minimo={100}
          aoMudar={mudar("custo")}
        />
        <Controle
          id="calc-conversao"
          nome="De cada 100 contatos, viram venda"
          suposto={!n.conversao.valor}
          valor={v.conversao}
          nota="atendimento rápido, roteiro e retorno"
          max={Math.max(50, Math.ceil(inicial.conversao))}
          teto={100}
          casas={1}
          passo={0.5}
          aoMudar={mudar("conversao")}
        />
      </div>

      <div
        className="flex flex-col justify-center gap-5 p-6 text-white sm:p-8"
        style={{ backgroundImage: "linear-gradient(160deg, #17305f 0%, #0f1f41 100%)" }}
      >
        <div className="grid gap-1" aria-live="polite">
          <span className="text-base text-white/80">Faturamento por mês</span>
          <span className="text-4xl leading-none font-bold tracking-tight break-words tabular-nums sm:text-5xl">
            {reaisBR(agora.receitaCents)}
          </span>
          <span className="pt-1 text-lg text-white/90">
            {vendasBR(agora.vendas)}, de {plural(agora.contatos, "contato", "contatos")}
          </span>
          {agora.custoPorVenda !== null ? (
            <span className="text-base text-white/80">
              cada venda de anúncio custa {reaisBR(agora.custoPorVenda)}
              {agora.custoPorVenda > v.ticket ? ", mais do que o cliente gasta" : ""}
            </span>
          ) : null}
        </div>

        <div className="grid gap-2.5 border-t border-white/20 pt-4">
          <label htmlFor="calc-meta" className="flex flex-wrap items-center gap-x-2 text-base">
            Meta de faturamento por mês
            {ehReal(n.metaMes) || v.meta === null ? null : <Suposto escuro />}
          </label>
          <CampoDeCentavos
            id="calc-meta"
            centavos={v.meta}
            aoMudar={(meta) => setV((x) => ({ ...x, meta }))}
            placeholder="R$ 0,00"
            className="min-h-12 w-full rounded-xl border border-white/30 bg-white/10 px-4 text-lg font-semibold text-white outline-none placeholder:text-white/60 focus-visible:ring-2 focus-visible:ring-white"
          />
          {agora.pctDaMeta !== null ? (
            <>
              <span className="h-3 overflow-hidden rounded-full bg-white/20">
                <span
                  className="block h-full rounded-full transition-[width] duration-200"
                  style={{
                    width: `${Math.min(100, agora.pctDaMeta)}%`,
                    backgroundColor: agora.paraAMeta ? "#ffb35c" : "#6fdc9d",
                  }}
                />
              </span>
              <span className="text-base text-white/90">
                {agora.paraAMeta
                  ? `${Math.min(99, agora.pctDaMeta)}% da meta. Faltam ${plural(agora.paraAMeta.contatos, "contato", "contatos")}.`
                  : agora.pctDaMeta >= 100
                    ? "Bate a meta."
                    : "Com o ticket ou a conversão em zero, a meta não fecha."}
              </span>
              {agora.paraAMeta ? (
                <button
                  type="button"
                  onClick={() => setV((x) => ({ ...x, verba: agora.paraAMeta!.verba }))}
                  className="min-h-11 rounded-xl border border-white/40 px-4 py-2 text-left text-base font-medium"
                >
                  Fechar com anúncio: {reaisBR(agora.paraAMeta.verba)} por mês
                </button>
              ) : null}
            </>
          ) : (
            <span className="text-base text-white/80">
              Escreva uma meta para ver quanto falta, mesmo que seja um chute.
            </span>
          )}
        </div>

        <p className="border-t border-white/20 pt-4 text-base leading-snug text-white/90">
          {diferenca === null
            ? "É uma simulação, e não uma promessa. Quando a empresa medir os números dela, vira conta certa."
            : diferenca === 0
              ? "É o resultado de hoje."
              : `${reaisBR(Math.abs(diferenca))} ${diferenca > 0 ? "a mais" : "a menos"} por mês do que hoje. É uma estimativa, não uma promessa.`}
        </p>
        {textos.length > 0 ? (
          <div className="grid gap-2">
            <button
              type="button"
              onClick={() => aoUsarNoPlano(valores)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-white px-5 text-base font-semibold text-[#17305f]"
            >
              Usar no plano
              <ArrowRight size={18} aria-hidden />
            </button>
            <span className="text-sm leading-snug text-white/80">
              Vai para o plano: {textos.join(", ")}. O que a empresa já informou não muda.
            </span>
          </div>
        ) : null}
      </div>
    </section>
  );
}

function Suposto({ escuro = false }: { escuro?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-medium",
        escuro ? "bg-white/15 text-white" : "bg-warning-bg text-warning-fg",
      )}
    >
      <Flask size={14} aria-hidden />
      Hipótese
    </span>
  );
}

const CAMPO =
  "min-h-11 w-32 shrink-0 rounded-xl border bg-background px-3 text-right text-lg font-bold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring sm:w-36";

/** Um número: dá para arrastar ou escrever. O que se escreve pode passar do fim da barra. */
function Controle({
  id,
  nome,
  valor,
  nota,
  max,
  passo,
  minimo = 0,
  teto = 10_000_000_000,
  casas = 0,
  dinheiro = false,
  suposto = false,
  aoMudar,
}: {
  id: string;
  nome: string;
  valor: number;
  nota: string;
  /** Até onde a barra vai. */
  max: number;
  passo: number;
  minimo?: number;
  /** O maior número que faz sentido escrever. */
  teto?: number;
  casas?: number;
  dinheiro?: boolean;
  suposto?: boolean;
  aoMudar: (v: number) => void;
}) {
  const texto = dinheiro ? reaisBR(valor) : numeroBR(valor, casas);
  return (
    <div className="grid gap-1">
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={id}
          className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base leading-tight font-medium"
        >
          {nome}
          {suposto ? <Suposto /> : null}
        </label>
        {dinheiro ? (
          <CampoDeCentavos
            id={id}
            centavos={valor}
            aoMudar={(cents) => aoMudar(Math.min(teto, cents ?? 0))}
            className={CAMPO}
          />
        ) : (
          <CampoDeNumero
            id={id}
            valor={valor}
            casas={casas}
            aoMudar={(x) => aoMudar(Math.min(teto, x))}
          />
        )}
      </div>
      <input
        type="range"
        aria-label={`${nome}: arrastar`}
        min={minimo}
        max={Math.max(max, valor)}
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

/** Número simples: enquanto se escreve, vale o texto da pessoa ("12,"). */
function CampoDeNumero({
  id,
  valor,
  casas,
  aoMudar,
}: {
  id: string;
  valor: number;
  casas: number;
  aoMudar: (v: number) => void;
}) {
  const [escrito, setEscrito] = useState<string | null>(null);
  return (
    <input
      id={id}
      inputMode={casas > 0 ? "decimal" : "numeric"}
      autoComplete="off"
      value={escrito ?? numeroBR(valor, casas)}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => setEscrito(null)}
      onChange={(e) => {
        const limpo = e.target.value.replace(casas > 0 ? /[^\d,.]/g : /\D/g, "").slice(0, 9);
        setEscrito(limpo);
        const lido = Number(limpo.replace(",", "."));
        aoMudar(limpo === "" || !Number.isFinite(lido) ? 0 : lido);
      }}
      className={CAMPO}
    />
  );
}
