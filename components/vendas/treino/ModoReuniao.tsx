"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { useActiveOrgSeguro } from "@/hooks/auth/AuthProvider";
import { useApresentacao, useJanelaDoCliente } from "@/hooks/vendas/useApresentacao";
import { useLicoes } from "@/hooks/vendas/useTreinoDeVendas";
import { roleAtLeast } from "@/lib/auth/types";
import { copyToClipboard } from "@/lib/clipboard";
import { linkDoWhatsapp } from "@/lib/leads/mensagem-de-prospeccao";
import {
  ArrowRight,
  CaretDown,
  CaretLeft,
  Check,
  ChatCircle,
  Copy,
  Microphone,
  Phone,
  Play,
  VideoCamera,
  WhatsappLogo,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { slideDaEtapa } from "@/lib/vendas/apresentacao";
import { comNome, lerAndamento, tecnicasDaEtapa, type Andamento } from "@/lib/vendas/reuniao";
import type { EtapaDoRoteiro } from "@/lib/vendas/roteiro";
import { tecnicasEmVigor } from "@/lib/vendas/tecnicas";

import {
  AbrirApresentacao,
  SlidesDoGuia,
  type ControleDosSlides,
} from "../apresentacao/SlidesDoGuia";
import { PRIMARIO, SECUNDARIO } from "./pecas";
import { JanelaNaHora, useAjudaDeVendas } from "./RespostaNaHora";
import { TecnicasRapidas } from "./TecnicasRapidas";

/** "Ver como fica", no tipo de agendamento: não é uma reunião, e nada do andamento fica guardado. */
const PREVIA = "previa";
const chave = (id: string) => `vendas:reuniao:${id}`;
function guardado(id: string, total: number): Andamento | null {
  if (id === PREVIA) return null;
  try {
    return lerAndamento(localStorage.getItem(chave(id)), total, Date.now());
  } catch {
    return null;
  }
}
function guardar(id: string, a: Andamento | null) {
  if (id === PREVIA) return;
  try {
    if (a) localStorage.setItem(chave(id), JSON.stringify(a));
    else localStorage.removeItem(chave(id));
  } catch {
    // Navegador sem armazenamento: o guia funciona, só não continua depois de recarregar.
  }
}

export interface DadosDaReuniao {
  id: string;
  /** O tipo de reunião: é ele que tem a apresentação. */
  tipo: string | null;
  titulo: string;
  /** "30 de dez. às 14:19". */
  quando: string;
  cliente: { nome: string | null; telefone: string | null } | null;
  /** O endereço da chamada, quando é por vídeo. */
  link: string | null;
  etapas: readonly EtapaDoRoteiro[];
  /** Reunião de vendas com cliente: mostra as objeções, as técnicas e a IA. */
  vendas: boolean;
}

/** O botão da página do compromisso que abre o guia. */
export function IniciarReuniao(p: DadosDaReuniao) {
  const [aberto, setAberto] = useState(false);
  const ajuda = useAjudaDeVendas() && p.vendas;
  if (p.etapas.length === 0) return null;
  return (
    <>
      <button
        type="button"
        className={cn(PRIMARIO, "mb-2 w-full sm:w-fit")}
        onClick={() => setAberto(true)}
      >
        <Play size={20} weight="fill" aria-hidden />
        {guardado(p.id, p.etapas.length) ? "Continuar reunião" : "Modo reunião"}
      </button>
      {aberto ? <ModoReuniao {...p} ajuda={ajuda} aoFechar={() => setAberto(false)} /> : null}
    </>
  );
}

/** O modo reunião como ele abre neste tipo, sem cliente e sem reunião. */
export function PreviaDaReuniao({
  aoFechar,
  ...p
}: Pick<DadosDaReuniao, "tipo" | "titulo" | "etapas" | "vendas"> & { aoFechar: () => void }) {
  const ajuda = useAjudaDeVendas() && p.vendas;
  return (
    <ModoReuniao
      {...p}
      id={PREVIA}
      quando="Só para ver como fica"
      cliente={null}
      link={null}
      ajuda={ajuda}
      aoFechar={aoFechar}
    />
  );
}

/**
 * O MODO REUNIÃO: tela cheia, feita para ocupar metade do monitor ao lado da chamada. Antes, os dados do cliente;
 * depois, o roteiro uma etapa por vez, com o índice, as objeções e as técnicas à mão.
 */
function ModoReuniao({
  ajuda,
  aoFechar,
  ...p
}: DadosDaReuniao & { ajuda: boolean; aoFechar: () => void }) {
  const [andamento, setAndamento] = useState<Andamento | null>(() =>
    guardado(p.id, p.etapas.length),
  );
  const [fim, setFim] = useState(false);
  const apresentacao = useApresentacao(p.tipo);
  const slides = apresentacao.data?.slides ?? [];
  // Trocaram os slides por uma apresentação menor no meio da reunião.
  const slide = Math.min(andamento?.slide ?? 0, Math.max(slides.length - 1, 0));
  const irAoSlide = (n: number) => {
    if (!andamento) return;
    const novo = { ...andamento, slide: n };
    setAndamento(novo);
    guardar(p.id, novo);
  };
  const arquivos = slides.map((s) => s.arquivo);
  const janela = useJanelaDoCliente({
    reuniao: p.id,
    slides: arquivos,
    atual: slide,
    aoIr: irAoSlide,
  });
  const controle: ControleDosSlides | null =
    arquivos.length > 0 ? { ...janela, slides: arquivos, atual: slide, aoIr: irAoSlide } : null;
  const ir = (etapa: number) => {
    const novo = {
      etapa,
      inicio: andamento?.inicio ?? Date.now(),
      slide: slideDaEtapa(slides, p.etapas[etapa]!.titulo) ?? slide,
    };
    setAndamento(novo);
    setFim(false);
    guardar(p.id, novo);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && aoFechar()}>
      <DialogContent
        data-testid="modo-reuniao"
        // Esc no meio da reunião fecharia o guia sem querer; o X continua lá.
        onEscapeKeyDown={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="flex h-dvh max-h-none w-screen max-w-none flex-col gap-0 overflow-hidden rounded-none border-0 p-0 outline-none sm:w-screen"
      >
        <header className="flex min-w-0 items-center gap-3 border-b bg-card py-3 pr-14 pl-4 sm:pl-6">
          <div className="grid min-w-0 flex-1">
            <DialogTitle className="truncate text-left text-lg font-bold">
              {p.cliente?.nome ?? p.titulo}
            </DialogTitle>
            <DialogDescription className="truncate text-left text-sm">
              {andamento ? <Relogio inicio={andamento.inicio} /> : p.quando}
            </DialogDescription>
          </div>
          {andamento && p.link ? (
            <a
              href={p.link}
              target="_blank"
              rel="noopener noreferrer"
              className={cn(SECUNDARIO, "min-h-11 shrink-0 px-3")}
            >
              <VideoCamera size={20} aria-hidden />
              Chamada
            </a>
          ) : null}
        </header>
        {!andamento ? (
          <Antes
            {...p}
            controle={controle}
            semSlides={ajuda && apresentacao.isSuccess && !controle}
            aoIniciar={() => ir(0)}
          />
        ) : fim ? (
          <Tela>
            <div className="grid gap-1">
              <h2 className="text-2xl font-bold">Roteiro concluído</h2>
              <p className="text-base">
                Na ficha, marque como a reunião terminou e anote o próximo passo.
              </p>
            </div>
            <button
              type="button"
              className={PRIMARIO}
              onClick={() => {
                guardar(p.id, null);
                aoFechar();
              }}
            >
              {p.id === PREVIA ? "Fechar" : "Voltar para a ficha"}
            </button>
            <button type="button" className={SECUNDARIO} onClick={() => setFim(false)}>
              Rever a última etapa
            </button>
          </Tela>
        ) : (
          <Guia
            {...p}
            ajuda={ajuda}
            controle={controle}
            atual={andamento.etapa}
            aoIr={ir}
            aoConcluir={() => setFim(true)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function Relogio({ inicio }: { inicio: number }) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const r = setInterval(() => setAgora(Date.now()), 15_000);
    return () => clearInterval(r);
  }, []);
  const minutos = Math.max(0, Math.floor((agora - inicio) / 60_000));
  return <>{minutos === 0 ? "Começou agora" : `Começou há ${minutos} min`}</>;
}

function Tela({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
      <div className="mx-auto grid max-w-xl gap-4 rounded-2xl border bg-card p-4 sm:p-6">
        {children}
      </div>
    </div>
  );
}

/** Antes de começar: chamar quem ainda não entrou. */
function Antes({
  cliente,
  link,
  quando,
  controle,
  semSlides,
  aoIniciar,
}: DadosDaReuniao & {
  controle: ControleDosSlides | null;
  semSlides: boolean;
  aoIniciar: () => void;
}) {
  const org = useActiveOrgSeguro();
  const nome = cliente?.nome?.trim().split(/\s+/)[0];
  const whatsapp = linkDoWhatsapp(
    cliente?.telefone,
    link ? `Oi${nome ? `, ${nome}` : ""}! O link da nossa reunião é este: ${link}` : undefined,
  );
  const botao = cn(SECUNDARIO, "justify-start");
  return (
    <Tela>
      <div className="grid gap-1">
        <h2 className="text-2xl font-bold">Antes de começar</h2>
        <p className="text-base text-muted-foreground">{quando}</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {link ? (
          <>
            <a href={link} target="_blank" rel="noopener noreferrer" className={botao}>
              <VideoCamera size={20} aria-hidden />
              Entrar na chamada
            </a>
            <button
              type="button"
              className={botao}
              onClick={async () => {
                if (await copyToClipboard(link)) toast.success("Link copiado.");
                else toast.error("Não foi possível copiar o link.");
              }}
            >
              <Copy size={20} aria-hidden />
              Copiar o link
            </button>
          </>
        ) : null}
        {whatsapp ? (
          <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={botao}>
            <WhatsappLogo size={20} aria-hidden />
            {link ? "Mandar no WhatsApp" : "Chamar no WhatsApp"}
          </a>
        ) : null}
        {cliente?.telefone ? (
          <a href={`tel:${cliente.telefone}`} className={botao}>
            <Phone size={20} aria-hidden />
            Ligar
          </a>
        ) : null}
      </div>
      <p className="rounded-xl bg-secondary px-4 py-3 text-base leading-relaxed">
        Deixe a chamada em metade da tela e o app na outra metade.
      </p>
      {controle ? (
        <div className="grid gap-2 rounded-xl border p-4">
          <AbrirApresentacao controle={controle} />
          <p className="text-base leading-relaxed">
            No Meet, toque em <b>Apresentar</b>, escolha <b>Uma guia</b> e marque{" "}
            <b>Apresentação</b>. O cliente vê só os slides, e você passa por aqui.
          </p>
        </div>
      ) : semSlides && roleAtLeast(org?.role, "manager") ? (
        <Link
          href="/app/vendas/roteiro"
          target="_blank"
          className="inline-flex min-h-11 w-fit items-center text-base font-semibold text-primary"
        >
          Quer mostrar slides? Envie o PDF em Vendas › Roteiro
        </Link>
      ) : null}
      <button type="button" className={PRIMARIO} onClick={aoIniciar}>
        <Play size={20} weight="fill" aria-hidden />
        Iniciar reunião
      </button>
    </Tela>
  );
}

function Guia({
  cliente,
  etapas,
  ajuda,
  controle,
  atual,
  aoIr,
  aoConcluir,
}: DadosDaReuniao & {
  ajuda: boolean;
  controle: ControleDosSlides | null;
  atual: number;
  aoIr: (etapa: number) => void;
  aoConcluir: () => void;
}) {
  const [indice, setIndice] = useState(false);
  const [janela, setJanela] = useState<"escrever" | "ouvir" | null>(null);
  // Mora aqui, e não na janela: escolhida uma vez, vale até o fim da reunião.
  const [oferta, setOferta] = useState<string | null>(null);
  const corpo = useRef<HTMLDivElement>(null);
  const etapa = etapas[atual]!;
  const ultima = atual === etapas.length - 1;
  const nomeDa = (i: number) => etapas[i]!.titulo || `Etapa ${i + 1}`;
  const ir = (i: number) => {
    setIndice(false);
    corpo.current?.scrollTo?.({ top: 0 });
    aoIr(i);
  };
  const lista = (
    <ol className="grid gap-1">
      {etapas.map((_, i) => (
        <li key={i}>
          <button
            type="button"
            aria-current={i === atual ? "step" : undefined}
            onClick={() => ir(i)}
            className={cn(
              "flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-base",
              i === atual ? "bg-accent-soft font-semibold text-primary" : "hover:bg-secondary",
            )}
          >
            <span
              className={cn(
                "grid size-6 shrink-0 place-items-center rounded-full border text-sm tabular-nums",
                i < atual && "border-transparent bg-success-bg text-success-fg",
                i === atual && "border-primary",
              )}
            >
              {i < atual ? <Check size={14} weight="bold" aria-label="Feita" /> : i + 1}
            </span>
            <span className="min-w-0 break-words">{nomeDa(i)}</span>
          </button>
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <div className="flex min-h-0 flex-1">
        <nav
          aria-label="Etapas da reunião"
          className="hidden w-52 shrink-0 overflow-y-auto border-r bg-card p-3 sm:block"
        >
          {lista}
        </nav>
        <div ref={corpo} className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto grid max-w-2xl gap-4">
            <nav aria-label="Etapas" className="rounded-2xl border bg-card p-1.5 sm:hidden">
              <button
                type="button"
                aria-expanded={indice}
                onClick={() => setIndice(!indice)}
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-3 text-left text-base font-semibold"
              >
                Etapa {atual + 1} de {etapas.length}
                <CaretDown size={18} aria-hidden className={cn(indice && "rotate-180")} />
              </button>
              {indice ? <div className="border-t pt-1.5">{lista}</div> : null}
            </nav>
            <section
              aria-label="O que falar agora"
              className="grid gap-4 rounded-2xl border bg-card p-4 sm:p-6"
            >
              <h2 className="text-2xl font-bold break-words" aria-live="polite">
                {nomeDa(atual)}
              </h2>
              {etapa.falas.map((f, i) => (
                <p key={i} className="text-xl leading-relaxed break-words">
                  {comNome(f, cliente?.nome)}
                </p>
              ))}
            </section>
            {controle ? <SlidesDoGuia controle={controle} /> : null}
            {ajuda ? <TecnicasDaEtapa key={atual} titulo={etapa.titulo} /> : null}
          </div>
        </div>
      </div>
      <footer className="grid gap-2 border-t bg-card p-3 sm:px-6">
        {ajuda ? (
          <div className="flex gap-2">
            <button
              type="button"
              className={cn(SECUNDARIO, "min-w-0 flex-1")}
              onClick={() => setJanela("escrever")}
            >
              <ChatCircle size={20} aria-hidden />O cliente falou…
            </button>
            <button type="button" className={SECUNDARIO} onClick={() => setJanela("ouvir")}>
              <Microphone size={20} aria-hidden />
              Ouvir
            </button>
          </div>
        ) : null}
        <div className="flex gap-2">
          <button
            type="button"
            className={SECUNDARIO}
            disabled={atual === 0}
            onClick={() => ir(atual - 1)}
          >
            <CaretLeft size={18} aria-hidden />
            Voltar
          </button>
          <button
            type="button"
            className={cn(PRIMARIO, "min-w-0 flex-1")}
            onClick={() => (ultima ? aoConcluir() : ir(atual + 1))}
          >
            {ultima ? "Já falei, concluir" : "Já falei, próxima"}
            <ArrowRight size={18} aria-hidden />
          </button>
        </div>
      </footer>
      {janela ? (
        <JanelaNaHora
          oferta={oferta}
          aoEscolherOferta={setOferta}
          etapa={etapa.titulo}
          ouvirAoAbrir={janela === "ouvir"}
          aoFechar={() => setJanela(null)}
        />
      ) : null}
    </>
  );
}

function TecnicasDaEtapa({ titulo }: { titulo: string }) {
  const licoes = useLicoes();
  const tecnicas = licoes.data
    ? tecnicasDaEtapa(
        tecnicasEmVigor(licoes.data.tecnicasEditadas, licoes.data.tecnicasNovas),
        titulo,
      )
    : [];
  if (tecnicas.length === 0) return null;
  return (
    <div className="grid gap-2 rounded-2xl border bg-card p-4 sm:p-6">
      <TecnicasRapidas rotulo="Técnicas para esta hora" tecnicas={tecnicas} />
      <Link
        href="/app/vendas/tecnicas"
        target="_blank"
        className="inline-flex min-h-11 w-fit items-center text-base font-semibold text-primary"
      >
        Ver todas as técnicas
      </Link>
    </div>
  );
}
