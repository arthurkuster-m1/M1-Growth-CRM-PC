"use client";

import { useMemo, useState, type ReactNode } from "react";

import { CampoDeCentavos } from "@/components/ui/CampoDeMoeda";
import {
  comRascunho,
  contaDaMeta,
  definirOrigem,
  esforcoPara,
  linhaDoTempo,
  metaOficial,
  mudancasDe,
  porqueDoPrazo,
  temMetaOficial,
  tituloDoPrazo,
  type Cenario,
  type ContaDaMeta as Conta,
  type Rascunho,
} from "@/lib/guia/calculadora-do-caminho";
import {
  TETO_POR_DIA,
  calcularCaminho,
  doCrm,
  hipotese,
  numerosDoCrm,
  reaisBR,
  type Caminho,
  type MedidoNoCrm,
  type Medida,
  type OrigemDosContatos,
} from "@/lib/guia/caminho";
import {
  PERGUNTA_DA_QUALIDADE,
  PERGUNTA_DO_CUSTO,
  mesesEmTexto,
  ritmoParaOPrazo,
  type MesDaMeta,
} from "@/lib/guia/meta";
import { respondida, type RespostasDaFase0 } from "@/lib/guia/onboarding";
import { BASE_DA_COR } from "@/lib/motor/cores";
import {
  ArrowCounterClockwise,
  CheckCircle,
  Flask,
  Megaphone,
  Phone,
  UsersThree,
  VideoCamera,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { AsAlavancas, OLucro } from "./_caminho-lucro";
import {
  CAMPO,
  Calculado,
  CampoDeNumero,
  DoisBotoes,
  Nota,
  Rotulado,
  numeroBR,
} from "./_caminho-campos";

const pctBR = (n: number) => `${numeroBR(n, 1)}%`;
const plural = (n: number, um: string, varios: string) =>
  `${numeroBR(n, 1)} ${n > 0 && n <= 1 ? um : varios}`;
type Mudar = (x: Rascunho) => void;

/**
 * A CONTA DA META, a única calculadora do Caminho, em cinco passos: (1) a meta e o prazo, com o tempo de
 * venda; (2) os números de hoje, do CRM ou à mão, e os da meta; (3) de onde vêm os contatos; (4) o lucro de
 * cada cliente; (5) a melhoria que mais rende. Mexer é simular: tudo se refaz na hora,
 * e nada muda no plano até "Salvar como meta oficial", que grava nas mesmas perguntas do formulário.
 */
export function ContaDaMeta({
  respostas,
  medido,
  aoSalvar,
}: {
  respostas: RespostasDaFase0;
  medido: MedidoNoCrm;
  aoSalvar: (valores: Record<string, number | string | null>, depois: () => void) => void;
}) {
  const [rascunho, setRascunho] = useState<Rascunho>({});
  const mudar: Mudar = (x) => setRascunho((antes) => ({ ...antes, ...x }));
  const mudou = mudancasDe(respostas, rascunho);
  const simuladas = useMemo(() => comRascunho(respostas, rascunho), [respostas, rascunho]);
  const c = useMemo(() => calcularCaminho(simuladas, medido), [simuladas, medido]);
  const oficial = useMemo(() => calcularCaminho(respostas, medido), [respostas, medido]);
  const conta = contaDaMeta(c);
  const salvar = () => {
    const valores = metaOficial(respostas, mudou, c);
    // O que a pessoa mudou enquanto gravava continua no rascunho.
    aoSalvar(valores, () =>
      setRascunho((agora) =>
        Object.fromEntries(Object.entries(agora).filter(([id, v]) => valores[id] !== v)),
      ),
    );
  };
  const mexeu = Object.keys(mudou).length > 0;
  const situacao = mexeu ? "simulando" : temMetaOficial(respostas) ? "oficial" : "aberta";

  return (
    <section
      aria-label="A conta da meta"
      className="@container overflow-hidden rounded-3xl border bg-card shadow-sm"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b p-5 sm:px-8 sm:py-6">
        <div className="grid gap-1">
          <h2 className="text-xl font-bold tracking-tight sm:text-2xl">A conta da meta</h2>
          <p className="text-base text-muted-foreground">
            Simule à vontade. O plano só muda quando você salvar.
          </p>
        </div>
        <Situacao qual={situacao} />
      </header>

      <Passo n={1} titulo="A meta e o prazo">
        <AMeta c={c} mudar={mudar} simuladas={simuladas} />
        <div className="grid gap-1.5 rounded-2xl bg-secondary p-4 sm:p-5" aria-live="polite">
          <h4 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            {tituloDoPrazo(c.plano)}
          </h4>
          <p className="max-w-prose text-base leading-relaxed text-muted-foreground">
            {porqueDoPrazo(c.plano, c.ticketUsado)}
          </p>
          <QuandoCaptar c={c} />
        </div>
        {conta.meses.length > 0 ? <MesAMes meses={conta.meses} meta={c.entrada.meta!} /> : null}
      </Passo>

      <Passo
        n={2}
        titulo="Hoje e o que a meta pede"
        aoLado={
          <div className="w-full @3xl:w-80">
            <DoisBotoes
              nome="De onde saem os números de hoje"
              valor={doCrm(simuladas) ? "crm" : "manual"}
              opcoes={[
                ["crm", "Calcular pelo CRM"],
                ["manual", "Preencher à mão"],
              ]}
              aoMudar={(K17) => mudar({ K17 })}
            />
          </div>
        }
      >
        <HojeEMeta c={c} conta={conta} simuladas={simuladas} medido={medido} mudar={mudar} />
      </Passo>

      <Passo n={3} titulo="De onde vêm os contatos">
        <Fontes c={c} conta={conta} simuladas={simuladas} mudar={mudar} />
      </Passo>

      <Passo n={4} titulo="O lucro de cada cliente">
        <OLucro c={c} simuladas={simuladas} mudar={mudar} />
      </Passo>

      <Passo n={5} titulo="O que mais rende melhorar">
        <AsAlavancas c={c} />
      </Passo>

      <Decisao
        c={c}
        conta={conta}
        oficial={situacao === "simulando" && temMetaOficial(respostas) ? oficial : null}
        situacao={situacao}
        aoVoltar={() => setRascunho({})}
        aoSalvar={salvar}
      />
    </section>
  );
}

type SituacaoDaConta = "simulando" | "oficial" | "aberta";

function Situacao({ qual }: { qual: SituacaoDaConta }) {
  const Icone = qual === "oficial" ? CheckCircle : Flask;
  return (
    <span
      role="status"
      className={cn(
        "inline-flex h-9 items-center gap-2 rounded-full px-3.5 text-sm font-semibold",
        qual === "oficial" ? "bg-success-bg text-success-fg" : "bg-warning-bg text-warning-fg",
      )}
    >
      <Icone size={18} weight="fill" aria-hidden />
      {qual === "oficial"
        ? "Meta oficial"
        : qual === "simulando"
          ? "Simulação, ainda não salva"
          : "Ainda não é a meta oficial"}
    </span>
  );
}

function Passo({
  n,
  titulo,
  aoLado,
  children,
}: {
  n: number;
  titulo: string;
  aoLado?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-1 gap-5 border-b p-5 sm:p-8">
      <div className="flex min-h-12 flex-wrap items-center justify-between gap-3">
        <h3 className="flex items-center gap-3 text-lg font-bold sm:text-xl">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-base text-primary-foreground">
            {n}
          </span>
          {titulo}
        </h3>
        {aoLado}
      </div>
      {children}
    </div>
  );
}

// ─── 1. a meta e o prazo ──────────────────────────────────────────────────────────────────────

function AMeta({ c, mudar, simuladas }: { c: Caminho; mudar: Mudar; simuladas: RespostasDaFase0 }) {
  const p = c.plano;
  const quando = linhaDoTempo(c, new Date());
  const tempo = c.numeros.tempo;
  const antiga = !respondida(simuladas.K11) && c.numeros.metaMes.origem === "calculado";
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-4 @3xl:grid-cols-4 @3xl:gap-x-4">
      <Rotulado
        id="meta-valor"
        nome="Meta por mês"
        nota={antiga ? "Era a de 90 dias ÷ 3" : "Faturamento"}
      >
        <CampoDeCentavos
          id="meta-valor"
          centavos={c.numeros.metaMes.valor}
          aoMudar={(K11) => mudar({ K11 })}
          placeholder="R$ 0,00"
          className={CAMPO}
        />
      </Rotulado>
      <Rotulado id="meta-ticket" nome="Ticket médio" nota={c.mensal ? "Por mês" : "Por venda"}>
        <CampoDeCentavos
          id="meta-ticket"
          centavos={c.ticketUsado}
          aoMudar={(K18) => mudar({ K18 })}
          placeholder="R$ 0,00"
          className={CAMPO}
        />
      </Rotulado>
      <Rotulado nome="Tipo de cliente" nota={c.mensal ? "Paga todo mês" : "Paga uma vez"}>
        <DoisBotoes
          nome="Tipo de cliente"
          valor={c.mensal ? "mensal" : "unico"}
          opcoes={[
            ["mensal", "Mensal"],
            ["unico", "Único"],
          ]}
          aoMudar={(K13) => mudar({ K13 })}
        />
      </Rotulado>
      <Rotulado
        id={c.mensal ? "meta-fica" : undefined}
        nome="Fica quantos meses"
        nota={
          !c.mensal
            ? "Não se aplica"
            : c.numeros.fica.origem === "crm"
              ? "Média do CRM"
              : "Depois disso, ele sai"
        }
      >
        {c.mensal ? (
          <CampoDeNumero
            id="meta-fica"
            valor={c.numeros.fica.valor}
            vazio="Ninguém sai"
            teto={600}
            aoMudar={(K16) => mudar({ K16: K16 || null })}
          />
        ) : (
          <Calculado>Só 1 compra</Calculado>
        )}
      </Rotulado>
      <Rotulado
        id="meta-capacidade"
        nome="Novos por mês"
        nota={c.capacidade === null ? "Vazio: sem limite" : "Clientes que cabem"}
      >
        <CampoDeNumero
          id="meta-capacidade"
          valor={c.capacidade}
          vazio="Sem limite"
          aoMudar={(K12) => mudar({ K12: K12 || null })}
        />
      </Rotulado>
      <Rotulado
        id={c.mensal && p ? "meta-prazo" : undefined}
        nome="Prazo em meses"
        nota={c.mensal && p ? "Mude e veja o ritmo" : "Calculado"}
      >
        {c.mensal && p ? (
          <CampoDeNumero
            id="meta-prazo"
            valor={p.meses}
            vazio="Não chega"
            teto={600}
            aoMudar={(meses) => meses && mudar({ K12: ritmoParaOPrazo(c.entrada, meses) })}
          />
        ) : (
          <Calculado>
            {!p
              ? "—"
              : p.meses === null
                ? "Não cabe"
                : p.meses > 1
                  ? `Do ${p.meses}º mês em diante`
                  : "No mesmo mês"}
          </Calculado>
        )}
      </Rotulado>
      <Rotulado
        id="meta-tempo"
        nome="Dias até fechar"
        nota={
          tempo.valor === null
            ? "Do contato à venda"
            : tempo.origem === "crm"
              ? "Medido no CRM"
              : tempo.origem === "calculado"
                ? "Estimado pela resposta"
                : "Do contato à venda"
        }
      >
        <CampoDeNumero
          id="meta-tempo"
          valor={tempo.valor}
          vazio="Ninguém disse"
          teto={730}
          aoMudar={(K28) => mudar({ K28 })}
        />
      </Rotulado>
      <Rotulado nome="Primeiras vendas" nota="Captando hoje">
        <Calculado>{quando ? diaEMes(quando.primeiras) : "—"}</Calculado>
      </Rotulado>
    </div>
  );
}

