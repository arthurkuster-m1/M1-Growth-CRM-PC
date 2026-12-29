"use client";

import { useState, type ReactNode } from "react";

import { CampoDeCentavos } from "@/components/ui/CampoDeMoeda";
import {
  paraSalvar,
  resultadoDaConta,
  simulacaoDo,
  tituloDoPrazo,
  type ResultadoDaConta,
  type Simulacao,
} from "@/lib/guia/calculadora-do-caminho";
import { ehReal, reaisBR, type Caminho, type Medida, type Origem } from "@/lib/guia/caminho";
import { mesesEmTexto, ritmoParaOPrazo } from "@/lib/guia/meta";
import { CaretDown, Flask, PencilSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const numeroBR = (n: number, casas = 0) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: casas });
const pctBR = (n: number) => `${numeroBR(n, 1)}%`;
const plural = (n: number, um: string, varios: string, casas = 0) =>
  `${numeroBR(n, casas)} ${n > 0 && n <= 1 ? um : varios}`;

const CAMPO =
  "min-h-12 w-full min-w-0 rounded-xl border bg-background px-3 text-lg font-bold tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring";

/**
 * A CONTA DA META, a única calculadora do Caminho. Em cima se define a meta e quantos clientes novos cabem
 * por mês (o prazo sai daí); depois, a linha de HOJE, com o que a empresa mede, e a linha da META, com o que
 * ela pede. Mexer é simular: só "Salvar no plano" grava, e grava nas mesmas perguntas de sempre.
 */
export function ContaDaMeta({
  caminho: c,
  aoEditar,
  aoSalvar,
}: {
  caminho: Caminho;
  /** Abre a pergunta de um número medido. */
  aoEditar: (id: string) => void;
  aoSalvar: (valores: Record<string, number | string | null>, depois: () => void) => void;
}) {
  // Só o que a pessoa mudou: se um número de hoje for informado no meio, o resto da simulação fica.
  const [mudou, setMudou] = useState<Partial<Simulacao>>({});
  const s = simulacaoDo(c, mudou);
  const r = resultadoDaConta(c, s);
  const { valores, textos, soSimula } = paraSalvar(c, mudou);
  const mudar = (x: Partial<Simulacao>) => setMudou((antes) => ({ ...antes, ...x }));
  const mexeu = Object.keys(mudou).length > 0;

  return (
    <section aria-label="A conta da meta" className="rounded-3xl border bg-card shadow-sm">
      <div className="grid gap-6 p-5 sm:p-8">
        <div className="grid gap-1">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">A conta da meta</h2>
          <p className="text-base text-muted-foreground">
            Diga quanto quer faturar e quantos clientes novos dá para receber. O prazo sai da conta.
          </p>
        </div>
        <Definicao s={s} r={r} mudar={mudar} antiga={c.numeros.metaMes.origem === "calculado"} />
      </div>

      <Prazo c={c} s={s} r={r} />

      <div className="grid gap-8 p-5 sm:p-8">
        <Linhas c={c} s={s} r={r} mudar={mudar} aoEditar={aoEditar} />
        <Verba c={c} s={s} r={r} mudar={mudar} />
        <NumerosQueFaltam caminho={c} aoEditar={aoEditar} />
      </div>

      {textos.length > 0 || mexeu ? (
        <div className="sticky bottom-20 z-10 grid gap-3 rounded-b-3xl border-t bg-card p-4 shadow-[0_-8px_24px_-12px_rgb(0_0_0/0.25)] sm:flex sm:items-center sm:justify-between sm:px-8 lg:bottom-0">
          <p className="text-sm leading-snug text-muted-foreground">
            {textos.length > 0 ? (
              <>
                <b className="text-foreground">Ainda não salvo:</b> {textos.join(", ")}.
              </>
            ) : (
              "Só simulação: o plano continua igual."
            )}
            {soSimula.length > 0
              ? ` Fica só na simulação: ${soSimula.join(" e ")}. A empresa já mediu; mude na parte "Hoje".`
              : ""}
          </p>
          <span className="flex shrink-0 gap-2">
            {mexeu ? (
              <button
                type="button"
                onClick={() => setMudou({})}
                className="min-h-12 flex-1 rounded-xl border px-4 text-base font-medium hover:bg-secondary"
              >
                Voltar
              </button>
            ) : null}
            {textos.length > 0 ? (
              <button
                type="button"
                onClick={() => aoSalvar(valores, () => setMudou({}))}
                className="min-h-12 flex-1 rounded-xl bg-primary px-5 text-base font-semibold whitespace-nowrap text-primary-foreground"
              >
                Salvar no plano
              </button>
            ) : null}
          </span>
        </div>
      ) : null}
    </section>
  );
}

