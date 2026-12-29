"use client";

import { CampoDeCentavos } from "@/components/ui/CampoDeMoeda";
import type { Rascunho } from "@/lib/guia/calculadora-do-caminho";
import { reaisBR, type Caminho } from "@/lib/guia/caminho";
import { voltaEmTexto, type LucroPorCliente } from "@/lib/guia/lucro";
import { mediaDosProdutos, type RespostasDaFase0 } from "@/lib/guia/onboarding";
import { cn } from "@/lib/utils";

import { CAMPO, CampoDeNumero, Rotulado, numeroBR } from "./_caminho-campos";

type Mudar = (x: Rascunho) => void;

const VEREDITO: Record<LucroPorCliente["situacao"], readonly [string, string]> = {
  saudavel: ["Saudável", "bg-success-bg text-success-fg"],
  apertado: ["Apertado", "bg-warning-bg text-warning-fg"],
  prejuizo: ["Dá prejuízo", "bg-error-bg text-error-fg"],
  "sem-custo": ["Falta o custo", "bg-secondary text-foreground"],
};

function explicacao(l: LucroPorCliente): string {
  const maximo = `Dá para pagar até ${reaisBR(l.maximo)}, um terço do lucro.`;
  if (l.situacao === "sem-custo")
    return `Cada cliente deixa ${reaisBR(l.porCliente)}. ${maximo} Escreva a verba ou o custo comercial para comparar.`;
  const conta = `Cada cliente deixa ${reaisBR(l.porCliente)} e custa ${reaisBR(l.custo!)} para trazer.`;
  if (l.situacao === "prejuizo")
    return `${conta} Antes de aumentar a verba, suba o preço, a margem ou o tempo que o cliente fica.`;
  if (l.situacao === "apertado") return `${conta} ${maximo} Acima disso, sobra pouco para crescer.`;
  return `${conta} ${maximo} Há espaço para investir mais.`;
}