const diaEMes = (d: Date) => d.toLocaleDateString("pt-BR", { day: "numeric", month: "short" });
const mesEAno = (d: Date) => d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" });

/** Quando o contato entra e quando ele vira venda: a data que manda é a de captar. */
function QuandoCaptar({ c }: { c: Caminho }) {
  const l = linhaDoTempo(c, new Date());
  if (!l) return null;
  const passos: Array<[string, string]> = [
    ["Hoje", l.dias >= 1 ? "Comece a captar" : "Capta e vende no mesmo dia"],
    ...(l.dias >= 1
      ? ([[diaEMes(l.primeiras), "Compram os que chegaram hoje"]] as Array<[string, string]>)
      : []),
    ...(l.meta && l.ultimoContato
      ? ([
          [
            mesEAno(l.meta),
            l.dias >= 1
              ? `Mês da meta: o contato entra até ${diaEMes(l.ultimoContato)}`
              : "Mês da meta",
          ],
        ] as Array<[string, string]>)
      : []),
  ];
  return (
    <ol
      aria-label="Quando captar"
      className="mt-3 grid grid-cols-1 gap-3 @3xl:auto-cols-fr @3xl:grid-flow-col"
    >
      {passos.map(([quando, oQue]) => (
        <li key={quando} className="grid gap-0.5 border-l-4 border-primary/40 pl-3">
          <span className="text-base font-bold first-letter:uppercase">{quando}</span>
          <span className="text-sm text-muted-foreground">{oQue}</span>
        </li>
      ))}
    </ol>
  );
}