// ─── a meta ───────────────────────────────────────────────────────────────────────────────────

type Mudar = (x: Partial<Simulacao>) => void;

function Definicao({
  s,
  r,
  mudar,
  antiga,
}: {
  s: Simulacao;
  r: ResultadoDaConta;
  mudar: Mudar;
  /** A meta ainda é a da pergunta de 90 dias. */
  antiga: boolean;
}) {
  const p = r.plano;
  const comPrazo = !!p?.mensal && p.clientes > 0;
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-5 xl:grid-cols-4 xl:gap-x-4">
      <Campo
        id="meta-valor"
        nome="Meta de faturamento"
        largo
        nota={antiga ? "Por mês. Era a de 90 dias, dividida por 3: confira." : "Por mês"}
      >
        <CampoDeCentavos
          id="meta-valor"
          centavos={s.meta}
          aoMudar={(meta) => mudar({ meta })}
          placeholder="R$ 0,00"
          className={CAMPO}
        />
      </Campo>
      <div
        className="col-span-2 grid content-start gap-1.5 sm:col-span-1"
        role="group"
        aria-labelledby="meta-paga"
      >
        <span id="meta-paga" className="text-base font-medium">
          Cada cliente paga
        </span>
        <span className="grid min-h-12 grid-cols-2 gap-1 rounded-xl bg-secondary p-1">
          {(
            [
              [true, "Todo mês"],
              [false, "Uma vez"],
            ] as const
          ).map(([mensal, nome]) => (
            <button
              key={nome}
              type="button"
              aria-pressed={s.mensal === mensal}
              onClick={() => mudar({ mensal })}
              className={cn(
                "min-h-11 rounded-lg px-2 text-base font-medium",
                s.mensal === mensal ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
              )}
            >
              {nome}
            </button>
          ))}
        </span>
        <span className="text-sm text-muted-foreground">
          {s.mensal ? "Os clientes se somam a cada mês" : "Cada mês começa do zero"}
        </span>
      </div>
      <Campo
        id="meta-capacidade"
        nome="Clientes novos"
        nota={
          s.capacidade === null
            ? "Quantos cabem por mês. Em branco: sem limite"
            : "Quantos cabem por mês"
        }
      >
        <CampoDeNumero
          id="meta-capacidade"
          valor={s.capacidade}
          vazio="Sem limite"
          aoMudar={(n) => mudar({ capacidade: n || null })}
        />
      </Campo>
      <Campo
        id="meta-prazo"
        nome="Prazo em meses"
        nota={
          comPrazo
            ? "Mude o prazo e veja o ritmo que ele pede"
            : p && !p.mensal
              ? "Uma venda não soma na outra: vale o mês"
              : "Sai dos outros números"
        }
      >
        {comPrazo ? (
          <CampoDeNumero
            id="meta-prazo"
            valor={p.meses}
            aoMudar={(meses) =>
              meses > 0 && mudar({ capacidade: ritmoParaOPrazo(p.clientes, meses) })
            }
          />
        ) : (
          <output
            id="meta-prazo"
            className="flex min-h-12 items-center rounded-xl bg-secondary px-3 text-lg font-bold"
          >
            {p?.meses === 0 ? "Já bateu" : p?.meses === 1 ? "No mesmo mês" : p ? "Não cabe" : "—"}
          </output>
        )}
      </Campo>
    </div>
  );
}

