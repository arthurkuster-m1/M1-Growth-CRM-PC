"use client";

import {
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";

import { CampoDeDescricao } from "@/components/anotacoes/CampoDeDescricao";
import { useEditorNaJanela } from "@/components/anotacoes/useEditorNaJanela";
import type { ColunaDoMotor } from "@/components/motor/TabelaDoMotor";
import { DialogContent } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useT } from "@/hooks/i18n/useT";
import { LUGAR_DA_AGENDA } from "@/lib/anotacoes/midia/arquivos";
import { LIMITE_DA_DESCRICAO } from "@/lib/tarefas/descricao";
import type { Tarefa } from "@/lib/tarefas/tipos";
import { Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const LARGURA_PADRAO = 736; // 46rem
const LARGURA_MINIMA = 420;
const MARGEM_DA_TELA = 24;
const CHAVE_DA_LARGURA = "m1.painel-da-tarefa.largura";

const maximaDaTela = () =>
  typeof window === "undefined"
    ? 1400
    : Math.max(LARGURA_MINIMA, window.innerWidth - MARGEM_DA_TELA);
const limitar = (px: number) => Math.round(Math.min(Math.max(px, LARGURA_MINIMA), maximaDaTela()));

function lerLarguraSalva(): number {
  try {
    const salva = Number(window.localStorage.getItem(CHAVE_DA_LARGURA));
    return Number.isFinite(salva) && salva > 0 ? limitar(salva) : LARGURA_PADRAO;
  } catch {
    return LARGURA_PADRAO;
  }
}

/**
 * A largura do painel, que a pessoa muda arrastando a borda esquerda (e que fica guardada neste
 * navegador). Clicar na borda, sem arrastar, alterna entre "largo" (a tela toda) e a largura de antes.
 */
function useLarguraDoPainel() {
  const [largura, setLargura] = useState(lerLarguraSalva);
  const [arrastando, setArrastando] = useState(false);
  const antes = useRef(largura);
  const gesto = useRef<{ x: number; largura: number; moveu: boolean } | null>(null);

  const guardar = (px: number) => {
    try {
      window.localStorage.setItem(CHAVE_DA_LARGURA, String(px));
    } catch {
      // sem armazenamento: vale só nesta abertura
    }
  };

  const alternar = () => {
    const cheia = maximaDaTela();
    if (largura < cheia - 8) {
      antes.current = largura;
      setLargura(cheia);
      guardar(cheia);
    } else {
      const volta = antes.current < cheia - 8 ? antes.current : LARGURA_PADRAO;
      setLargura(volta);
      guardar(volta);
    }
  };

  const alca = {
    onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.currentTarget.setPointerCapture?.(e.pointerId);
      gesto.current = { x: e.clientX, largura, moveu: false };
      setArrastando(true);
    },
    onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
      const g = gesto.current;
      if (!g) return;
      const dx = e.clientX - g.x;
      if (!g.moveu && Math.abs(dx) < 4) return;
      g.moveu = true;
      // O painel é preso à direita: puxar a borda para a esquerda alarga.
      setLargura(limitar(g.largura - dx));
    },
    onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
      const g = gesto.current;
      gesto.current = null;
      setArrastando(false);
      e.currentTarget.releasePointerCapture?.(e.pointerId);
      if (!g) return;
      if (g.moveu) guardar(limitar(g.largura - (e.clientX - g.x)));
      else alternar();
    },
    onPointerCancel: () => {
      gesto.current = null;
      setArrastando(false);
    },
    onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        alternar();
        return;
      }
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      const novo = limitar(largura + (e.key === "ArrowLeft" ? 32 : -32));
      setLargura(novo);
      guardar(novo);
    },
  };

  return { largura, arrastando, alca };
}

interface Props {
  tarefa: Tarefa | null;
  colunas: ColunaDoMotor<Tarefa>[];
  podeEditar: boolean;
  aoSalvarDescricao: (tarefa: Tarefa, texto: string | null) => void;
  aoApagar: (tarefa: Tarefa) => void;
  aoFechar: () => void;
  /**
   * Modo "Nova tarefa": a tarefa é um RASCUNHO que ainda não existe no banco. O título vira um
   * campo simples, a descrição vale a cada tecla e o rodapé troca "Apagar" por "Criar tarefa".
   */
  nova?: {
    aoCriar: () => void;
    aoMudarTitulo: (titulo: string) => void;
    criando?: boolean;
  };
  /** `popup`: uma janela no meio da tela, no lugar da gaveta da direita (é como o Guia abre a tarefa). */
  formato?: "gaveta" | "popup";
  /** O que vem logo depois do título, antes das propriedades (no Guia: o que fazer e onde). */
  topo?: ReactNode;
  /** Sem tarefa para mostrar ainda (carregando) ou nunca: a janela abre com este recado. */
  aviso?: { titulo: string; texto: string; carregando: boolean } | null;
}