/** A carteira mês a mês: quem entra, quem sai e quanto isso dá. No celular, uma linha por mês. */
function MesAMes({ meses, meta }: { meses: MesDaMeta[]; meta: number }) {
  const topo = Math.max(meta, ...meses.map((m) => m.faturamento), 1);
  const linha = "text-sm leading-5 tabular-nums";
  return (
    <figure className="m-0 grid grid-cols-1 gap-3">
      <figcaption className="text-base font-semibold">
        Mês a mês, com quem entra e quem sai
      </figcaption>
      <div className="grid grid-cols-1 gap-x-1.5 @3xl:grid-cols-[4rem_repeat(12,minmax(0,1fr))]">
        <div
          aria-hidden
          className="grid grid-cols-[2.25rem_repeat(3,minmax(0,1fr))_5rem] gap-2 border-b pb-2 text-sm text-muted-foreground @3xl:flex @3xl:flex-col @3xl:justify-end @3xl:gap-1 @3xl:border-0 @3xl:pb-0"
        >
          <span className="@3xl:order-1">Mês</span>
          <span className="text-right @3xl:order-2 @3xl:text-left">Entram</span>
          <span className="text-right @3xl:order-3 @3xl:text-left">Saem</span>
          <span className="text-right @3xl:order-4 @3xl:text-left">Ativos</span>
          <span className="text-right @3xl:hidden">Fatura</span>
        </div>
        {meses.map((m) => {
          const bateu = m.faturamento >= meta - 0.5;
          return (
            <div
              key={m.mes}
              className="grid grid-cols-[2.25rem_repeat(3,minmax(0,1fr))_5rem] items-center gap-2 border-b py-2 @3xl:flex @3xl:flex-col @3xl:items-stretch @3xl:justify-end @3xl:gap-1 @3xl:border-0 @3xl:py-0 @3xl:text-center"
            >
              <span aria-hidden className="hidden h-36 flex-col justify-end gap-1 @3xl:flex">
                <span className="text-sm font-semibold whitespace-nowrap">
                  {milBR(m.faturamento)}
                </span>
                <span
                  className={cn("rounded-t-lg", bateu ? "bg-success" : "bg-primary/25")}
                  style={{ height: `${Math.max(2, (78 * m.faturamento) / topo)}%` }}
                />
              </span>
              <span className={cn(linha, "font-medium text-muted-foreground")}>
                <span className="sr-only">Mês </span>
                {m.mes}
              </span>
              <span className={cn(linha, "text-right @3xl:text-center")}>
                <span className="sr-only">entram </span>
                {m.entram > 0 ? `+${numeroBR(m.entram)}` : "0"}
              </span>
              <span
                className={cn(
                  linha,
                  "text-right @3xl:text-center",
                  m.saem > 0 && "font-semibold text-warning-fg",
                )}
              >
                <span className="sr-only">saem </span>
                {m.saem > 0 ? `−${numeroBR(m.saem)}` : "0"}
              </span>
              <span className={cn(linha, "text-right font-semibold @3xl:text-center")}>
                <span className="sr-only">ativos </span>
                {numeroBR(m.ativos)}
              </span>
              <span
                className={cn(
                  linha,
                  "text-right font-semibold whitespace-nowrap @3xl:hidden",
                  bateu && "text-success-fg",
                )}
              >
                {milBR(m.faturamento)}
              </span>
            </div>
          );
        })}
      </div>
    </figure>
  );
}