function Campo({
  id,
  nome,
  nota,
  largo = false,
  children,
}: {
  id: string;
  nome: string;
  nota: string;
  /** No celular, ocupa a linha inteira. */
  largo?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("grid content-start gap-1.5", largo && "col-span-2 sm:col-span-1")}>
      <label htmlFor={id} className="text-base font-medium">
        {nome}
      </label>
      {children}
      <span className="text-sm text-muted-foreground">{nota}</span>
    </div>
  );
}

// ─── a resposta ───────────────────────────────────────────────────────────────────────────────

/** Até quantos meses a escada desenha uma barra por mês. */
const BARRAS = 12;

function Prazo({ c, s, r }: { c: Caminho; s: Simulacao; r: ResultadoDaConta }) {
  const p = r.plano;
  const ticket = s.ticket ?? 0;
  const novos = (n: number) => plural(n, "cliente novo", "clientes novos");
  return (
    <div
      className="grid items-center gap-6 p-6 text-white sm:p-8 lg:grid-cols-2"
      style={{ backgroundImage: "linear-gradient(160deg, #17305f 0%, #0f1f41 100%)" }}
    >
      <div className="grid gap-2" aria-live="polite">
        <span className="text-3xl leading-tight font-bold tracking-tight text-balance sm:text-4xl">
          {tituloDoPrazo(p)}
        </span>
        <p className="text-base leading-relaxed text-white/90 sm:text-lg">
          {!p
            ? "Escreva a meta e o ticket médio, mesmo que seja um chute. O resto da conta aparece na hora."
            : p.meses === 0
              ? `A empresa já fatura ${reaisBR(c.numeros.faturamento.valor ?? 0)} por mês. Que tal uma meta maior?`
              : p.meses === null
                ? `São ${novos(p.clientes)} por mês, e cabem ${numeroBR(p.porMes)}: no máximo ${reaisBR(p.teto!)} por mês. Para chegar lá, abra mais espaço, suba o ticket ou cobre todo mês.`
                : p.mensal
                  ? `Fechando ${novos(p.porMes)} por mês, a ${reaisBR(ticket)} cada. ${
                      p.porMes * p.meses === p.clientes || p.meses === 1
                        ? ""
                        : "No último mês, menos. "
                    }No total, ${plural(p.clientes, "cliente", "clientes")} a mais, sem contar quem sair.`
                  : `Fechando ${novos(p.clientes)} em cada mês, a ${reaisBR(ticket)} cada.`}
        </p>
      </div>
      {r.subida.length > 1 && r.subida.length <= BARRAS ? (
        <Subida valores={r.subida} />
      ) : p && p.meses !== 0 && r.contatos !== null ? (
        <dl className="grid grid-cols-3 gap-3">
          {(
            [
              ["Contatos", r.contatos],
              ["MQL", r.mqls ?? 0],
              ["Clientes", p.porMes],
            ] as const
          ).map(([nome, n]) => (
            <div key={nome} className="grid gap-1 rounded-2xl bg-white/10 p-3 sm:p-4">
              <dt className="text-sm text-white/80">{nome}</dt>
              <dd className="text-2xl font-bold tabular-nums">{numeroBR(n)}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}

/** O faturamento subindo mês a mês até a meta. */
function Subida({ valores }: { valores: number[] }) {
  const topo = valores.at(-1)!;
  return (
    <figure className="m-0 grid gap-2">
      <ol
        className="flex h-40 items-end gap-1.5 sm:gap-2"
        aria-label="Faturamento por mês, até a meta"
      >
        {valores.map((x, i) => {
          const ultimo = i === valores.length - 1;
          return (
            <li key={i} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1">
              {valores.length <= 6 || ultimo ? (
                <span
                  className={cn(
                    "text-center text-sm font-semibold whitespace-nowrap tabular-nums",
                    valores.length > 6 && "self-end",
                  )}
                >
                  {milBR(x)}
                </span>
              ) : null}
              <span
                aria-hidden
                className="block rounded-t-lg"
                style={{
                  height: `${Math.max(3, (72 * x) / topo)}%`,
                  backgroundColor: ultimo ? "#6fdc9d" : "rgb(255 255 255 / 0.35)",
                }}
              />
              <span className="text-center text-sm text-white/80">
                <span className="sr-only">mês </span>
                {i + 1}
              </span>
            </li>
          );
        })}
      </ol>
      <figcaption className="text-sm text-white/80">Faturamento por mês, mês a mês</figcaption>
    </figure>
  );
}

/** "4,5 mil": cabe em cima da barra. */
const milBR = (cents: number) =>
  cents >= 100_000_000
    ? `${numeroBR(cents / 100_000_000, 1)} mi`
    : cents >= 100_000
      ? `${numeroBR(cents / 100_000, 1)} mil`
      : reaisBR(cents);

// ─── hoje e a meta ────────────────────────────────────────────────────────────────────────────

const ORIGEM: Record<Exclude<Origem, "falta">, string> = {
  respondido: "Informado",
  calculado: "Calculado",
  crm: "Medido no CRM",
  hipotese: "Hipótese",
};

interface Coluna {
  nome: string;
  hoje: { medida: Medida; texto: (v: number) => string; nota?: string | null; pergunta?: string };
  meta: ReactNode;
  notaDaMeta: ReactNode;
}

function Linhas({
  c,
  s,
  r,
  mudar,
  aoEditar,
}: {
  c: Caminho;
  s: Simulacao;
  r: ResultadoDaConta;
  mudar: Mudar;
  aoEditar: (id: string) => void;
}) {
  const n = c.numeros;
  const p = r.plano;
  // Dos MQL que chegam hoje, quantos fecham: é a conversão da empresa, repartida.
  const fechamentoHoje: Medida = n.conversao.valor
    ? { valor: Math.min(100, (100 * n.conversao.valor) / c.mqlUsada), origem: n.conversao.origem }
    : n.conversao;
  const suposto = (m: Medida) => (ehReal(m) ? null : <Suposto />);
  const forte = (texto: string) => (
    <span className="text-xl font-bold tracking-tight tabular-nums">{texto}</span>
  );
  const mqlsHoje =
    n.mql.valor !== null && c.contatosHoje !== null
      ? `${numeroBR((c.contatosHoje * n.mql.valor) / 100)} por mês`
      : null;

  const colunas: Coluna[] = [
    {
      nome: "Contatos por mês",
      hoje: { medida: n.contatos, texto: (v) => numeroBR(v), pergunta: "K10" },
      meta: forte(r.contatos === null ? "—" : numeroBR(r.contatos)),
      notaDaMeta: r.faltamContatos ? `${numeroBR(r.faltamContatos)} a mais` : null,
    },
    {
      nome: "São bons (MQL)",
      hoje: { medida: n.mql, texto: pctBR, nota: mqlsHoje, pergunta: "K14" },
      meta: (
        <CampoDeNumero
          id="conta-mql"
          rotulo="De 100 contatos, quantos são MQL"
          valor={s.mql}
          casas={1}
          teto={100}
          sufixo="%"
          aoMudar={(mql) => mudar({ mql })}
        />
      ),
      notaDaMeta: (
        <>
          {r.mqls === null ? null : `${numeroBR(r.mqls)} MQL `}
          {suposto(n.mql)}
        </>
      ),
    },
    {
      nome: "MQL que fecham",
      hoje: {
        medida: fechamentoHoje,
        texto: pctBR,
        nota: n.conversao.valor && n.mql.valor ? `${pctBR(n.conversao.valor)} dos contatos` : null,
        pergunta: "K6",
      },
      meta: (
        <CampoDeNumero
          id="conta-fechamento"
          rotulo="De 100 MQL, quantos viram cliente"
          valor={s.fechamento}
          casas={1}
          teto={100}
          sufixo="%"
          aoMudar={(fechamento) => mudar({ fechamento })}
        />
      ),
      notaDaMeta: n.conversao.valor ? null : <Suposto />,
    },
    {
      nome: "Clientes novos",
      hoje: { medida: n.vendas, texto: (v) => numeroBR(v, 1), nota: "por mês", pergunta: "G0c" },
      meta: forte(p ? numeroBR(p.porMes) : "—"),
      notaDaMeta: "por mês",
    },
    {
      nome: "Ticket médio",
      hoje: { medida: n.ticket, texto: reaisBR, pergunta: "G6" },
      meta: (
        <CampoDeCentavos
          id="conta-ticket"
          aria-label="Ticket médio na meta"
          centavos={s.ticket}
          aoMudar={(ticket) => mudar({ ticket })}
          placeholder="R$ 0,00"
          className={cn(CAMPO, "px-1.5 text-base tracking-tight xl:text-sm")}
        />
      ),
      notaDaMeta: s.ticket ? suposto(n.ticket) : null,
    },
    {
      nome: "Faturamento por mês",
      hoje: {
        medida: n.faturamento,
        texto: reaisBR,
        pergunta: c.mensal || n.faturamento.valor === null ? "K15" : undefined,
      },
      // Quando a meta não cabe, a linha mostra o que cabe: 20 clientes × R$ 500 não são R$ 15 mil.
      meta: forte(p?.teto ? reaisBR(p.teto) : s.meta ? reaisBR(s.meta) : "—"),
      notaDaMeta: p?.teto
        ? `o que cabe, de ${reaisBR(s.meta!)}`
        : p?.meses
          ? p.mensal
            ? `em ${mesesEmTexto(p.meses)}`
            : "todo mês"
          : null,
    },
  ];
  return (
    <div className="grid gap-4">
      <div className="grid gap-1">
        <h3 className="text-lg font-bold">Hoje e o que a meta pede</h3>
        <p className="text-base text-muted-foreground">
          Em "Hoje", o que a empresa mede: toque para corrigir. Em "Meta", mexa nas taxas e no
          ticket para ver o que muda.
        </p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[3.25rem_repeat(6,minmax(0,1fr))] xl:grid-rows-[auto_1fr_1fr] xl:gap-x-2 xl:gap-y-2">
        <li aria-hidden className="hidden xl:row-span-3 xl:grid xl:grid-rows-subgrid">
          <span />
          <span className="self-center text-base font-bold text-muted-foreground">Hoje</span>
          <span className="self-center text-base font-bold text-primary">Meta</span>
        </li>
        {colunas.map((x) => (
          <li
            key={x.nome}
            className="grid grid-cols-2 gap-2 rounded-2xl border p-3 xl:row-span-3 xl:grid-cols-1 xl:grid-rows-subgrid xl:rounded-none xl:border-0 xl:p-0"
          >
            <h4 className="col-span-2 text-base font-semibold xl:col-span-1 xl:self-end xl:text-sm xl:text-muted-foreground">
              {x.nome}
            </h4>
            <DeHoje nome={x.nome} {...x.hoje} aoEditar={aoEditar} />
            <div className="flex min-w-0 flex-col justify-center gap-1 rounded-xl bg-accent-soft p-2">
              <span className="text-sm text-muted-foreground xl:sr-only">Meta</span>
              {x.meta}
              {x.notaDaMeta ? (
                <span className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
                  {x.notaDaMeta}
                </span>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DeHoje({
  nome,
  medida,
  texto,
  nota,
  pergunta,
  aoEditar,
}: Coluna["hoje"] & { nome: string; aoEditar: (id: string) => void }) {
  const v = medida.origem === "hipotese" ? null : medida.valor;
  const miolo = (
    <>
      <span className="flex w-full items-center justify-between text-sm text-muted-foreground xl:absolute xl:top-2 xl:right-2 xl:w-auto">
        <span className="xl:sr-only">Hoje</span>
        {pergunta ? <PencilSimple size={14} aria-hidden className="opacity-60" /> : null}
      </span>
      {v === null ? (
        <span className="text-base font-semibold text-warning-fg">Não mede</span>
      ) : (
        <span className="text-xl font-bold tracking-tight tabular-nums">{texto(v)}</span>
      )}
      <span className="text-sm leading-snug text-muted-foreground">
        {v === null
          ? pergunta
            ? "Informar"
            : "Sai dos outros"
          : (nota ?? ORIGEM[medida.origem as Exclude<Origem, "falta">])}
      </span>
      {v !== null && nota && medida.origem === "crm" ? (
        <span className="text-sm leading-snug text-muted-foreground">{ORIGEM.crm}</span>
      ) : null}
    </>
  );
  const classe = cn(
    "relative flex min-w-0 flex-col items-start justify-center gap-1 rounded-xl p-2.5 text-left",
    v === null ? "border-2 border-dashed border-warning/50" : "bg-secondary",
  );
  return pergunta ? (
    <button
      type="button"
      onClick={() => aoEditar(pergunta)}
      aria-label={`${nome}, hoje: ${v === null ? "não medido" : texto(v)}. Alterar`}
      className={cn(classe, "transition-shadow hover:shadow-md")}
    >
      {miolo}
    </button>
  ) : (
    <div className={classe}>{miolo}</div>
  );
}

function Suposto() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-warning-bg px-2 py-0.5 text-sm font-medium text-warning-fg">
      <Flask size={14} aria-hidden />
      Hipótese
    </span>
  );
}

// ─── a verba ──────────────────────────────────────────────────────────────────────────────────

function Verba({
  c,
  s,
  r,
  mudar,
}: {
  c: Caminho;
  s: Simulacao;
  r: ResultadoDaConta;
  mudar: Mudar;
}) {
  const com = r.comAVerba;
  const total = r.verbaParaFaltar === null ? null : r.verbaParaFaltar + c.gastoAtualCents;
  return (
    <div className="grid gap-4 rounded-2xl bg-secondary p-4 sm:p-5">
      <div className="grid gap-1">
        <h3 className="text-lg font-bold">E a verba de anúncio?</h3>
        <p className="text-base text-muted-foreground">
          {r.faltamContatos === null
            ? "Com a meta, o ticket e as taxas, o app diz quanto investir."
            : r.faltamContatos === 0
              ? `Fechando ${pctBR(s.fechamento)} dos MQL, os contatos que já chegam bastam: não precisa de mais anúncio.`
              : `Faltam ${plural(r.faltamContatos, "contato", "contatos")} por mês. Só com anúncio, seriam ${reaisBR(total ?? 0)} por mês. Indicação, conteúdo e prospecção diminuem essa conta.`}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo
          id="conta-verba"
          nome="Verba por mês"
          nota={
            c.gastoAtualCents > 0
              ? `${reaisBR(c.gastoAtualCents)} já estão rodando`
              : "O que dá para investir"
          }
        >
          <CampoDeCentavos
            id="conta-verba"
            centavos={s.verba}
            aoMudar={(verba) => mudar({ verba: verba ?? 0 })}
            className={CAMPO}
          />
        </Campo>
        <Campo
          id="conta-custo"
          nome="Custo de cada contato"
          nota={
            ehReal(c.numeros.custoPorContato)
              ? "Gasto dividido pelos contatos"
              : "Hipótese, até a empresa medir"
          }
        >
          <CampoDeCentavos
            id="conta-custo"
            centavos={s.custo}
            aoMudar={(custo) => mudar({ custo: custo ?? 0 })}
            className={CAMPO}
          />
        </Campo>
      </div>
      {com && r.plano?.meses !== 0 ? (
        <p className="rounded-xl bg-card p-4 text-base leading-snug" aria-live="polite">
          <b>Com essa verba:</b>{" "}
          {com.contatosDeAnuncio > 0
            ? `${plural(com.contatosDeAnuncio, "contato", "contatos")} de anúncio por mês, somados aos ${numeroBR(c.contatosHoje ?? 0)} que já chegam, dão`
            : c.gastoAtualCents > 0 && s.verba > 0
              ? `ela já está rodando, e os contatos dela já contam nos ${numeroBR(c.contatosHoje ?? 0)} de hoje. Eles dão`
              : `os ${numeroBR(c.contatosHoje ?? 0)} contatos que já chegam dão`}{" "}
          {plural(com.clientes, "cliente novo", "clientes novos", com.clientes < 10 ? 1 : 0)} por
          mês.{" "}
          {com.meses === null
            ? "Assim a meta não fecha."
            : s.mensal
              ? `A meta chega em ${mesesEmTexto(com.meses)}.`
              : "A meta fecha."}
        </p>
      ) : null}
      {total !== null && r.faltamContatos && total !== s.verba ? (
        <button
          type="button"
          onClick={() => mudar({ verba: total })}
          className="min-h-12 justify-self-start rounded-xl border bg-card px-4 text-left text-base font-medium text-primary hover:bg-accent-soft"
        >
          Usar {reaisBR(total)} por mês
        </button>
      ) : null}
    </div>
  );
}

// ─── o que a empresa não mede ─────────────────────────────────────────────────────────────────

function NumerosQueFaltam({
  caminho: c,
  aoEditar,
}: {
  caminho: Caminho;
  aoEditar: (id: string) => void;
}) {
  const [aberto, setAberto] = useState(false);
  const falta = c.faltaMedir;
  if (falta.length === 0) return null;
  const numeros = falta.length === 1 ? "1 número" : `${falta.length} números`;
  return (
    <div className="grid gap-4 rounded-2xl bg-warning-bg p-4 sm:p-5">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((x) => !x)}
        className="flex min-h-11 items-start justify-between gap-3 text-left"
      >
        <span className="grid gap-1">
          <span className="text-lg leading-snug font-bold">
            {c.foco === "validar" ? `Falta combinar ${numeros}` : `A empresa não sabe ${numeros}`}
          </span>
          <span className="text-base text-muted-foreground">
            {c.foco === "validar"
              ? "Quem ainda não vende não tem o que medir: bastam a meta e o ticket."
              : c.usaHipotese
                ? "Enquanto isso, o plano usa hipóteses. Medindo, vira certeza."
                : "Medindo, dá para provar o que cada melhoria rende."}
          </span>
        </span>
        <CaretDown
          size={20}
          aria-hidden
          className={cn("mt-1 shrink-0 transition-transform", aberto && "rotate-180")}
        />
      </button>
      {aberto ? (
        <ul className="grid gap-2.5 md:grid-cols-2">
          {falta.map((x) => (
            <li
              key={x.pergunta}
              className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4"
            >
              <span className="grid gap-0.5">
                <span className="text-base font-semibold">{x.nome}</span>
                <span className="text-sm leading-snug text-muted-foreground">{x.porque}</span>
                <span className="text-sm leading-snug">{x.como}</span>
              </span>
              <button
                type="button"
                onClick={() => aoEditar(x.pergunta)}
                aria-label={`Informar ${x.nome.toLowerCase()}`}
                className="min-h-11 shrink-0 rounded-xl border px-4 text-base font-semibold text-primary hover:bg-accent-soft"
              >
                Informar
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** Número simples: enquanto se escreve, vale o texto da pessoa ("12,"). */
function CampoDeNumero({
  id,
  rotulo,
  valor,
  casas = 0,
  teto = 100_000_000,
  sufixo,
  vazio,
  aoMudar,
}: {
  id: string;
  /** Quando não há um `<label>` ligado ao campo. */
  rotulo?: string;
  valor: number | null;
  casas?: number;
  teto?: number;
  sufixo?: string;
  vazio?: string;
  aoMudar: (v: number) => void;
}) {
  const [escrito, setEscrito] = useState<string | null>(null);
  return (
    <span className="relative block min-w-0">
      <input
        id={id}
        aria-label={rotulo}
        inputMode={casas > 0 ? "decimal" : "numeric"}
        autoComplete="off"
        placeholder={vazio}
        value={escrito ?? (valor === null ? "" : numeroBR(valor, casas))}
        onFocus={(e) => e.currentTarget.select()}
        onBlur={() => setEscrito(null)}
        onChange={(e) => {
          const limpo = e.target.value.replace(casas > 0 ? /[^\d,.]/g : /\D/g, "").slice(0, 9);
          setEscrito(limpo);
          const lido = Number(limpo.replace(",", "."));
          aoMudar(limpo === "" || !Number.isFinite(lido) ? 0 : Math.min(teto, lido));
        }}
        className={cn(CAMPO, "placeholder:font-medium", sufixo && "pr-8")}
      />
      {sufixo ? (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-base text-muted-foreground"
        >
          {sufixo}
        </span>
      ) : null}
    </span>
  );
}