/** O LUCRO DE CADA CLIENTE: o que ele deixa, o que custa trazer e em quanto tempo o dinheiro volta. */
export function OLucro({
  c,
  simuladas,
  mudar,
}: {
  c: Caminho;
  simuladas: RespostasDaFase0;
  mudar: Mudar;
}) {
  const { margem } = c.numeros;
  const media = mediaDosProdutos(simuladas);
  const l = c.lucro;
  const [nome, cor] = VEREDITO[l?.situacao ?? "sem-custo"];
  const numeros = l
    ? [
        [
          "Deixa de lucro",
          reaisBR(l.porCliente),
          c.mensal ? `Em ${l.meses} ${l.meses === 1 ? "mês" : "meses"}` : "Na venda",
        ],
        ["Custa para trazer", l.custo === null ? "—" : reaisBR(l.custo), "Tudo ÷ clientes novos"],
        ["Vale pagar até", reaisBR(l.maximo), "Um terço do lucro"],
        ["O dinheiro volta", voltaEmTexto(l, c.mensal), "Depois que ele entra"],
      ]
    : [];
  return (
    <>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 @3xl:grid-cols-4 @3xl:gap-x-4">
        <Rotulado
          id="lucro-margem"
          nome="Margem"
          nota={
            margem.origem === "hipotese"
              ? "Hipótese: mude aqui"
              : margem.origem === "respondido"
                ? "Estimativa sua"
                : media.comMargem > 1
                  ? `Média de ${media.comMargem} produtos`
                  : "Dos produtos"
          }
        >
          <CampoDeNumero
            id="lucro-margem"
            valor={margem.valor}
            casas={1}
            teto={100}
            sufixo="%"
            aoMudar={(K25) => mudar({ K25 })}
          />
        </Rotulado>
        <Rotulado id="lucro-comercial" nome="Custo comercial" nota="Equipe e ferramentas">
          <CampoDeCentavos
            id="lucro-comercial"
            centavos={c.comercialCents || null}
            aoMudar={(K26) => mudar({ K26: K26 || null })}
            placeholder="R$ 0,00"
            className={CAMPO}
          />
        </Rotulado>
        <Rotulado id="lucro-entrada" nome="Taxa de entrada" nota="Paga uma vez">
          <CampoDeCentavos
            id="lucro-entrada"
            centavos={c.entradaCents || null}
            aoMudar={(K27) => mudar({ K27: K27 || null })}
            placeholder="R$ 0,00"
            className={CAMPO}
          />
        </Rotulado>
        <Rotulado id="lucro-verba" nome="Verba por mês" nota="A mesma do passo 3">
          <CampoDeCentavos
            id="lucro-verba"
            centavos={c.numeros.verba.valor}
            aoMudar={(K9) => mudar({ K9: K9 ?? 0 })}
            placeholder="R$ 0,00"
            className={CAMPO}
          />
        </Rotulado>
      </div>
      {l ? (
        <div
          className="grid grid-cols-1 gap-4 rounded-2xl bg-secondary p-4 sm:p-5"
          aria-live="polite"
        >
          <div className="grid justify-items-start gap-2">
            <span className={cn("rounded-full px-3 py-1 text-sm font-semibold", cor)}>{nome}</span>
            <p className="max-w-prose text-base leading-relaxed">{explicacao(l)}</p>
          </div>
          <dl className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
            {numeros.map(([rotulo, valor, nota]) => (
              <div key={rotulo} className="grid min-w-0 gap-0.5 rounded-xl bg-card p-3.5">
                <dt className="text-sm text-muted-foreground">{rotulo}</dt>
                <dd className="text-lg font-bold tabular-nums @3xl:text-xl">{valor}</dd>
                <dd className="text-sm text-muted-foreground">{nota}</dd>
              </div>
            ))}
          </dl>
          {l.supoe ? (
            <p className="text-sm text-muted-foreground">
              Ninguém disse quantos meses o cliente fica: a conta supõe 12.
            </p>
          ) : null}
          {media.deFora > 0 ? (
            <p className="text-sm text-muted-foreground">
              A média usa só os produtos {c.mensal ? "mensais" : "de venda única"}.{" "}
              {media.deFora === 1 ? "1 produto ficou" : `${media.deFora} produtos ficaram`} de fora.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-base text-muted-foreground">
          Escreva o ticket médio no passo 1 para ver o lucro.
        </p>
      )}
    </>
  );
}

/** QUAL ALAVANCA RENDE MAIS: uma barra por melhoria, da que mais dá lucro para a que menos dá. */
export function AsAlavancas({ c }: { c: Caminho }) {
  const lista = c.alavancas;
  if (lista.length === 0)
    return (
      <p className="rounded-2xl bg-secondary px-4 py-3 text-base text-muted-foreground">
        {c.foco === "validar"
          ? "Primeiro vêm as primeiras vendas. Depois delas, o app compara as melhorias."
          : "Falta a meta, o ticket ou a margem para comparar as melhorias."}
      </p>
    );
  const topo = Math.max(...lista.map((a) => a.ganho), 1);
  const melhor = lista[0]!;
  return (
    <>
      <p className="max-w-prose text-base leading-relaxed text-muted-foreground">
        {melhor.ganho > 0 ? (
          <>
            <b className="text-foreground">{melhor.nome}</b> é o que mais rende: cerca de{" "}
            <b className="text-foreground">{reaisBR(melhor.ganho)} a mais de lucro por mês</b>,
            quando o ritmo novo se firmar.
          </>
        ) : (
          "Nenhuma melhoria rende sozinha agora: falta espaço para receber mais clientes."
        )}
      </p>
      <ol className="divide-y rounded-2xl border px-4 sm:px-5">
        {lista.map((a, i) => (
          <li key={a.id} className="grid gap-2 py-4">
            <div className="flex items-start justify-between gap-3">
              <span className="grid min-w-0 gap-0.5">
                <span className="text-base leading-tight font-semibold">{a.nome}</span>
                <span className="text-sm text-muted-foreground">
                  De {a.de} para {a.para}
                  {a.nota ? `. ${a.nota}.` : ""}
                </span>
              </span>
              <span
                className={cn(
                  "shrink-0 text-lg leading-tight font-bold tabular-nums",
                  a.ganho <= 0 && "text-muted-foreground",
                )}
              >
                {a.ganho > 0 ? `+ ${reaisBR(a.ganho)}` : "Não rende"}
              </span>
            </div>
            <span aria-hidden className="h-2.5 overflow-hidden rounded-full bg-secondary">
              <span
                className={cn(
                  "block h-full rounded-full",
                  i === 0 ? "bg-primary" : "bg-primary/45",
                )}
                style={{ width: `${(100 * Math.max(0, a.ganho)) / topo}%` }}
              />
            </span>
          </li>
        ))}
      </ol>
      <p className="text-sm text-muted-foreground">
        Lucro a mais por mês, com {numeroBR(c.numeros.margem.valor ?? 0, 1)}% de margem
        {c.numeros.margem.origem === "hipotese" ? " (hipótese)" : ""}. Cada linha muda uma coisa só.
      </p>
    </>
  );
}
