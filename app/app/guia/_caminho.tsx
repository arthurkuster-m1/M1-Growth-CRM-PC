"use client";

import { useState, type CSSProperties, type ReactNode } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useMedidoNoCrm } from "@/hooks/guia/useCaminhoDoGuia";
import {
  useSalvarHipotesesDoGuia,
  useSalvarRespostaDoGuia,
} from "@/hooks/guia/useSalvarRespostaDoGuia";
import type { EntradaDeResposta, RespostaDaTrilha } from "@/hooks/guia/useTrilhaDoGuia";
import {
  FASE_DO_FOCO,
  NADA_MEDIDO,
  PADRAO_DAS_HIPOTESES,
  calcularCaminho,
  ehReal,
  reaisBR,
  type Caminho,
  type DegrauDaPonte,
  type Foco,
  type Fonte,
  type Medida,
  type Origem,
  type SituacaoDaFonte,
} from "@/lib/guia/caminho";
import { HIPOTESES, perguntaPorId, respondida, type RespostasDaFase0 } from "@/lib/guia/onboarding";
import { NOME_DA_FASE, type FaseDaTrilha } from "@/lib/guia/trilha";
import type { PerfilGravado } from "@/lib/guia/tipos";
import { BASE_DA_COR, estiloDaEtiqueta } from "@/lib/motor/cores";
import {
  ArrowRight,
  CaretDown,
  ChartLineUp,
  Handshake,
  Megaphone,
  PencilSimple,
  Phone,
  Rocket,
  Target,
  UsersThree,
  VideoCamera,
  Warning,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { PerguntaCompleta } from "./_campo";
import { CalculadoraDoCaminho } from "./_caminho-calculadora";
import { TarefasDoGuia } from "./_tarefas";

type Cor = keyof typeof BASE_DA_COR;
type Icone = typeof Target;

const CARTAO = "rounded-3xl border bg-card p-5 shadow-sm sm:p-6";

const VISUAL_DO_FOCO: Record<Foco, { cor: Cor; icone: Icone }> = {
  validar: { cor: "purple", icone: Target },
  atendimento: { cor: "orange", icone: Phone },
  vendas: { cor: "orange", icone: Handshake },
  leads: { cor: "blue", icone: Megaphone },
  retencao: { cor: "pink", icone: UsersThree },
  escala: { cor: "green", icone: Rocket },
};

const VISUAL_DA_FONTE: Record<Fonte["id"], { cor: Cor; icone: Icone }> = {
  anuncios: { cor: "blue", icone: Megaphone },
  conhecidos: { cor: "green", icone: UsersThree },
  conteudo: { cor: "pink", icone: VideoCamera },
  fria: { cor: "orange", icone: Phone },
};

const COR_DO_DEGRAU: Record<string, Cor> = {
  hoje: "gray",
  anuncios: "blue",
  conhecidos: "green",
  fria: "orange",
  conversao: "purple",
};

const numeroBR = (n: number, casas = 0) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

/** Para onde "testar com números supostos" leva. */
const ID_DA_CALCULADORA = "calculadora-do-caminho";

/**
 * O CAMINHO, a aba principal do Guia: do estado atual ao desejado. Em cima, o foco (com o porquê) e a
 * ponte de vendas até a meta; depois, o que fazer (uma lista só, com as fases e as áreas); depois a conta,
 * as fontes, a calculadora e as hipóteses. A lógica mora em `lib/guia/caminho.ts`, `lista-unica.ts` e
 * `calculadora-do-caminho.ts`; aqui só se desenha e se edita.
 */
export function CaminhoDoGuia({
  trilha,
  erro = false,
  perfil = null,
  passosFeitos,
  onMarcar,
  faseInicial,
  aoResponder,
}: {
  trilha: RespostaDaTrilha | null;
  /** A leitura das respostas falhou (sem isto, a tela ficaria carregando para sempre). */
  erro?: boolean;
  perfil?: PerfilGravado | null;
  /** Os passos que o app já detectou como prontos. */
  passosFeitos: ReadonlySet<string>;
  onMarcar?: (itemId: string, feito: boolean) => void;
  /** Abre a lista de tarefas já nesta fase (`?fase=2`). */
  faseInicial?: FaseDaTrilha;
  /** Leva às Perguntas iniciais. */
  aoResponder: () => void;
}) {
  const medido = useMedidoNoCrm();
  const gravar = useSalvarRespostaDoGuia();
  const suporNoPlano = useSalvarHipotesesDoGuia();
  const [editando, setEditando] = useState<string | null>(null);

  if (!trilha && erro) {
    return (
      <p role="alert" className="rounded-2xl bg-warning-bg px-4 py-3 text-base text-warning-fg">
        Não foi possível ler as respostas agora. Recarregue a página em instantes.
      </p>
    );
  }
  if (!trilha || medido.isLoading)
    return <div className="h-72 animate-pulse rounded-3xl bg-secondary" aria-busy="true" />;

  const respostas = trilha.respostas;
  const respondeu = trilha.disponivel && Object.values(respostas).some(respondida);
  const caminho = respondeu ? calcularCaminho(respostas, medido.data ?? NADA_MEDIDO) : null;
  const tarefas = (
    <TarefasDoGuia
      caminho={caminho}
      trilha={trilha}
      perfil={perfil}
      passosFeitos={passosFeitos}
      onMarcar={onMarcar}
      vistaInicial={faseInicial ?? "agora"}
    />
  );
  if (!caminho)
    return (
      <div className="flex flex-col gap-5">
        {trilha.disponivel ? (
          <SemRespostas aoResponder={aoResponder} />
        ) : (
          <p role="alert" className="rounded-2xl bg-warning-bg px-4 py-3 text-base text-warning-fg">
            O banco ainda não recebeu a atualização das perguntas iniciais (migration 0708). Peça
            para aplicá-la na VPS. Até lá, as tarefas ficam só para leitura.
          </p>
        )}
        {tarefas}
      </div>
    );

  const pergunta = editando ? perguntaPorId(editando) : undefined;
  const principal = pergunta?.parteDe ? perguntaPorId(pergunta.parteDe) : pergunta;
  const salvar = (id: string, e: EntradaDeResposta) => gravar(id, e);
  const n = caminho.numeros;

  return (
    <div className="flex flex-col gap-5">
      <OFoco caminho={caminho} aoEditar={setEditando} />
      {tarefas}
      <AConta caminho={caminho} aoEditar={setEditando} />
      <AsFontes caminho={caminho} aoEditar={setEditando} />
      <div id={ID_DA_CALCULADORA} className="scroll-mt-20">
        <CalculadoraDoCaminho
          // Mudou um número do plano: a simulação recomeça dele.
          key={JSON.stringify([
            n.contatos.valor,
            n.vendas.valor,
            n.verba.valor,
            n.ticket.valor,
            n.metaMes.valor,
            caminho.conversaoUsada,
            caminho.custoUsadoCents,
          ])}
          caminho={caminho}
          aoUsarNoPlano={suporNoPlano}
        />
      </div>
      <Hipoteses respostas={respostas} salvar={salvar} />

      <Dialog open={!!principal} onOpenChange={(aberto) => !aberto && setEditando(null)}>
        <DialogContent
          onOpenAutoFocus={(e) => {
            // O campo do número em que a pessoa tocou, e não o primeiro da pergunta.
            const campo = document
              .getElementById(`f0-${editando}-r`)
              ?.parentElement?.querySelector<HTMLElement>("input:not([type=checkbox])");
            if (!campo) return;
            e.preventDefault();
            campo.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle className="text-left text-lg">Informar um número</DialogTitle>
            <DialogDescription className="text-left text-base">
              A resposta vai para as Perguntas iniciais e o caminho se refaz na hora. Se for zero,
              escreva 0: o caminho também funciona para quem está começando.
            </DialogDescription>
          </DialogHeader>
          {principal ? (
            <PerguntaCompleta p={principal} respostas={respostas} salvar={salvar} />
          ) : null}
          <button
            type="button"
            onClick={() => setEditando(null)}
            className="min-h-12 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground"
          >
            Pronto
          </button>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function SemRespostas({ aoResponder }: { aoResponder: () => void }) {
  return (
    <section className={cn(CARTAO, "grid justify-items-start gap-4 sm:p-10")}>
      <span
        className="grid size-14 place-items-center rounded-2xl"
        style={estiloDaEtiqueta("blue")}
      >
        <Target size={28} weight="duotone" aria-hidden />
      </span>
      <h2 className="max-w-xl text-2xl font-bold tracking-tight text-balance sm:text-3xl">
        Responda as perguntas iniciais e o caminho aparece aqui
      </h2>
      <p className="max-w-xl text-base text-muted-foreground">
        O Guia compara onde a empresa está com aonde quer chegar, aponta o gargalo e já separa as
        tarefas. Serve também para quem ainda não vende: responda 0 onde for zero.
      </p>
      <button
        type="button"
        onClick={aoResponder}
        className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground"
      >
        Responder agora
        <ArrowRight size={18} aria-hidden />
      </button>
    </section>
  );
}

// ─── o foco e a ponte até a meta ──────────────────────────────────────────────────────────────

function OFoco({ caminho: c, aoEditar }: { caminho: Caminho; aoEditar: (id: string) => void }) {
  const v = VISUAL_DO_FOCO[c.foco];
  const Icone = v.icone;
  const fase = FASE_DO_FOCO[c.foco];
  return (
    <section
      aria-label="Foco agora"
      className="overflow-hidden rounded-3xl border bg-card shadow-sm"
      style={{
        backgroundImage: `radial-gradient(120% 140% at 0% 0%, color-mix(in srgb, ${BASE_DA_COR[v.cor]} 16%, transparent) 0%, transparent 58%)`,
      }}
    >
      <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className="flex flex-col gap-4 p-5 sm:p-8">
          <div className="flex items-center gap-3">
            <span
              className="grid size-12 shrink-0 place-items-center rounded-2xl text-white shadow-sm"
              style={{ backgroundColor: BASE_DA_COR[v.cor] }}
            >
              <Icone size={26} weight="fill" aria-hidden />
            </span>
            <span className="grid text-sm leading-tight">
              <span className="font-semibold">Foco agora</span>
              <span className="text-muted-foreground">
                Fase {fase} · {NOME_DA_FASE[fase]}
              </span>
            </span>
          </div>
          <h2 className="text-3xl leading-[1.08] font-bold tracking-tight text-balance sm:text-4xl">
            {c.titulo}
          </h2>
          <p className="max-w-prose text-base leading-relaxed text-muted-foreground sm:text-lg sm:leading-relaxed">
            {c.motivo}
          </p>
          {c.divergencia ? <Aviso>{c.divergencia}</Aviso> : null}
          {c.naoFecha ? (
            <Aviso>
              <b>A conta ainda não fecha:</b> faltam {numeroBR(c.naoFecha.faltam)} vendas por mês
              sem fonte. Dá para investir {reaisBR(c.naoFecha.verbaCents)} por mês em anúncio
              {c.naoFecha.conversao !== null && c.naoFecha.conversao > c.conversaoUsada
                ? `, subir a conversão para ${c.naoFecha.conversao}%`
                : ""}{" "}
              ou alongar a meta.
            </Aviso>
          ) : null}
          {c.prejuizo ? (
            <Aviso>
              <b>Cuidado com a margem:</b> cada cliente de anúncio custa cerca de{" "}
              {reaisBR(c.prejuizo.custoCents)} e deixa {reaisBR(c.prejuizo.sobraCents)}. Melhore a
              conversão ou o ticket antes de aumentar a verba.
            </Aviso>
          ) : null}
        </div>
        <div className="grid content-center border-t p-5 sm:p-8 lg:border-t-0 lg:border-l">
          {c.foco === "validar" ? (
            <PassosDaValidacao depois={c.depois} />
          ) : c.ponte.length > 0 ? (
            <Ponte degraus={c.ponte} alvo={c.alvo!} />
          ) : (
            <SemMeta caminho={c} aoEditar={aoEditar} />
          )}
        </div>
      </div>
    </section>
  );
}

function Aviso({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-3 rounded-2xl bg-warning-bg px-4 py-3 text-base leading-snug text-warning-fg">
      <Warning size={20} className="mt-0.5 shrink-0" weight="fill" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/** A escada de vendas: cada fonte continua de onde a anterior parou, até a meta. */
function Ponte({ degraus, alvo }: { degraus: DegrauDaPonte[]; alvo: number }) {
  const hoje = degraus[0]!.vendas;
  const maximo = Math.max(alvo, hoje, 1);
  // Onde cada degrau começa: a soma dos que vieram antes.
  const inicios = degraus.map((_, i) => degraus.slice(0, i).reduce((a, d) => a + d.vendas, 0));
  const passou = hoje >= alvo;
  return (
    <figure className="m-0 grid gap-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <span className="text-lg font-semibold">De hoje até a meta</span>
        <span className="text-sm text-muted-foreground">vendas por mês</span>
      </figcaption>
      <ol className="grid gap-2.5">
        {degraus.map((d, i) => (
          <LinhaDaPonte
            key={d.id}
            nome={d.nome}
            valor={`${d.tipo === "hoje" ? "" : "+"}${numeroBR(d.vendas)}`}
            esquerda={(100 * inicios[i]!) / maximo}
            largura={(100 * d.vendas) / maximo}
            estilo={
              d.tipo === "falta"
                ? {
                    backgroundImage:
                      "repeating-linear-gradient(135deg, var(--color-warning) 0 6px, transparent 6px 12px)",
                    border: "1.5px solid var(--color-warning)",
                  }
                : { backgroundColor: BASE_DA_COR[COR_DO_DEGRAU[d.id] ?? "blue"] }
            }
          />
        ))}
        <LinhaDaPonte
          nome="Meta"
          valor={numeroBR(alvo)}
          esquerda={0}
          largura={(100 * alvo) / maximo}
          estilo={{ backgroundColor: "var(--color-text)" }}
          forte
        />
      </ol>
      {passou ? (
        <p className="text-base text-success-fg">A empresa já passou da meta de hoje.</p>
      ) : null}
    </figure>
  );
}

function LinhaDaPonte({
  nome,
  valor,
  esquerda,
  largura,
  estilo,
  forte = false,
}: {
  nome: string;
  valor: string;
  esquerda: number;
  largura: number;
  estilo: CSSProperties;
  forte?: boolean;
}) {
  // O número fica depois da barra; quando a barra encosta no fim, fica antes dela.
  const fim = esquerda + largura;
  const antes = fim > 82 && esquerda > 18;
  const dentro = fim > 82 && !antes;
  return (
    <li className="grid grid-cols-[6.75rem_minmax(0,1fr)] items-center gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <span className={cn("text-base leading-tight", forte ? "font-bold" : "font-medium")}>
        {nome}
      </span>
      <span className="relative h-10 rounded-xl bg-secondary/70">
        <span
          className="absolute inset-y-0 rounded-xl"
          style={{ left: `${esquerda}%`, width: `max(${largura}%, 6px)`, ...estilo }}
        />
        <span
          className={cn(
            "absolute inset-y-0 flex items-center px-2.5 text-lg font-bold tabular-nums",
            dentro && "text-card",
          )}
          style={
            antes
              ? { right: `${100 - esquerda}%` }
              : dentro
                ? { right: `${100 - fim}%` }
                : { left: `${fim}%` }
          }
        >
          {valor}
        </span>
      </span>
    </li>
  );
}

function PassosDaValidacao({ depois }: { depois: Caminho["depois"] }) {
  const passos = [
    ["Oferta em uma frase", "Para quem, que resultado e por quanto."],
    ["Dez conversas", "Com gente que tem o problema de verdade."],
    ["Primeiras vendas", "Quem paga é que valida, não quem elogia."],
    ["Aí sim, anúncio", "Com a oferta provada, a verba rende."],
  ];
  return (
    <div className="grid gap-4">
      <ol className="grid gap-0">
        {passos.map(([titulo, texto], i) => (
          <li key={titulo} className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-4">
            <span className="flex flex-col items-center">
              <span
                className="grid size-10 place-items-center rounded-full text-base font-bold"
                style={
                  i === passos.length - 1
                    ? estiloDaEtiqueta("gray")
                    : { backgroundColor: BASE_DA_COR.purple, color: "#fff" }
                }
              >
                {i + 1}
              </span>
              {i < passos.length - 1 ? <span className="w-0.5 flex-1 bg-border" /> : null}
            </span>
            <span className={i < passos.length - 1 ? "pb-6" : undefined}>
              <span className="block text-lg leading-10 font-semibold">{titulo}</span>
              <span className="block text-base text-muted-foreground">{texto}</span>
            </span>
          </li>
        ))}
      </ol>
      {depois ? (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-base leading-snug">
          <b>Depois disso, a meta pede por mês:</b> {numeroBR(depois.vendas)}{" "}
          {depois.vendas === 1 ? "venda" : "vendas"}, de cerca de {numeroBR(depois.contatos)}{" "}
          contatos. Só com anúncio, seriam uns {reaisBR(depois.verbaCents)}.
        </p>
      ) : null}
    </div>
  );
}

function SemMeta({ caminho: c, aoEditar }: { caminho: Caminho; aoEditar: (id: string) => void }) {
  const semMeta = !c.numeros.metaMes.valor;
  return (
    <div className="grid h-full content-center justify-items-start gap-3">
      <h3 className="text-xl font-bold text-balance">
        {semMeta ? "Aonde a empresa quer chegar?" : "Quanto cada cliente gasta?"}
      </h3>
      <p className="max-w-prose text-base text-muted-foreground">
        {semMeta
          ? "Com a meta de 90 dias, o app mostra quantas vendas e contatos faltam por mês, e de onde cada um vem."
          : "Com o ticket médio, a meta vira número de vendas e o app mostra de onde cada uma vem."}
      </p>
      <button
        type="button"
        onClick={() => aoEditar(semMeta ? "K5" : "G6")}
        className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground"
      >
        {semMeta ? "Informar a meta" : "Informar o ticket"}
        <ArrowRight size={18} aria-hidden />
      </button>
      <a
        href={`#${ID_DA_CALCULADORA}`}
        className="inline-flex min-h-11 items-center text-base font-medium text-primary underline-offset-4 hover:underline"
      >
        Ainda não sabem? Teste com números supostos
      </a>
    </div>
  );
}

// ─── a conta ──────────────────────────────────────────────────────────────────────────────────

const ORIGEM: Record<Exclude<Origem, "falta">, string> = {
  respondido: "Informado pela empresa",
  calculado: "Calculado das respostas",
  crm: "Medido no CRM, 30 dias",
  hipotese: "Hipótese",
};

function AConta({ caminho: c, aoEditar }: { caminho: Caminho; aoEditar: (id: string) => void }) {
  const n = c.numeros;
  const [verFalta, setVerFalta] = useState(true);
  const receita: Medida =
    // Zero venda é zero de faturamento, com ou sem ticket.
    n.vendas.valor === 0 || (n.vendas.valor !== null && n.ticket.valor)
      ? {
          valor: Math.round(n.vendas.valor * (n.ticket.valor ?? 0)),
          origem: n.vendas.valor > 0 && !ehReal(n.ticket) ? "hipotese" : "calculado",
        }
      : { valor: null, origem: "falta" };
  // Sem a medida, aparece o número que a conta está usando, dito como hipótese.
  const conversao: Medida =
    n.conversao.valor === null ? { valor: c.conversaoUsada, origem: "hipotese" } : n.conversao;
  const partes: Array<{
    nome: string;
    medida: Medida;
    meta: number | null;
    formato: (v: number) => string;
    pergunta: string | null;
    sinal: string;
    semMeta?: string;
  }> = [
    {
      nome: "Contatos",
      medida: n.contatos,
      meta: c.contatosNecessarios,
      formato: (v) => numeroBR(v),
      pergunta: "K10",
      sinal: "×",
    },
    {
      nome: "Conversão",
      medida: conversao,
      // Suposta, ela não tem meta: seria comparar a hipótese com ela mesma.
      meta: c.alvo === null || conversao.origem === "hipotese" ? null : c.conversaoUsada,
      semMeta: conversao.origem === "hipotese" ? "Vale até medir" : undefined,
      formato: (v) => `${numeroBR(v, 1)}%`,
      pergunta: "K6",
      sinal: "=",
    },
    {
      nome: "Vendas",
      medida: n.vendas,
      meta: c.alvo,
      formato: (v) => numeroBR(v),
      pergunta: "G0c",
      sinal: "×",
    },
    {
      nome: "Ticket médio",
      medida: n.ticket,
      meta: ehReal(n.ticket) ? n.ticket.valor : null,
      semMeta: "Entra direto na conta",
      formato: reaisBR,
      pergunta: "G6",
      sinal: "=",
    },
    {
      nome: "Faturamento por mês",
      medida: receita,
      meta: n.metaMes.valor,
      formato: reaisBR,
      pergunta: null,
      sinal: "",
    },
  ];
  const falta = c.faltaMedir;
  return (
    <section aria-label="A conta" className={cn(CARTAO, "grid gap-5")}>
      <div className="grid gap-1">
        <h2 className="text-xl font-bold tracking-tight sm:text-2xl">É só uma questão de conta</h2>
        <p className="text-base text-muted-foreground">
          O mês de hoje, multiplicado. Mexa em um número e o resultado muda.
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-[repeat(4,minmax(0,1fr)_1.25rem)_minmax(0,1.25fr)] lg:gap-1.5">
        {partes.flatMap((p, i) => [
          <li
            key={p.nome}
            className={cn("grid", i === partes.length - 1 && "col-span-2 lg:col-span-1")}
          >
            <NumeroDaConta {...p} aoEditar={aoEditar} final={i === partes.length - 1} />
          </li>,
          p.sinal ? (
            <li
              key={`${p.nome}-sinal`}
              aria-hidden
              className="hidden place-items-center text-2xl font-bold text-muted-foreground lg:grid"
            >
              {p.sinal}
            </li>
          ) : null,
        ])}
      </ul>

      {falta.length > 0 ? (
        <div className="grid gap-4 rounded-2xl bg-warning-bg p-4 sm:p-5">
          <button
            type="button"
            aria-expanded={verFalta}
            onClick={() => setVerFalta((x) => !x)}
            className="flex min-h-11 items-start justify-between gap-3 text-left"
          >
            <span className="grid gap-1">
              <span className="text-lg leading-snug font-bold">
                {c.foco === "validar"
                  ? falta.length === 1
                    ? "Falta combinar 1 número"
                    : `Falta combinar ${falta.length} números`
                  : falta.length === 1
                    ? "A empresa não sabe 1 número"
                    : `A empresa não sabe ${falta.length} números`}
              </span>
              <span className="text-base text-muted-foreground">
                {c.usaHipotese ? <>{hipotesesEmUso(c)} </> : null}
                {c.foco === "validar"
                  ? "Quem ainda não vende não tem o que medir: bastam a meta e o ticket."
                  : c.usaHipotese
                    ? "Medindo, vira certeza."
                    : "Com eles, dá para provar o que cada melhoria rende."}
              </span>
            </span>
            <CaretDown
              size={20}
              aria-hidden
              className={cn("mt-1 shrink-0 transition-transform", verFalta && "rotate-180")}
            />
          </button>
          {verFalta ? (
            <ul className="grid gap-2.5 md:grid-cols-2">
              {falta.map((x) => (
                <li
                  key={x.pergunta}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-card p-4"
                >
                  <span className="grid gap-0.5">
                    <span className="text-base font-semibold">{x.nome}</span>
                    <span className="text-sm leading-snug text-muted-foreground">{x.porque}</span>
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
      ) : null}
    </section>
  );
}

/** "Por isso o plano usa hipótese: 10% de conversão e R$ 25 por contato." */
function hipotesesEmUso(c: Caminho): string {
  const n = c.numeros;
  const usa = [
    n.metaMes.origem === "hipotese" ? `meta de ${reaisBR(n.metaMes.valor!)} por mês` : null,
    n.ticket.origem === "hipotese" ? `ticket de ${reaisBR(n.ticket.valor!)}` : null,
    n.conversao.valor ? null : `${numeroBR(c.conversaoUsada, 1)}% de conversão`,
    ehReal(n.custoPorContato) ? null : `${reaisBR(c.custoUsadoCents)} por contato`,
  ].filter((x): x is string => x !== null);
  const fim = usa.pop();
  return `Por enquanto o plano supõe ${usa.length > 0 ? `${usa.join(", ")} e ` : ""}${fim}.`;
}

function NumeroDaConta({
  nome,
  medida,
  meta,
  formato,
  pergunta,
  semMeta = "Sem meta ainda",
  aoEditar,
  final,
}: {
  nome: string;
  medida: Medida;
  meta: number | null;
  formato: (v: number) => string;
  pergunta: string | null;
  semMeta?: string;
  aoEditar: (id: string) => void;
  final: boolean;
}) {
  const v = medida.valor;
  const pct = v !== null && meta ? Math.min(100, (100 * v) / meta) : 0;
  const suposto = medida.origem === "hipotese";
  const chegou = v !== null && meta !== null && v >= meta && !suposto;
  const miolo = (
    <>
      <span className="flex items-center justify-between gap-2 text-sm font-medium text-muted-foreground">
        {nome}
        {pergunta ? (
          <PencilSimple
            size={16}
            aria-hidden
            className="shrink-0 opacity-50 group-hover:opacity-100"
          />
        ) : null}
      </span>
      <span className="text-2xl leading-tight font-bold tracking-tight tabular-nums sm:text-[1.75rem]">
        {v === null ? (
          <span className="text-warning-fg">Não mede</span>
        ) : suposto ? (
          <span className="text-muted-foreground">{formato(v)}</span>
        ) : (
          formato(v)
        )}
      </span>
      <span className="mt-auto grid gap-1.5 pt-1">
        <span className="h-1.5 overflow-hidden rounded-full bg-card">
          <span
            className={cn("block h-full rounded-full", chegou ? "bg-success" : "bg-primary")}
            style={{ width: `${pct}%` }}
          />
        </span>
        <span className="text-sm leading-snug">
          {meta === null ? (
            <span className="text-muted-foreground">{semMeta}</span>
          ) : (
            <>
              Meta <b className="tabular-nums">{formato(meta)}</b>
            </>
          )}
        </span>
        <span className="text-sm leading-snug text-muted-foreground">
          {medida.origem !== "falta"
            ? suposto && pergunta
              ? "Hipótese: toque para informar"
              : ORIGEM[medida.origem]
            : pergunta
              ? "Toque para informar"
              : "Sai dos outros números"}
        </span>
      </span>
    </>
  );
  const classe = cn(
    "group flex h-full min-w-0 flex-col gap-1.5 rounded-2xl p-4 text-left",
    (v === null || suposto) && pergunta
      ? "border-2 border-dashed border-warning/50"
      : "bg-secondary",
    final && "bg-accent-soft",
  );
  return pergunta ? (
    <button
      type="button"
      onClick={() => aoEditar(pergunta)}
      aria-label={`${nome}: ${v === null ? "não medido" : formato(v)}${suposto ? ", hipótese" : ""}. Alterar`}
      className={cn(classe, "transition-shadow hover:shadow-md")}
    >
      {miolo}
    </button>
  ) : (
    <div className={classe}>{miolo}</div>
  );
}

// ─── as fontes ────────────────────────────────────────────────────────────────────────────────

const SITUACAO: Record<SituacaoDaFonte, string> = {
  ligar: "Ligar agora",
  manter: "Manter",
  espera: "Espera",
};

const TITULO_DAS_FONTES: Record<Foco, string> = {
  validar: "Por enquanto, só conversas",
  atendimento: "Sem comprar mais contato por enquanto",
  vendas: "Sem comprar mais contato por enquanto",
  leads: "De onde vêm os contatos que faltam",
  retencao: "A força vai para quem já comprou",
  escala: "O que aumentar primeiro",
};

function AsFontes({ caminho: c, aoEditar }: { caminho: Caminho; aoEditar: (id: string) => void }) {
  const verba = c.numeros.verba.valor;
  const ordem: SituacaoDaFonte[] = ["ligar", "manter", "espera"];
  const fontes = [...c.fontes].sort(
    (a, b) => ordem.indexOf(a.situacao) - ordem.indexOf(b.situacao),
  );
  return (
    <section aria-label="As fontes de contato" className={cn(CARTAO, "grid gap-5")}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-xl font-bold tracking-tight text-balance sm:text-2xl">
          {TITULO_DAS_FONTES[c.foco]}
        </h2>
        <button
          type="button"
          onClick={() => aoEditar("K9")}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 text-base font-medium hover:bg-secondary"
        >
          Verba: <b>{verba === null ? "não informada" : `${reaisBR(verba)} por mês`}</b>
          <PencilSimple size={16} aria-hidden />
        </button>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {fontes.map((f) => {
          const v = VISUAL_DA_FONTE[f.id];
          const Icone = v.icone;
          const ligada = f.situacao === "ligar";
          const espera = f.situacao === "espera";
          return (
            <li
              key={f.id}
              className={cn(
                "flex flex-col gap-3 rounded-2xl p-5",
                espera && "border border-dashed",
                f.situacao === "manter" && "bg-secondary",
              )}
              style={
                ligada
                  ? {
                      backgroundColor: `color-mix(in oklab, ${BASE_DA_COR[v.cor]} 13%, var(--color-surface))`,
                    }
                  : undefined
              }
            >
              <span className="flex items-center justify-between gap-2">
                <span
                  className="grid size-11 place-items-center rounded-xl"
                  style={
                    ligada
                      ? { backgroundColor: BASE_DA_COR[v.cor], color: "#fff" }
                      : estiloDaEtiqueta("gray")
                  }
                >
                  <Icone size={22} weight={ligada ? "fill" : "regular"} aria-hidden />
                </span>
                <span
                  className="rounded-full px-3 py-1 text-sm font-semibold"
                  style={
                    ligada ? { backgroundColor: "var(--color-surface)" } : estiloDaEtiqueta("gray")
                  }
                >
                  {SITUACAO[f.situacao]}
                </span>
              </span>
              <span className="grid gap-1">
                <h3 className="text-base font-medium text-muted-foreground">{f.nome}</h3>
                <span
                  className={cn(
                    "leading-tight font-bold tracking-tight text-balance",
                    espera ? "text-lg" : "text-2xl",
                  )}
                >
                  {f.dose}
                </span>
              </span>
              <p className="text-base leading-snug text-muted-foreground">{f.porque}</p>
              {f.contatos ? (
                <p className="mt-auto flex items-center gap-2 border-t border-border/70 pt-3 text-base">
                  <ChartLineUp size={18} aria-hidden />
                  <span>
                    cerca de <b>{numeroBR(f.contatos)}</b> contatos por mês
                  </span>
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ─── as hipóteses ─────────────────────────────────────────────────────────────────────────────

function Hipoteses({
  respostas,
  salvar,
}: {
  respostas: RespostasDaFase0;
  salvar: (id: string, e: EntradaDeResposta) => void;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <section aria-label="Hipóteses" className="rounded-3xl border bg-card shadow-sm">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((x) => !x)}
        className="flex min-h-14 w-full items-center justify-between gap-3 p-5 text-left sm:px-6"
      >
        <span className="grid gap-0.5">
          <span className="text-lg font-semibold">Hipóteses da conta</span>
          <span className="text-base text-muted-foreground">
            Os números que o app usa quando a empresa não mede. Ajuste para este cliente.
          </span>
        </span>
        <CaretDown
          size={20}
          aria-hidden
          className={cn("shrink-0 transition-transform", aberto && "rotate-180")}
        />
      </button>
      {aberto ? (
        <div className="grid gap-6 border-t p-5 sm:grid-cols-2 sm:p-6 xl:grid-cols-3">
          {HIPOTESES.map((p) => (
            <PerguntaCompleta
              key={p.id}
              p={p}
              respostas={
                respondida(respostas[p.id])
                  ? respostas
                  : p.id in PADRAO_DAS_HIPOTESES
                    ? { ...respostas, [p.id]: { valor: PADRAO_DAS_HIPOTESES[p.id] } }
                    : respostas
              }
              salvar={salvar}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}