/**
 * O PAINEL DA TAREFA — a página lateral que abre ao clicar numa tarefa, em qualquer
 * visualização (como o "peek" do Notion): sai da direita, larga o bastante para escrever. Título
 * grande, uma linha por propriedade e a descrição por baixo, com a maior parte da altura. Só o
 * miolo rola; o título e o rodapé (Criar / Apagar) ficam sempre à vista.
 *
 * Não tem campo próprio: cada linha é a MESMA célula editável da tabela (`coluna.celula`),
 * então tudo o que se edita lá — status, prioridade, início, prazo, responsável, as
 * propriedades personalizadas — se edita aqui do mesmo jeito, e uma coluna nova da tabela
 * aparece no painel sem tocar neste arquivo.
 */
export function PainelDaTarefa({
  tarefa,
  colunas,
  podeEditar,
  aoSalvarDescricao,
  aoApagar,
  aoFechar,
  nova,
  formato = "gaveta",
  topo,
  aviso = null,
}: Props) {
  const t = useT();
  const { largura, arrastando, alca } = useLarguraDoPainel();
  const naJanela = useEditorNaJanela(tarefa !== null);
  const titulo = colunas.find((c) => c.id === "titulo");
  const propriedades = colunas.filter(
    (c) =>
      c.id !== "titulo" &&
      c.id !== "descricao" &&
      // O que só vale para uma tarefa que já existe (a que não existe não tem data de criação).
      !(
        (nova || !tarefa?.created_at) &&
        (c.id === "criada" || c.id === "tempo" || c.id === "acao-do-cronograma")
      ),
  );
  const popup = formato === "popup";
  const aberto = tarefa !== null || aviso !== null;
  // A tarefa já está aberta: o botão "Abrir" da linha da tabela fica escondido aqui dentro.
  const miolo = (
    <>
      {tarefa ? (
        <>
          <SheetTitle className="sr-only">{nova ? t("Nova tarefa") : tarefa.title}</SheetTitle>
          <SheetDescription className="sr-only">{t("Propriedades da tarefa")}</SheetDescription>
          <div className="shrink-0 px-4 pt-5 pb-3 sm:px-8 sm:pt-7">
            {nova ? (
              <div className="min-w-0 pr-8">
                <p className="mb-1 text-xs font-semibold tracking-wider text-text-subtle uppercase">
                  {t("Nova tarefa")}
                </p>
                <textarea
                  rows={1}
                  autoFocus={!popup}
                  value={tarefa.title}
                  maxLength={255}
                  placeholder={t("Título da tarefa")}
                  aria-label={t("Título da tarefa")}
                  onChange={(e) => nova.aoMudarTitulo(e.target.value.replace(/\n/g, " "))}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      nova.aoCriar();
                    }
                  }}
                  className="block field-sizing-content w-full resize-none rounded-xl border bg-card px-3 py-2 text-xl font-semibold outline-hidden placeholder:font-normal focus:border-primary/50 focus:ring-2 focus:ring-primary/20"
                />
              </div>
            ) : (
              <div className="min-w-0 pr-8 text-2xl font-semibold [overflow-wrap:anywhere] [&_[data-abrir-tarefa]]:hidden [&_button]:text-2xl [&_input]:text-xl">
                {titulo?.celula(tarefa)}
              </div>
            )}
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-x-hidden overflow-y-auto px-4 pb-6 sm:px-8">
            {topo}
            <dl className={cn("grid shrink-0 gap-1", popup && "sm:grid-cols-2 sm:gap-x-8")}>
              {propriedades.map((c) => (
                <div
                  key={c.id}
                  className="grid grid-cols-[8.5rem_minmax(0,1fr)] items-center gap-2 max-sm:grid-cols-[6rem_minmax(0,1fr)]"
                >
                  <dt className="flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
                    {c.icone}
                    <span className="truncate">{c.titulo}</span>
                  </dt>
                  <dd className="min-w-0">{c.celula(tarefa)}</dd>
                </div>
              ))}
            </dl>
            {/* `shrink-0`: a descrição ocupa a altura do que está escrito; quem rola é o miolo do painel. */}
            <div className="flex flex-1 shrink-0 basis-auto flex-col">
              <p className="mb-1 text-sm text-muted-foreground">{t("Descrição")}</p>
              <CampoDeDescricao
                key={tarefa.id}
                rotulo={t("Descrição")}
                valor={tarefa.description}
                podeEditar={podeEditar}
                aoSalvar={(texto) => aoSalvarDescricao(tarefa, texto)}
                aCadaTecla={nova !== undefined}
                limite={LIMITE_DA_DESCRICAO}
                avisoDeTamanho={t(
                  "A descrição ficou grande demais — as últimas alterações não foram salvas.",
                )}
                // A mesma porta do compromisso: quem atende também envia arquivo.
                lugar={LUGAR_DA_AGENDA}
                className={popup ? "min-h-[9rem]" : "min-h-[18rem]"}
              />
            </div>
          </div>
          {nova ? (
            <div className="flex shrink-0 justify-end gap-2 border-t px-4 py-3 sm:px-8">
              <button
                type="button"
                onClick={aoFechar}
                className="inline-flex h-10 items-center rounded-xl border px-4 text-sm font-medium hover:bg-secondary"
              >
                {t("Cancelar")}
              </button>
              <button
                type="button"
                onClick={nova.aoCriar}
                disabled={nova.criando}
                className="inline-flex h-10 items-center rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground transition-colors hover:bg-[var(--color-accent-hover)]"
              >
                {nova.criando ? t("Criando…") : t("Criar tarefa")}
              </button>
            </div>
          ) : podeEditar ? (
            <div className="flex shrink-0 justify-end border-t px-4 py-3 sm:px-8">
              <button
                type="button"
                onClick={() => aoApagar(tarefa)}
                className="inline-flex h-9 items-center gap-2 rounded-xl px-3 text-sm text-error-fg transition-colors hover:bg-error-bg"
              >
                <Trash size={14} aria-hidden />
                {t("Apagar tarefa")}
              </button>
            </div>
          ) : null}
        </>
      ) : aviso ? (
        <div className="grid gap-4 p-6 sm:p-8" aria-busy={aviso.carregando}>
          <SheetTitle className="pr-8 text-2xl font-semibold">{aviso.titulo}</SheetTitle>
          <SheetDescription className="text-base">{aviso.texto}</SheetDescription>
          {aviso.carregando ? (
            <div className="h-56 animate-pulse rounded-2xl bg-secondary" aria-hidden />
          ) : null}
        </div>
      ) : null}
    </>
  );

  return (
    <Sheet open={aberto} onOpenChange={(valor) => !valor && aoFechar()}>
      {popup ? (
        <DialogContent
          {...naJanela}
          className="flex max-h-[calc(100dvh-1.5rem)] max-w-4xl flex-col gap-0 overflow-hidden p-0 [&>*]:min-w-0"
        >
          {miolo}
        </DialogContent>
      ) : (
        <SheetContent
          side="right"
          {...naJanela}
          style={{ "--largura-do-painel": `${largura}px` } as CSSProperties}
          className={cn(
            "flex w-full flex-col gap-0 overflow-hidden p-0 sm:w-[var(--largura-do-painel)] sm:max-w-[calc(100vw-1.5rem)] [&>*]:min-w-0",
            arrastando && "select-none",
          )}
        >
          {/* A borda esquerda: arrastar muda a largura; clicar alterna largo/normal. Só em tela larga. */}
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={t("Arraste para mudar a largura do painel (clique para alargar ou voltar)")}
            title={t("Arraste para mudar a largura · clique para alargar ou voltar")}
            tabIndex={0}
            {...alca}
            className={cn(
              "group absolute inset-y-0 left-0 z-20 hidden w-3 cursor-col-resize touch-none items-center justify-center outline-hidden sm:flex",
              "hover:bg-primary/10 focus-visible:bg-primary/15",
              arrastando && "bg-primary/15",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "h-12 w-1 rounded-full bg-border-strong transition-colors group-hover:bg-primary/60",
                arrastando && "bg-primary",
              )}
            />
          </div>
          {miolo}
        </SheetContent>
      )}
    </Sheet>
  );
}