/** "4,5 mil": cabe em cima da barra. */
const milBR = (cents: number) =>
  cents >= 100_000_000
    ? `${numeroBR(cents / 100_000_000, 1)} mi`
    : cents >= 100_000
      ? `${numeroBR(cents / 100_000, 1)} mil`
      : numeroBR(cents / 100);

// ─── 2. hoje e a meta ─────────────────────────────────────────────────────────────────────────

const ORIGEM = {
  respondido: "Informado",
  calculado: "Calculado",
  crm: "Medido no CRM",
  hipotese: "Hipótese",
  falta: "Ninguém mede",
} as const;

function HojeEMeta({
  c,
  conta,
  simuladas,
  medido,
  mudar,
}: {
  c: Caminho;
  conta: Conta;
  simuladas: RespostasDaFase0;
  medido: MedidoNoCrm;
  mudar: Mudar;
}) {
  const n = c.numeros;
  const p = c.plano;
  const auto = doCrm(simuladas);
  const crm = numerosDoCrm(simuladas, medido);
  const real = (m: Medida) => (m.origem === "hipotese" ? null : m.valor);
  // Contatos e clientes dizem a conversão: a que foi informada antes sai, para as três não brigarem.
  const semConversao: Rascunho = respondida(simuladas.K6) ? { K6: null } : {};
  const temMeses = ["G0a", "G0b", "G0c"].some((id) => respondida(simuladas[id]));
  const fecham =
    n.conversao.valor === null || (n.contatos.valor ?? 0) === 0
      ? null
      : Math.min(100, (100 * n.conversao.valor) / (n.mql.valor || 100));

  /** De onde veio, ou o que o CRM diria no lugar. */
  const nota = (m: Medida, doApp: number | null, texto: (v: number) => string) =>
    !auto &&
    doApp !== null &&
    real(m) !== null &&
    m.origem !== "crm" &&
    texto(doApp) !== texto(m.valor!)
      ? `CRM: ${texto(doApp)}`
      : real(m) === null
        ? ORIGEM.falta
        : ORIGEM[m.origem];
  const hoje = (
    nome: string,
    m: Medida,
    doApp: number | null,
    texto: (v: number) => string,
    campo: ReactNode | null,
  ) => ({
    campo:
      campo === null || (auto && doApp !== null) ? (
        <Calculado>{real(m) === null ? "—" : texto(m.valor!)}</Calculado>
      ) : (
        campo
      ),
    nota: nota(m, doApp, texto),
    nome,
  });
  const inteiro = (v: number) => numeroBR(v, 1);

  const colunas = [
    {
      ...hoje(
        "Contatos",
        n.contatos,
        crm.contatos,
        inteiro,
        <CampoDeNumero
          id="hoje-contatos"
          rotulo="Contatos por mês, hoje"
          valor={n.contatos.valor}
          vazio="—"
          aoMudar={(K10) => mudar({ K10, ...(n.vendas.valor === null ? {} : semConversao) })}
        />,
      ),
      meta: <Calculado forte>{conta.contatos === null ? "—" : numeroBR(conta.contatos)}</Calculado>,
      notaDaMeta: "por mês",
    },
    {
      ...hoje(
        "São bons (MQL)",
        n.mql,
        crm.mql,
        pctBR,
        <CampoDeNumero
          id="hoje-mql"
          rotulo="De 100 contatos, quantos são MQL, hoje"
          valor={n.mql.valor}
          casas={1}
          teto={100}
          sufixo="%"
          vazio="—"
          aoMudar={(K14) => mudar({ K14 })}
        />,
      ),
      // Cada fonte tem a sua taxa (passo 3): aqui está a média do plano.
      meta: <Calculado>{conta.mqls === null ? "—" : pctBR(c.mqlDaMeta)}</Calculado>,
      notaDaMeta: conta.mqls === null ? null : `${numeroBR(conta.mqls)} MQL`,
    },
    {
      nome: "MQL que fecham",
      campo: <Calculado>{fecham === null ? "—" : pctBR(fecham)}</Calculado>,
      nota: fecham === null ? "Sai dos outros" : `${pctBR(n.conversao.valor!)} de todos`,
      meta: (
        <CampoDeNumero
          id="alvo-fecham"
          rotulo="De 100 MQL, quantos viram cliente, na meta"
          valor={c.fechamentoUsado}
          casas={1}
          teto={100}
          sufixo="%"
          aoMudar={(K20) => mudar({ K20: K20 || null })}
        />
      ),
      notaDaMeta: `${pctBR((c.fechamentoUsado * c.mqlDaMeta) / 100)} de todos`,
    },
    {
      ...hoje(
        "Clientes novos",
        n.vendas,
        crm.vendas,
        inteiro,
        <CampoDeNumero
          id="hoje-clientes"
          rotulo="Clientes novos por mês, hoje"
          valor={n.vendas.valor}
          vazio="—"
          // A média vale para os três meses do formulário; sem eles, só o último.
          aoMudar={(v) =>
            mudar({ ...(temMeses ? { G0a: v, G0b: v, G0c: v } : { G0c: v }), ...semConversao })
          }
        />,
      ),
      meta: (
        <CampoDeNumero
          id="alvo-clientes"
          rotulo="Clientes novos por mês, na meta"
          valor={p?.porMes ?? null}
          vazio="—"
          aoMudar={(K12) => mudar({ K12: K12 || null })}
        />
      ),
      notaDaMeta: "por mês",
    },
    {
      ...hoje(
        "Ticket médio",
        n.ticket,
        crm.ticket,
        reaisBR,
        <CampoDeCentavos
          id="hoje-ticket"
          aria-label="Ticket médio, hoje"
          centavos={real(n.ticket)}
          aoMudar={(G6) => mudar({ G6 })}
          placeholder="—"
          className={cn(CAMPO, "@3xl:px-2 @3xl:text-sm")}
        />,
      ),
      meta: (
        <CampoDeCentavos
          id="alvo-ticket"
          aria-label="Ticket médio, na meta"
          centavos={c.ticketUsado}
          aoMudar={(K18) => mudar({ K18 })}
          placeholder="R$ 0,00"
          className={cn(CAMPO, "@3xl:px-2 @3xl:text-sm")}
        />
      ),
      notaDaMeta: c.mensal ? "por mês" : "por venda",
    },
    {
      ...hoje(
        "Faturamento",
        n.faturamento,
        crm.faturamento,
        reaisBR,
        c.mensal || n.faturamento.valor === null ? (
          <CampoDeCentavos
            id="hoje-faturamento"
            aria-label="Faturamento por mês, hoje"
            centavos={real(n.faturamento)}
            aoMudar={(K15) => mudar({ K15 })}
            placeholder="—"
            className={cn(CAMPO, "@3xl:px-2 @3xl:text-sm")}
          />
        ) : null,
      ),
      meta: (
        <CampoDeCentavos
          id="alvo-faturamento"
          aria-label="Faturamento por mês, na meta"
          centavos={n.metaMes.valor}
          aoMudar={(K11) => mudar({ K11 })}
          placeholder="R$ 0,00"
          className={cn(CAMPO, "@3xl:px-2 @3xl:text-sm")}
        />
      ),
      notaDaMeta: "por mês",
    },
  ];
  const lado = "text-base font-bold @3xl:flex @3xl:h-12 @3xl:items-center";
  return (
    <div className="grid gap-4">
      <ul className="grid gap-5 @3xl:grid-cols-[3.25rem_repeat(6,minmax(0,1fr))] @3xl:gap-x-2">
        <li aria-hidden className="hidden flex-col @3xl:flex">
          <span className="mb-2 h-5" />
          <span className={cn(lado, "text-muted-foreground")}>Hoje</span>
          <span className="mt-1 mb-3 h-5" />
          <span className={cn(lado, "text-primary")}>Meta</span>
        </li>
        {colunas.map((x) => (
          <li key={x.nome} className="grid min-w-0 grid-cols-2 gap-x-3 @3xl:flex @3xl:flex-col">
            <h4 className="col-span-2 mb-2 truncate text-base leading-5 font-semibold @3xl:text-sm">
              {x.nome}
            </h4>
            <div className="grid min-w-0 gap-1 @3xl:mb-3">
              <span className="text-sm text-muted-foreground @3xl:hidden">Hoje</span>
              {x.campo}
              <Nota>{x.nota}</Nota>
            </div>
            <div className="grid min-w-0 gap-1">
              <span className="text-sm font-medium text-primary @3xl:hidden">Meta</span>
              {x.meta}
              <Nota>{x.notaDaMeta}</Nota>
            </div>
          </li>
        ))}
      </ul>
      {auto ? <OQueOCrmNaoTem crm={crm} /> : null}
    </div>
  );
}

