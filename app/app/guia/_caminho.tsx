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
  useSalvarPlanoDoGuia,
  useSalvarRespostaDoGuia,
} from "@/hooks/guia/useSalvarRespostaDoGuia";
import type { EntradaDeResposta, RespostaDaTrilha } from "@/hooks/guia/useTrilhaDoGuia";
import {
  FASE_DO_FOCO,
  NADA_MEDIDO,
  PADRAO_DAS_HIPOTESES,
  calcularCaminho,
  reaisBR,
  type Caminho,
  type DegrauDaPonte,
  type Foco,
} from "@/lib/guia/caminho";
import { linhaDoTempo, porqueDoPrazo, tituloDoPrazo } from "@/lib/guia/calculadora-do-caminho";
import { HIPOTESES, perguntaPorId, respondida, type RespostasDaFase0 } from "@/lib/guia/onboarding";
import { planoDasRespostas } from "@/lib/guia/plano-editado";
import { ehDoPreparo } from "@/lib/guia/preparo";
import { semanaDaEmpresa } from "@/lib/guia/semana";
import { NOME_DA_FASE, type FaseDaTrilha, type MotorId } from "@/lib/guia/trilha";
import type { PerfilGravado } from "@/lib/guia/tipos";
import { BASE_DA_COR, estiloDaEtiqueta } from "@/lib/motor/cores";
import {
  ArrowRight,
  CaretDown,
  Clock,
  Handshake,
  Megaphone,
  PencilSimple,
  Phone,
  Rocket,
  Target,
  UsersThree,
  Warning,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { PerguntaCompleta } from "./_campo";
import { ContaDaMeta } from "./_caminho-calculadora";
import { OQueOCrmMostra } from "./_caminho-crm";
import { EditarFoco } from "./_editar-plano";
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

const COR_DO_DEGRAU: Record<string, Cor> = {
  hoje: "gray",
  anuncios: "blue",
  conhecidos: "green",
  fria: "orange",
  conteudo: "pink",
  conversao: "purple",
};

const numeroBR = (n: number, casas = 0) =>
  n.toLocaleString("pt-BR", { maximumFractionDigits: casas });

/** Para onde "Mudar a meta" leva. */
const ID_DA_CONTA = "conta-da-meta";

/**
 * O CAMINHO, a aba principal do Guia: do estado atual ao desejado. Em cima, o foco (com o porquê) e a
 * ponte de vendas até a meta; depois, o que fazer (o foco da semana, as tarefas menores e as fases); o que o
 * CRM mostra; a conta da meta (uma calculadora só) e as taxas das fontes. A lógica mora em
 * `lib/guia/caminho.ts`, `semana.ts`, `lista-unica.ts` e `calculadora-do-caminho.ts`; aqui só se desenha.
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
  const salvarPlano = useSalvarPlanoDoGuia();
  const [editando, setEditando] = useState<string | null>(null);
  const [editandoFoco, setEditandoFoco] = useState(false);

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
      aoSalvarPlano={salvarPlano}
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
  const etapa = semanaDaEmpresa({
    respostas,
    feitas: trilha.feitas,
    passosFeitos,
    tarefas: trilha.tarefas,
    motores: trilha.motores.map((m) => m.motorId as MotorId),
    medido: medido.data ?? NADA_MEDIDO,
  })?.semana.foco;
  return (
    <div className="flex flex-col gap-5">
      <OFoco
        caminho={caminho}
        antes={etapa && ehDoPreparo(etapa.id) ? etapa.titulo : null}
        aoEditar={setEditando}
        aoEditarFoco={() => setEditandoFoco(true)}
      />
      {tarefas}
      <OQueOCrmMostra caminho={caminho} aoMudarPrazo={(meses) => gravar("K29", { valor: meses })} />
      <div id={ID_DA_CONTA} className="scroll-mt-20">
        <ContaDaMeta
          respostas={respostas}
          medido={medido.data ?? NADA_MEDIDO}
          aoSalvar={suporNoPlano}
        />
      </div>
      <Hipoteses respostas={respostas} salvar={salvar} />

      {editandoFoco ? (
        <EditarFoco
          caminho={caminho}
          plano={planoDasRespostas(respostas)}
          aoSalvar={salvarPlano}
          aoFechar={() => setEditandoFoco(false)}
        />
      ) : null}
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

function OFoco({
  caminho: c,
  antes,
  aoEditar,
  aoEditarFoco,
}: {
  caminho: Caminho;
  /** A etapa do preparo que ainda falta: vem antes deste foco. */
  antes: string | null;
  aoEditar: (id: string) => void;
  aoEditarFoco: () => void;
}) {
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
            <span className="grid flex-1 text-sm leading-tight">
              <span className="font-semibold">Foco agora</span>
              <span className="text-muted-foreground">
                Fase {fase} · {NOME_DA_FASE[fase]}
              </span>
            </span>
            <button
              type="button"
              aria-label="Editar o foco agora"
              onClick={aoEditarFoco}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border bg-card px-4 text-base font-semibold hover:bg-secondary"
            >
              <PencilSimple size={18} aria-hidden />
              Editar
            </button>
          </div>
          <h2 className="text-3xl leading-[1.08] font-bold tracking-tight text-balance sm:text-4xl">
            {c.titulo}
          </h2>
          <p className="max-w-prose text-base leading-relaxed text-muted-foreground sm:text-lg sm:leading-relaxed">
            {c.motivo}
          </p>
          {antes ? (
            <p className="flex gap-3 rounded-2xl bg-secondary px-4 py-3 text-base leading-snug">
              <Target size={20} className="mt-0.5 shrink-0" aria-hidden />
              <span>
                <b>Antes disso, nesta semana:</b> {antes.charAt(0).toLowerCase() + antes.slice(1)}.
              </span>
            </p>
          ) : null}
          <ResumoDaMeta caminho={c} />
          {/* Sem onboarding e sem oferta, ainda não é hora de captar. */}
          {antes || c.foco === "validar" ? null : <CaptarAgora caminho={c} />}
          {c.divergencia ? <Aviso>{c.divergencia}</Aviso> : null}
          {c.naoFecha ? (
            <Aviso>
              <b>A conta ainda não fecha:</b> faltam {numeroBR(c.naoFecha.faltam)} vendas por mês
              sem fonte. Dá para investir {reaisBR(c.naoFecha.verbaCents)} por mês em anúncio
              {c.naoFecha.fechamento !== null && c.naoFecha.fechamento > c.fechamentoUsado
                ? `, fechar ${c.naoFecha.fechamento}% dos contatos bons`
                : ""}{" "}
              ou receber menos clientes por mês, com um prazo maior.
            </Aviso>
          ) : null}
          {c.plano && c.plano.teto !== null ? (
            <Aviso>
              <b>{tituloDoPrazo(c.plano)}.</b> {porqueDoPrazo(c.plano, c.ticketUsado)}
            </Aviso>
          ) : null}
          {c.prejuizo ? (
            <Aviso>
              <b>Cuidado com a margem:</b> cada cliente de anúncio custa cerca de{" "}
              {reaisBR(c.prejuizo.custoCents)} e deixa {reaisBR(c.prejuizo.sobraCents)} de lucro.
              Melhore a conversão ou o ticket antes de aumentar a verba.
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

/** A meta combinada e o prazo, com a porta para mudar. */
function ResumoDaMeta({ caminho: c }: { caminho: Caminho }) {
  if (!c.plano) return null;
  const p = c.plano;
  return (
    <a
      href={`#${ID_DA_CONTA}`}
      className="flex min-h-14 items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3 hover:bg-secondary"
    >
      <span className="grid gap-0.5">
        <span className="text-base font-semibold">
          Meta: {reaisBR(c.numeros.metaMes.valor!)} por mês
        </span>
        <span className="text-sm text-muted-foreground">
          {tituloDoPrazo(p)}
          {p.meses === 0
            ? ""
            : `, com ${numeroBR(p.porMes)} ${p.porMes === 1 ? "cliente novo" : "clientes novos"} por mês`}
        </span>
      </span>
      <span className="inline-flex shrink-0 items-center gap-1.5 text-base font-semibold text-primary">
        Mudar
        <PencilSimple size={16} aria-hidden />
      </span>
    </a>
  );
}

/** Quando a venda demora, o contato de hoje é a venda de depois. */
function CaptarAgora({ caminho: c }: { caminho: Caminho }) {
  const l = linhaDoTempo(c, new Date());
  if (!l || l.dias < 7) return null;
  return (
    <p className="flex gap-3 rounded-2xl bg-secondary px-4 py-3 text-base leading-snug">
      <Clock size={20} className="mt-0.5 shrink-0" aria-hidden />
      <span>
        <b>A venda demora cerca de {numeroBR(l.dias)} dias.</b> Quem chegar hoje compra por volta de{" "}
        {l.primeiras.toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}: captar é para
        agora.
      </span>
    </p>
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
        <span className="text-sm text-muted-foreground">clientes novos por mês</span>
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
        <p className="text-base text-success-fg">Já entram os clientes que o plano pede por mês.</p>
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
    ["Onboarding", "Informações, acessos e conta de anúncios."],
    ["Gargalos e estudos", "O problema, o cliente e o mercado."],
    ["Oferta criada", "Para quem, que resultado, por quanto e quais produtos."],
    ["Dez conversas", "Quem paga é que valida, não quem elogia."],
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
          {depois.vendas === 1 ? "cliente novo" : "clientes novos"}, de cerca de{" "}
          {numeroBR(depois.contatos)} contatos. Só com anúncio, seriam uns{" "}
          {reaisBR(depois.verbaCents)}.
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
          ? "Com a meta por mês e quantos clientes novos dá para receber, o app calcula o prazo e quantos contatos faltam."
          : "Com o ticket médio, a meta vira número de vendas e o app mostra de onde cada uma vem."}
      </p>
      <button
        type="button"
        onClick={() => aoEditar(semMeta ? "K11" : "G6")}
        className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground"
      >
        {semMeta ? "Informar a meta" : "Informar o ticket"}
        <ArrowRight size={18} aria-hidden />
      </button>
      <a
        href={`#${ID_DA_CONTA}`}
        className="inline-flex min-h-11 items-center text-base font-medium text-primary underline-offset-4 hover:underline"
      >
        Ainda não sabem? Teste com números supostos
      </a>
    </div>
  );
}

/** As outras hipóteses se definem na própria conta da meta. */
const TAXAS_DAS_FONTES = HIPOTESES.filter((p) => ["X1", "X5", "X6", "X10", "X11"].includes(p.id));

// ─── as taxas ─────────────────────────────────────────────────────────────────────────────

function Hipoteses({
  respostas,
  salvar,
}: {
  respostas: RespostasDaFase0;
  salvar: (id: string, e: EntradaDeResposta) => void;
}) {
  const [aberto, setAberto] = useState(false);
  return (
    <section aria-label="Taxas das fontes" className="rounded-3xl border bg-card shadow-sm">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((x) => !x)}
        className="flex min-h-14 w-full items-center justify-between gap-3 p-5 text-left sm:px-6"
      >
        <span className="grid gap-0.5">
          <span className="text-lg font-semibold">Taxas das fontes</span>
          <span className="text-base text-muted-foreground">
            Quantas mensagens viram contato, quantos parados voltam e a verba mínima de anúncio.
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
          {TAXAS_DAS_FONTES.map((p) => (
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