function OQueOCrmNaoTem({ crm }: { crm: ReturnType<typeof numerosDoCrm> }) {
  const faltam = [
    ["contatos", crm.contatos],
    ["contatos bons (MQL)", crm.mql],
    ["clientes novos", crm.vendas],
    ["ticket", crm.ticket],
    ["faturamento", crm.faturamento],
  ]
    .filter(([, v]) => v === null)
    .map(([nome]) => nome);
  return (
    <p className="rounded-xl bg-secondary px-4 py-3 text-base leading-snug text-muted-foreground">
      {faltam.length === 0
        ? "Todos os números de hoje vêm do CRM: contatos, vendas e recebimentos dos últimos 30 dias; ticket e MQL, dos últimos 90."
        : `O CRM ainda não tem: ${faltam.join(", ")}. Nesses, vale o que você preencher.`}
    </p>
  );
}

// ─── 3. de onde vêm os contatos ───────────────────────────────────────────────────────────────

const VISUAL = {
  anuncios: { cor: BASE_DA_COR.blue, Icone: Megaphone, curto: "Anúncio" },
  conhecidos: { cor: BASE_DA_COR.green, Icone: UsersThree, curto: "Indicação" },
  conteudo: { cor: BASE_DA_COR.pink, Icone: VideoCamera, curto: "Conteúdo" },
  fria: { cor: BASE_DA_COR.orange, Icone: Phone, curto: "Prospecção" },
} as const;

const COLUNAS = "@3xl:grid-cols-[minmax(0,1fr)_5.5rem_6rem_8.5rem_5.5rem] @3xl:gap-x-3";

/** Uma fonte: no computador, uma linha da tabela; no celular, o nome em cima e os campos em dupla. */
function LinhaDaFonte({
  nome,
  nota,
  contatos,
  qualidade,
  custo,
  mqls,
  total = false,
}: {
  nome: ReactNode;
  nota: ReactNode;
  contatos: ReactNode;
  qualidade: ReactNode;
  custo: ReactNode;
  mqls: ReactNode;
  /** A linha da soma não tem ícone: a nota alinha com o nome. */
  total?: boolean;
}) {
  const campos: Array<[string, ReactNode]> = [
    ["Contatos", contatos],
    ["São MQL", qualidade],
    ["Custo por mês", custo],
    ["MQL por mês", mqls],
  ];
  return (
    <li className={cn("grid grid-cols-1 items-center gap-3 py-4", COLUNAS)}>
      <div className="grid min-w-0 gap-1">
        {nome}
        <span className={cn("text-sm leading-snug text-muted-foreground", !total && "@3xl:pl-12")}>
          {nota}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 @3xl:contents">
        {campos.map(([rotulo, campo]) => (
          <div key={rotulo} className="grid min-w-0 gap-1">
            <span aria-hidden className="text-sm text-muted-foreground @3xl:hidden">
              {rotulo}
            </span>
            {campo}
          </div>
        ))}
      </div>
    </li>
  );
}

function Fontes({
  c,
  conta,
  simuladas,
  mudar,
}: {
  c: Caminho;
  conta: Conta;
  simuladas: RespostasDaFase0;
  mudar: Mudar;
}) {
  const chegam = c.contatosHoje ?? 0;
  const minimo = hipotese(simuladas, "X1");
  const alvo = conta.mqls ?? 0;
  const base = Math.max(alvo, conta.totalMqls, 0.1);
  const estimadas = c.origens.some((o) => !respondida(simuladas[PERGUNTA_DA_QUALIDADE[o.id]]));
  const esforco = (o: OrigemDosContatos): string => {
    if (o.id === "anuncios")
      return conta.verba > 0 && conta.verba < minimo
        ? `Abaixo de ${reaisBR(minimo)} por mês o anúncio mal aprende.`
        : c.gastoAtualCents > 0
          ? `${reaisBR(c.gastoAtualCents)} por mês já rodam: esses contatos contam em "já chegam".`
          : `${reaisBR(conta.verba)} por mês ÷ ${reaisBR(c.custoUsadoCents)} por contato.`;
    if (o.id === "conteudo")
      return o.contatos > 0
        ? "4 vídeos por mês. Chega qualificado, mas demora alguns meses."
        : "Demora a render: escreva um número quando contar com ele.";
    if (!o.porDia)
      return o.id === "fria"
        ? "Contato frio: precisa ser aquecido antes de comprar."
        : "Contato morno: já confia, mas nem sempre precisa.";
    const oQue = o.id === "fria" ? "abordagens" : "mensagens";
    return `${numeroBR(o.porDia)} ${oQue} por dia útil, com ${pctBR(o.taxa!)} virando contato.${
      o.porDia > TETO_POR_DIA ? ` Acima de ${TETO_POR_DIA} é difícil sustentar.` : ""
    }`;
  };
  return (
    <>
      <div className="grid grid-cols-2 gap-x-3 gap-y-4 @3xl:grid-cols-4 @3xl:gap-x-4">
        <Rotulado id="fonte-verba" nome="Verba por mês" nota="Em anúncios">
          <CampoDeCentavos
            id="fonte-verba"
            centavos={c.numeros.verba.valor}
            aoMudar={(K9) => mudar({ K9: K9 ?? 0 })}
            placeholder="R$ 0,00"
            className={CAMPO}
          />
        </Rotulado>
        <Rotulado
          id="fonte-custo"
          nome="Custo por contato"
          nota={
            c.numeros.custoPorContato.valor === null
              ? "Hipótese"
              : `Hoje: ${(c.numeros.custoPorContato.valor / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`
          }
        >
          <CampoDeCentavos
            id="fonte-custo"
            centavos={c.custoUsadoCents}
            aoMudar={(K21) => mudar({ K21: K21 || null })}
            className={CAMPO}
          />
        </Rotulado>
        <Rotulado nome="MQL da meta" nota="Bons, por mês">
          <Calculado forte>{conta.mqls === null ? "—" : numeroBR(conta.mqls)}</Calculado>
        </Rotulado>
        <Rotulado nome="Só com anúncio" nota="Para cobrir tudo">
          <Calculado>
            {conta.verbaSoAnuncio === null ? "—" : reaisBR(conta.verbaSoAnuncio)}
          </Calculado>
        </Rotulado>
      </div>

      <div className="rounded-2xl border px-4 sm:px-5">
        {conta.contatos !== null ? (
          <div className="border-b py-4">
            <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-full bg-secondary">
              {[
                { id: "hoje", n: conta.mqlsHoje, cor: "var(--color-muted-foreground)" },
                ...c.origens.map((o) => ({ id: o.id, n: o.mqls, cor: VISUAL[o.id].cor })),
              ]
                .filter((x) => x.n > 0)
                .map((x) => (
                  <span
                    key={x.id}
                    style={{ width: `${(100 * x.n) / base}%`, backgroundColor: x.cor }}
                  />
                ))}
            </div>
          </div>
        ) : null}
        <div
          aria-hidden
          className={cn("hidden border-b py-3 text-sm text-muted-foreground @3xl:grid", COLUNAS)}
        >
          <span>Fonte</span>
          <span>Contatos</span>
          <span>São MQL</span>
          <span>Custo por mês</span>
          <span>MQL</span>
        </div>
        <ul className="divide-y">
          <LinhaDaFonte
            nome={
              <NomeDaFonte cor="var(--color-muted-foreground)" Icone={CheckCircle}>
                Já chegam hoje
              </NomeDaFonte>
            }
            nota={
              c.contatosHoje === null
                ? "Preencha os contatos de hoje no passo 2."
                : "Sem fazer nada a mais."
            }
            contatos={<Calculado>{c.contatosHoje === null ? "—" : numeroBR(chegam)}</Calculado>}
            qualidade={
              chegam > 0 ? (
                <CampoDeNumero
                  id="qualidade-hoje"
                  rotulo="De 100 contatos que já chegam, quantos são MQL"
                  valor={c.mqlUsada}
                  casas={1}
                  teto={100}
                  sufixo="%"
                  aoMudar={(K19) => mudar({ K19: K19 || null })}
                />
              ) : (
                <Calculado>—</Calculado>
              )
            }
            custo={<Calculado>{reaisBR(c.gastoAtualCents)}</Calculado>}
            mqls={<Calculado>{numeroBR(conta.mqlsHoje, 1)}</Calculado>}
          />
          {c.origens.map((o) => (
            <LinhaDaFonte
              key={o.id}
              nome={
                <NomeDaFonte cor={VISUAL[o.id].cor} Icone={VISUAL[o.id].Icone}>
                  {o.nome}
                </NomeDaFonte>
              }
              nota={
                <>
                  {esforco(o)}
                  {o.custoCents > 0 && o.mqls > 0
                    ? ` Cada MQL sai por ${reaisBR(o.custoCents / o.mqls)}.`
                    : ""}
                  {o.definida ? (
                    <button
                      type="button"
                      onClick={() => mudar(definirOrigem(c, o.id, null))}
                      className="-my-2 ml-1 inline-flex min-h-11 items-center gap-1 px-1 font-semibold whitespace-nowrap text-primary"
                    >
                      <ArrowCounterClockwise size={16} aria-hidden />
                      Voltar à sugestão
                    </button>
                  ) : o.id !== "anuncios" && o.contatos > 0 ? (
                    <b className="font-semibold text-foreground"> Sugestão do app.</b>
                  ) : null}
                </>
              }
              contatos={
                <CampoDeNumero
                  id={`fonte-${o.id}`}
                  rotulo={`Contatos por mês de ${o.nome.toLowerCase()}`}
                  valor={o.contatos}
                  aoMudar={(v) => mudar(definirOrigem(c, o.id, v))}
                />
              }
              qualidade={
                <CampoDeNumero
                  id={`qualidade-${o.id}`}
                  rotulo={`De 100 contatos de ${o.nome.toLowerCase()}, quantos são MQL`}
                  valor={o.qualidade}
                  casas={1}
                  teto={100}
                  sufixo="%"
                  aoMudar={(v) => mudar({ [PERGUNTA_DA_QUALIDADE[o.id]]: v || null })}
                />
              }
              custo={
                o.id === "anuncios" ? (
                  <Calculado>{reaisBR(o.custoCents)}</Calculado>
                ) : (
                  <CampoDeCentavos
                    id={`custo-${o.id}`}
                    aria-label={`Custo por mês de ${o.nome.toLowerCase()}`}
                    centavos={o.custoCents || null}
                    aoMudar={(v) =>
                      mudar({
                        [PERGUNTA_DO_CUSTO[o.id as keyof typeof PERGUNTA_DO_CUSTO]]: v || null,
                      })
                    }
                    placeholder="R$ 0,00"
                    className={CAMPO}
                  />
                )
              }
              mqls={<Calculado>{numeroBR(o.mqls, 1)}</Calculado>}
            />
          ))}
          <LinhaDaFonte
            total
            nome={<span className="text-base font-bold">Total por mês</span>}
            nota={
              conta.mqls === null
                ? "Falta a meta ou o ticket para dizer quantos precisa."
                : conta.faltam > 0
                  ? `Faltam ${numeroBR(conta.faltam)} MQL para os ${numeroBR(alvo)} da meta.`
                  : `Cobre os ${numeroBR(alvo)} MQL da meta.`
            }
            contatos={<Calculado forte>{numeroBR(conta.total)}</Calculado>}
            qualidade={
              <Calculado forte>
                {conta.total > 0 ? pctBR((100 * conta.totalMqls) / conta.total) : "—"}
              </Calculado>
            }
            custo={<Calculado forte>{reaisBR(conta.custo)}</Calculado>}
            mqls={<Calculado forte>{numeroBR(conta.totalMqls, 1)}</Calculado>}
          />
        </ul>
        {estimadas ? (
          <p className="border-t py-4 text-sm leading-snug text-muted-foreground">
            A % de MQL começa com uma estimativa para cada fonte. Troque pela de cada empresa:
            anúncio com formulário que qualifica chega perto de 100%.
          </p>
        ) : null}
      </div>

      {conta.faltam > 0 ? (
        <div className="grid gap-3 rounded-2xl bg-warning-bg p-4 sm:p-5">
          <p className="text-base font-semibold text-warning-fg">
            Faltam {numeroBR(conta.faltam)} MQL por mês. Completar com:
          </p>
          <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
            {c.origens.map((o) => {
              const e = esforcoPara(c, o.id, conta.faltam);
              return (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => mudar(e.mudanca)}
                  className="grid min-h-16 content-center gap-0.5 rounded-xl border bg-card px-3 py-2 text-left hover:bg-secondary"
                >
                  <span className="text-base font-semibold">{VISUAL[o.id].curto}</span>
                  <span className="text-sm text-muted-foreground">{e.texto}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {conta.cenarios ? (
        <dl className="grid gap-3 @3xl:grid-cols-3">
          <OCenario nome="Só com o que já chega" x={conta.cenarios.hoje} mensal={c.mensal} />
          <OCenario nome="Somando a verba" x={conta.cenarios.comVerba} mensal={c.mensal} />
          <OCenario nome="Com todas as fontes" x={conta.cenarios.comTudo} mensal={c.mensal} forte />
        </dl>
      ) : null}
    </>
  );
}

function NomeDaFonte({
  cor,
  Icone,
  children,
}: {
  cor: string;
  Icone: typeof Megaphone;
  children: ReactNode;
}) {
  return (
    <span className="flex min-w-0 items-center gap-3 text-base leading-tight font-semibold">
      <span
        className="grid size-9 shrink-0 place-items-center rounded-lg text-white"
        style={{ backgroundColor: cor }}
      >
        <Icone size={18} weight="fill" aria-hidden />
      </span>
      {children}
    </span>
  );
}

const quando = (x: Cenario, mensal: boolean) =>
  x.meses === null
    ? "Não chega"
    : x.meses === 0
      ? "Já bateu"
      : mensal
        ? `Em ${mesesEmTexto(x.meses)}`
        : "Todo mês";

function OCenario({
  nome,
  x,
  mensal,
  forte = false,
}: {
  nome: string;
  x: Cenario;
  mensal: boolean;
  forte?: boolean;
}) {
  return (
    <div
      className={cn("grid gap-1 rounded-2xl border p-4", forte && "border-primary bg-accent-soft")}
    >
      <dt className="text-sm font-medium text-muted-foreground">{nome}</dt>
      <dd className={cn("text-2xl font-bold", x.meses === null && "text-warning-fg")}>
        {quando(x, mensal)}
      </dd>
      <dd className="text-sm leading-snug text-muted-foreground">
        {plural(x.clientes, "cliente novo", "clientes novos")} por mês
        {x.teto === null ? "" : `, até ${reaisBR(x.teto)}`}
      </dd>
    </div>
  );
}

// ─── a decisão ────────────────────────────────────────────────────────────────────────────────

function Decisao({
  c,
  conta,
  oficial,
  situacao,
  aoVoltar,
  aoSalvar,
}: {
  c: Caminho;
  conta: Conta;
  /** A meta oficial gravada, para comparar com a simulação. */
  oficial: Caminho | null;
  situacao: SituacaoDaConta;
  aoVoltar: () => void;
  aoSalvar: () => void;
}) {
  const p = c.plano;
  const tudo = conta.cenarios?.comTudo;
  const numeros = [
    ["Faturamento", p ? reaisBR(c.entrada.meta!) : "—", "por mês"],
    ["Prazo", tudo ? quando(tudo, c.mensal) : "—", "com todas as fontes"],
    [
      "Contatos",
      conta.contatos === null ? "—" : numeroBR(conta.contatos),
      conta.mqls === null ? "por mês" : `por mês, ${numeroBR(conta.mqls)} MQL`,
    ],
    ["Investimento", reaisBR(conta.verba), "por mês, em anúncio"],
  ];
  const daOficial = oficial?.plano ? contaDaMeta(oficial) : null;
  return (
    <div
      className="grid grid-cols-1 gap-5 p-5 text-white sm:p-8"
      style={{ backgroundImage: "linear-gradient(160deg, #17305f 0%, #0f1f41 100%)" }}
    >
      <div className="grid gap-1">
        <h3 className="text-xl font-bold sm:text-2xl">
          {situacao === "oficial" ? "A meta oficial" : "O que vira a meta oficial"}
        </h3>
        <p className="text-base leading-relaxed text-white/85">
          {!p
            ? "Falta a meta ou o ticket."
            : conta.faltam > 0
              ? `Ainda faltam ${numeroBR(conta.faltam)} MQL por mês sem fonte.`
              : conta.repor
                ? `As fontes cobrem o plano. Depois de chegar lá, bastam cerca de ${numeroBR(conta.repor.contatos)} contatos por mês para repor quem sai.`
                : "As fontes cobrem o plano."}
          {daOficial
            ? ` A oficial de hoje: ${reaisBR(oficial!.entrada.meta!)}, ${numeroBR(daOficial.contatos ?? 0)} contatos e ${reaisBR(daOficial.verba)} por mês.`
            : ""}
        </p>
      </div>
      <dl className="grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        {numeros.map(([nome, valor, nota]) => (
          <div
            key={nome}
            className="grid min-w-0 content-start gap-0.5 rounded-2xl bg-white/10 p-4"
          >
            <dt className="text-sm text-white/80">{nome}</dt>
            <dd className="text-lg leading-7 font-bold tabular-nums @xl:text-xl @3xl:text-2xl">
              {valor}
            </dd>
            <dd className="text-sm text-white/80">{nota}</dd>
          </div>
        ))}
      </dl>
      {situacao === "oficial" ? null : (
        <div className="grid grid-cols-1 gap-3 @xl:grid-cols-2">
          <button
            type="button"
            onClick={aoSalvar}
            disabled={situacao === "aberta" && !p}
            className="h-12 rounded-xl bg-white px-5 text-base font-semibold text-[#17305f] disabled:opacity-50"
          >
            Salvar como meta oficial
          </button>
          {situacao === "simulando" ? (
            <button
              type="button"
              onClick={aoVoltar}
              className="h-12 rounded-xl border border-white/40 px-5 text-base font-semibold hover:bg-white/10"
            >
              Descartar a simulação
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
