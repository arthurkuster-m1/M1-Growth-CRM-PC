"use client";

import {
  DndContext,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useRouter } from "next/navigation";
import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Chip, ConteudoDoChip } from "@/components/conteudo/calendario/Chip";
import {
  AdicionarNoDia,
  Contador,
  ehVaga,
  ItensDoDia,
  lerAlvo,
  nomeDoPedido,
} from "@/components/conteudo/calendario/DiaDoCalendario";
import { EditarPlano } from "@/components/conteudo/calendario/EditarPlano";
import { EscolherPeca, type Preenchendo } from "@/components/conteudo/calendario/EscolherPeca";
import { PeriodosDoPlano } from "@/components/conteudo/calendario/PeriodosDoPlano";
import {
  BOTAO,
  BOTAO_PRINCIPAL,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  diaPorExtenso,
} from "@/components/conteudo/Pecas";
import { opcoesDeLinha } from "@/components/conteudo/LinhaEditorial";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { useAcoesDasPecas, usePecas } from "@/hooks/conteudo/usePecas";
import { usePlanejamento } from "@/hooks/conteudo/usePlanejamento";
import {
  OPCOES_DE_CANAL,
  OPCOES_DE_FORMATO,
  OPCOES_DE_STATUS,
  opcaoDe,
  textoAberto,
  type EdicaoDaPeca,
  type PecaResumida,
} from "@/lib/conteudo/pecas";
import {
  agruparPorDia,
  diaPlanejado,
  domingoDaSemana,
  planoDoDia,
  type DiaPlanejado,
  type ItemDoPlano,
  type PlanoDeConteudo,
} from "@/lib/conteudo/planejamento";
import { chaveDoDia, somarDias } from "@/lib/inicio/datas";
import { diasDaGradeDoMes, diasSeguidos, inicioDoMes, somarMeses } from "@/lib/motor/calendario";
import { BASE_DA_COR } from "@/lib/motor/cores";
import { CaretLeft, CaretRight, CheckCircle, Eye, EyeSlash, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const SEM_DATA = "sem-data";
const POR_DIA = 4;
const corDe = (p: PecaResumida) => opcaoDe(OPCOES_DE_STATUS, p.status)!.cor;
const formatador = (o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { ...o, timeZone: "UTC" });
const nomeDoMes = formatador({ month: "long", year: "numeric" });
const nomeDaSemana = formatador({ weekday: "short" });
const aoMeioDia = (dia: string) => new Date(`${dia}T12:00:00Z`);
const semana = (dia: string) => nomeDaSemana.format(aoMeioDia(dia)).replace(".", "");

/** "20 a 26 de dezembro de 2026", ou "27 de dezembro a 2 de janeiro de 2027". */
function tituloDaSemana(domingo: string): string {
  const sabado = somarDias(domingo, 6);
  const fim = formatador({ day: "numeric", month: "long", year: "numeric" }).format(
    aoMeioDia(sabado),
  );
  const comeco =
    domingo.slice(0, 7) === sabado.slice(0, 7)
      ? String(Number(domingo.slice(8)))
      : formatador({ day: "numeric", month: "long" }).format(aoMeioDia(domingo));
  return `${comeco} a ${fim}`;
}

/** Semana ou mês, e o planejamento à mostra ou não: cada navegador lembra do seu jeito. */
type Visao = "semana" | "mes";
const LEMBRANCA = "conteudo:calendario";
function lembrar(): { visao: Visao; plano: boolean } {
  try {
    const v = JSON.parse(window.localStorage.getItem(LEMBRANCA) ?? "{}") as Record<string, unknown>;
    return { visao: v.visao === "mes" ? "mes" : "semana", plano: v.plano !== false };
  } catch {
    return { visao: "semana", plano: true };
  }
}

/** Solta-se onde o ponteiro está; em cima de uma solicitação, ela ganha do dia que a contém. */
const ondeSoltar: CollisionDetection = (args) => {
  const alvos = pointerWithin(args);
  const vaga = alvos.find((a) => ehVaga(String(a.id)));
  return vaga ? [vaga] : alvos;
};

/**
 * O CALENDÁRIO: por semana (domingo a sábado, lado a lado) ou por mês. Cada cartão é uma peça na cor
 * da etapa. Com o planejamento à mostra, cada dia traz o que ele pede: cinza até uma peça atender,
 * verde depois. Arrastar muda a data; soltar em "Sem data" tira. Ideia não entra.
 */
export function CalendarioDePecas() {
  const { pecas, linhas, canais, podeEditar, carregando, erro, tentarDeNovo } = usePecas();
  const { editar, criar, trocarStatus } = useAcoesDasPecas();
  const plano = usePlanejamento(podeEditar);
  const router = useRouter();
  const hoje =
    plano.dados?.hoje ?? chaveDoDia(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [preferencia, setPreferencia] = useState(() =>
    typeof window === "undefined" ? { visao: "semana" as Visao, plano: true } : lembrar(),
  );
  const [mes, setMes] = useState(() => inicioDoMes(hoje));
  const [escolhido, setEscolhido] = useState(hoje);
  const [arrastandoId, setArrastandoId] = useState<string | null>(null);
  const [expandidos, setExpandidos] = useState<ReadonlySet<string>>(() => new Set());
  const [rede, setRede] = useState("");
  const [linha, setLinha] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [preenchendo, setPreenchendo] = useState<Preenchendo | null>(null);
  const [editando, setEditando] = useState<{ base: PlanoDeConteudo | null } | null>(null);
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );
  const porDia = useMemo(() => agruparPorDia(pecas), [pecas]);

  if (carregando) return <CartaoCarregando />;
  if (erro) return <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />;

  const { visao } = preferencia;
  const planos = plano.dados?.planos ?? [];
  const verPlano = preferencia.plano && podeEditar && plano.dados !== null;
  const nomeDaLinha = (id: string) => plano.dados?.linhas.find((l) => l.id === id)?.nome;
  const doCalendario = pecas.filter((p) => p.status !== "ideia");
  const passa = (p: PecaResumida) =>
    (!rede || p.canais.some((c) => c === rede)) && (!linha || p.linha_editorial === linha);
  const semData = doCalendario.filter((p) => !p.data_prevista && passa(p));
  const domingo = domingoDaSemana(escolhido);
  const dias = visao === "semana" ? diasSeguidos(domingo, 7) : diasDaGradeDoMes(mes, true);
  // O plano se confere com TODAS as peças; o filtro só esconde o que não é da rede ou da linha.
  const porData = new Map<string, DiaPlanejado>(
    [...new Set([...dias, escolhido])].map((d) => {
      const planejado = diaPlanejado(verPlano ? planos : [], porDia, d, nomeDaLinha);
      return [d, planejado];
    }),
  );
  const mostrar = (d: string): DiaPlanejado => {
    const { solicitacoes, extras } = porData.get(d)!;
    return {
      solicitacoes: solicitacoes.filter((s) => !s.peca || passa(s.peca)),
      extras: extras.filter(passa),
    };
  };
  const pedidosDaSemana =
    visao === "semana" ? dias.flatMap((d) => porData.get(d)!.solicitacoes) : [];
  const arrastada = pecas.find((p) => p.id === arrastandoId);
  const opcoesLinha = opcoesDeLinha(
    podeEditar ? linhas : [],
    doCalendario.map((p) => p.linha_editorial),
  );
  const redesDoFiltro = OPCOES_DE_CANAL.filter(
    (c) => canais.includes(c.id) || doCalendario.some((p) => p.canais.includes(c.id)),
  );
  const abrir = (p: PecaResumida) => router.push(`/app/conteudo/conteudos/${p.id}?de=calendario`);

  const preferir = (parte: Partial<typeof preferencia>) => {
    const nova = { ...preferencia, ...parte };
    setPreferencia(nova);
    try {
      window.localStorage.setItem(LEMBRANCA, JSON.stringify(nova));
    } catch {
      // Navegador sem armazenamento: só não lembra da próxima vez.
    }
  };
  const irPara = (d: string) => {
    setEscolhido(d);
    setMes(inicioDoMes(d));
  };
  const andar = (n: 1 | -1) => {
    if (visao === "semana") return irPara(somarDias(escolhido, 7 * n));
    const novo = somarMeses(mes, n);
    irPara(novo === inicioDoMes(hoje) ? hoje : novo);
  };
  const trocarVisao = (nova: Visao) => {
    // Do mês para a semana: a do dia marcado, se ele é do mês que está na tela.
    if (nova === "semana" && inicioDoMes(escolhido) !== mes) setEscolhido(mes);
    if (nova === "mes") setMes(inicioDoMes(escolhido));
    preferir({ visao: nova });
  };

  /** Põe a peça no dia. Sem formato, ela assume o que a solicitação pede (se o texto está aberto). */
  async function porNoDia(peca: PecaResumida, dia: string, item: ItemDoPlano | null) {
    if (peca.status === "ideia" && !(await trocarStatus(peca.id, "rascunho"))) return false;
    const patch: EdicaoDaPeca = {};
    if (peca.data_prevista !== dia) patch.data_prevista = dia;
    if (item?.formato && !peca.formato && textoAberto(peca.status)) patch.formato = item.formato;
    if (Object.keys(patch).length === 0) return true;
    return editar(peca.id, patch);
  }

  function aoSoltar(e: DragEndEvent) {
    setArrastandoId(null);
    const destino = e.over ? String(e.over.id) : null;
    const peca = pecas.find((p) => p.id === e.active.id);
    if (!destino || !peca) return;
    if (destino === SEM_DATA) {
      if (peca.data_prevista) void editar(peca.id, { data_prevista: null });
      return;
    }
    const { dia, itemId } = lerAlvo(destino);
    const item = porData.get(dia)?.solicitacoes.find((s) => s.item.id === itemId)?.item ?? null;
    if (item?.formato && peca.formato && peca.formato !== item.formato) {
      const dela = opcaoDe(OPCOES_DE_FORMATO, peca.formato)!.rotulo;
      toast.info(`O dia pede ${nomeDoPedido(item)} e esta peça é ${dela}. Ela entrou como extra.`);
    }
    void porNoDia(peca, dia, item);
  }

  async function escolher(peca: PecaResumida) {
    if (!preenchendo) return;
    setOcupado(true);
    const { dia, item, atual } = preenchendo;
    const deu = await porNoDia(peca, dia, item);
    if (deu && atual) await editar(atual.id, { data_prevista: null });
    setOcupado(false);
    if (deu) setPreenchendo(null);
  }

  async function novaPeca(
    dia: string,
    item: ItemDoPlano | null,
    atual: PecaResumida | null = null,
  ) {
    setOcupado(true);
    const nova = await criar({
      titulo: item?.formato ? `${nomeDoPedido(item)} sem título` : "Nova peça",
      status: "rascunho",
      data_prevista: dia,
      ...(item
        ? {
            formato: item.formato,
            canais: item.canais,
            linha_editorial: (item.linha_id && nomeDaLinha(item.linha_id)) || null,
          }
        : {}),
    });
    if (nova && atual) await editar(atual.id, { data_prevista: null });
    setOcupado(false);
    if (nova) abrir(nova);
  }

  const chip = (p: PecaResumida, semFormato = false) => (
    <Chip
      key={p.id}
      peca={p}
      arrastavel={podeEditar}
      aoAbrir={() => abrir(p)}
      apagado={arrastandoId === p.id}
      semFormato={semFormato}
    />
  );
  const itens = (d: string, extra: { compacta?: boolean; limite?: number } = {}) => (
    <ItensDoDia
      dia={d}
      planejado={mostrar(d)}
      passou={d < hoje}
      nomeDaLinha={nomeDaLinha}
      chip={chip}
      aoEscolher={(s) => setPreenchendo({ dia: d, item: s.item, atual: s.peca })}
      {...extra}
    />
  );
  const adicionar = (d: string) =>
    podeEditar ? (
      <AdicionarNoDia
        rotulo={`Adicionar peça em ${diaPorExtenso(d)}`}
        aoClicar={() => setPreenchendo({ dia: d, item: null, atual: null })}
      />
    ) : null;
  const feitas = pedidosDaSemana.filter((s) => s.peca).length;

  return (
    <DndContext
      sensors={sensores}
      collisionDetection={ondeSoltar}
      onDragStart={(e) => setArrastandoId(String(e.active.id))}
      onDragCancel={() => setArrastandoId(null)}
      onDragEnd={aoSoltar}
    >
      <div className="grid grid-cols-1 gap-4">
        <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto]">
            <SelectDoApp
              aria-label="Filtrar por rede"
              value={rede}
              onChange={(e) => setRede(e.target.value)}
              className="min-h-11 w-full"
            >
              <option value="">Todas as redes</option>
              {redesDoFiltro.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.rotulo}
                </option>
              ))}
            </SelectDoApp>
            <SelectDoApp
              aria-label="Filtrar por linha editorial"
              value={linha}
              onChange={(e) => setLinha(e.target.value)}
              className="min-h-11 w-full"
            >
              <option value="">Todas as linhas editoriais</option>
              {opcoesLinha.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.rotulo}
                </option>
              ))}
            </SelectDoApp>
            {podeEditar ? (
              <button
                type="button"
                disabled={ocupado}
                onClick={() => void novaPeca(escolhido, null)}
                className={cn(BOTAO_PRINCIPAL, "sm:col-span-2 lg:col-span-1")}
              >
                <Plus size={16} weight="bold" aria-hidden />
                Nova peça em {Number(escolhido.slice(8))}/{escolhido.slice(5, 7)}
              </button>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Visualização" className="flex rounded-xl border p-0.5">
              {(["semana", "mes"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={visao === v}
                  onClick={() => trocarVisao(v)}
                  className={cn(
                    "min-h-11 rounded-lg px-4 text-sm font-medium md:min-h-9",
                    visao === v ? "bg-primary text-primary-foreground" : "hover:bg-secondary",
                  )}
                >
                  {v === "semana" ? "Semana" : "Mês"}
                </button>
              ))}
            </div>
            {plano.dados ? (
              <div className="flex flex-wrap gap-2 md:ml-auto">
                <button
                  type="button"
                  aria-pressed={verPlano}
                  onClick={() => preferir({ plano: !preferencia.plano })}
                  className={cn(BOTAO, "md:min-h-10")}
                >
                  {verPlano ? <EyeSlash size={16} aria-hidden /> : <Eye size={16} aria-hidden />}
                  {verPlano ? "Ocultar planejamento" : "Ver planejamento"}
                </button>
                {verPlano && planos.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setEditando({ base: planoDoDia(planos, hoje) ?? null })}
                    className={cn(BOTAO, "md:min-h-10")}
                  >
                    Mudar o plano
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-x-1 gap-y-2">
            <h2 className="min-w-0 flex-1 basis-40 text-lg font-semibold first-letter:uppercase">
              {visao === "semana" ? tituloDaSemana(domingo) : nomeDoMes.format(aoMeioDia(mes))}
            </h2>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => irPara(hoje)}
                className="h-11 rounded-lg px-3 text-sm font-medium hover:bg-secondary"
              >
                Hoje
              </button>
              <BotaoDeAndar
                rotulo={visao === "semana" ? "Semana anterior" : "Mês anterior"}
                aoClicar={() => andar(-1)}
              >
                <CaretLeft size={18} aria-hidden />
              </BotaoDeAndar>
              <BotaoDeAndar
                rotulo={visao === "semana" ? "Próxima semana" : "Próximo mês"}
                aoClicar={() => andar(1)}
              >
                <CaretRight size={18} aria-hidden />
              </BotaoDeAndar>
            </div>
            {pedidosDaSemana.length > 0 ? (
              <p
                className={cn(
                  "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium",
                  feitas === pedidosDaSemana.length
                    ? "bg-success-bg text-success-fg"
                    : "bg-secondary/60",
                )}
              >
                {feitas === pedidosDaSemana.length ? (
                  <CheckCircle size={16} weight="fill" aria-hidden />
                ) : null}
                {feitas === pedidosDaSemana.length
                  ? `Semana completa: ${feitas} de ${feitas} peças do planejamento.`
                  : `${feitas} de ${pedidosDaSemana.length} peças do planejamento desta semana.`}
              </p>
            ) : null}
          </div>

          {podeEditar && plano.erro ? (
            <p role="alert" className="rounded-xl bg-warning-bg p-3 text-sm text-warning-fg">
              {plano.erro.message || "O planejamento não carregou."}
            </p>
          ) : null}
          {verPlano && planos.length === 0 ? (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed p-4">
              <p className="min-w-0 flex-1 basis-60 text-sm">
                Monte o plano da semana: quais formatos cada dia pede. Eles aparecem aqui em cinza,
                esperando uma peça.
              </p>
              <button
                type="button"
                onClick={() => setEditando({ base: null })}
                className={BOTAO_PRINCIPAL}
              >
                Montar o plano
              </button>
            </div>
          ) : null}

          {visao === "semana" ? (
            <div className="md:overflow-x-auto">
              <div className="grid grid-cols-1 gap-2 md:min-w-[56rem] md:grid-cols-7">
                {dias.map((d) => (
                  <DiaDaSemana
                    key={d}
                    dia={d}
                    ehHoje={d === hoje}
                    escolhido={d === escolhido}
                    aoEscolher={() => irPara(d)}
                    contador={<Contador solicitacoes={porData.get(d)!.solicitacoes} />}
                  >
                    {itens(d)}
                    {adicionar(d)}
                  </DiaDaSemana>
                ))}
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <div className="grid grid-cols-7 border-b bg-secondary/50 text-center text-xs font-medium text-muted-foreground">
                {dias.slice(0, 7).map((d) => (
                  <div key={d} className="py-2">
                    {semana(d)}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {dias.map((dia) => {
                  const { solicitacoes, extras } = mostrar(dia);
                  const total = solicitacoes.length + extras.length;
                  const aberto = expandidos.has(dia);
                  return (
                    <DiaDoMes
                      key={dia}
                      dia={dia}
                      doMes={dia.slice(0, 7) === mes.slice(0, 7)}
                      ehHoje={dia === hoje}
                      escolhido={dia === escolhido}
                      aoEscolher={() => setEscolhido(dia)}
                      quantidade={porDia.get(dia)?.filter(passa).length ?? 0}
                      contador={<Contador solicitacoes={porData.get(dia)!.solicitacoes} />}
                    >
                      <div className="mt-1 flex flex-wrap justify-center gap-0.5 md:hidden">
                        {[...solicitacoes.map((s) => s.peca), ...extras].slice(0, 4).map((p, i) => (
                          <span
                            key={p?.id ?? i}
                            style={p ? { backgroundColor: BASE_DA_COR[corDe(p)] } : undefined}
                            className={cn(
                              "h-2 w-2 rounded-full",
                              !p && "border border-dashed border-muted-foreground",
                            )}
                          />
                        ))}
                      </div>
                      <div className="mt-1 hidden flex-col gap-1 md:flex">
                        {itens(dia, { compacta: true, limite: aberto ? undefined : POR_DIA })}
                        {total > POR_DIA ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandidos((atual) => {
                                const novo = new Set(atual);
                                if (!novo.delete(dia)) novo.add(dia);
                                return novo;
                              });
                            }}
                            className="rounded-md px-1 text-left text-xs text-muted-foreground hover:bg-secondary hover:text-foreground"
                          >
                            {aberto ? "Mostrar menos" : `+${total - POR_DIA}`}
                          </button>
                        ) : null}
                      </div>
                    </DiaDoMes>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5" aria-label="Cores das etapas">
            {OPCOES_DE_STATUS.filter(
              (o) => o.id !== "ideia" && (podeEditar || o.id !== "rascunho"),
            ).map((o) => (
              <Etiqueta key={o.id} ponto cor={o.cor}>
                {o.rotulo}
              </Etiqueta>
            ))}
          </div>
        </section>

        {visao === "mes" ? (
          <section className={cn(CARTAO, "grid grid-cols-1 gap-2 md:hidden")}>
            <h3 className="mb-1 flex items-center justify-between gap-2 text-base font-semibold">
              <span className="first-letter:uppercase">{diaPorExtenso(escolhido)}</span>
              <Contador solicitacoes={porData.get(escolhido)!.solicitacoes} />
            </h3>
            {mostrar(escolhido).solicitacoes.length + mostrar(escolhido).extras.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhuma peça neste dia.</p>
            ) : (
              itens(escolhido)
            )}
            {adicionar(escolhido)}
          </section>
        ) : null}

        {podeEditar || semData.length > 0 ? (
          <FaixaSemData podeEditar={podeEditar} quantidade={semData.length}>
            {semData.map((p) => (
              <div key={p.id} className="w-full sm:w-56">
                {chip(p)}
              </div>
            ))}
          </FaixaSemData>
        ) : null}

        {verPlano && planos.length > 0 ? (
          <PeriodosDoPlano
            planos={planos}
            porDia={porDia}
            hoje={hoje}
            aoEditar={(base) => setEditando({ base })}
            aoCancelar={(p) => void plano.cancelar(p)}
          />
        ) : null}
      </div>

      <DragOverlay dropAnimation={null}>
        {arrastada ? (
          <div className="w-48 cursor-grabbing shadow-xl">
            <ConteudoDoChip peca={arrastada} />
          </div>
        ) : null}
      </DragOverlay>

      {preenchendo ? (
        <EscolherPeca
          preenchendo={preenchendo}
          linha={preenchendo.item?.linha_id ? nomeDaLinha(preenchendo.item.linha_id) : undefined}
          pecas={pecas}
          ocupado={ocupado}
          aoFechar={() => setPreenchendo(null)}
          aoEscolher={(p) => void escolher(p)}
          aoCriar={() => void novaPeca(preenchendo.dia, preenchendo.item, preenchendo.atual)}
          aoTirar={(p) => {
            setPreenchendo(null);
            void editar(p.id, { data_prevista: null });
          }}
        />
      ) : null}
      {editando && plano.dados ? (
        <EditarPlano
          dados={plano.dados}
          base={editando.base}
          canais={canais}
          aoSalvar={plano.salvar}
          aoFechar={() => setEditando(null)}
        />
      ) : null}
    </DndContext>
  );
}

function BotaoDeAndar({
  rotulo,
  aoClicar,
  children,
}: {
  rotulo: string;
  aoClicar: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      onClick={aoClicar}
      className="grid h-11 w-11 place-items-center rounded-lg hover:bg-secondary"
    >
      {children}
    </button>
  );
}

function DiaDaSemana({
  dia,
  ehHoje,
  escolhido,
  aoEscolher,
  contador,
  children,
}: {
  dia: string;
  ehHoje: boolean;
  escolhido: boolean;
  aoEscolher: () => void;
  contador: ReactNode;
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: dia });
  return (
    <section
      ref={setNodeRef}
      aria-label={diaPorExtenso(dia)}
      onClick={aoEscolher}
      className={cn(
        "flex min-w-0 flex-col gap-2 rounded-xl border p-2 transition-colors md:min-h-64 md:p-1.5",
        escolhido && "border-primary/60",
        isOver && "bg-primary/10 ring-2 ring-primary/40 ring-inset",
      )}
    >
      <div className="flex min-h-9 items-center gap-1.5">
        <button
          type="button"
          aria-label={`Marcar ${diaPorExtenso(dia)}`}
          aria-pressed={escolhido}
          className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-sm font-semibold"
        >
          <span className="first-letter:uppercase">{semana(dia)}</span>
          <span
            className={cn(
              "grid h-7 min-w-7 place-items-center rounded-full px-1",
              ehHoje && "bg-primary text-primary-foreground",
            )}
          >
            {Number(dia.slice(8))}
          </span>
        </button>
        {contador}
      </div>
      {children}
    </section>
  );
}

function DiaDoMes({
  dia,
  doMes,
  ehHoje,
  escolhido,
  quantidade,
  aoEscolher,
  contador,
  children,
}: {
  dia: string;
  doMes: boolean;
  ehHoje: boolean;
  escolhido: boolean;
  quantidade: number;
  aoEscolher: () => void;
  contador: ReactNode;
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: dia });
  return (
    <div
      ref={setNodeRef}
      onClick={aoEscolher}
      className={cn(
        "min-h-14 min-w-0 cursor-pointer border-r border-b p-1 transition-colors md:min-h-28",
        !doMes && "bg-secondary/30 text-muted-foreground",
        escolhido && "bg-primary/10",
        isOver && "bg-primary/10 ring-2 ring-primary/40 ring-inset",
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <button
          type="button"
          aria-label={`${diaPorExtenso(dia)}, ${quantidade} peça(s)`}
          aria-pressed={escolhido}
          className={cn(
            "mx-auto grid h-7 w-7 place-items-center rounded-full text-sm md:mx-0",
            ehHoje && "bg-primary font-semibold text-primary-foreground",
          )}
        >
          {Number(dia.slice(8))}
        </button>
        <span className="max-md:hidden">{contador}</span>
      </div>
      {children}
    </div>
  );
}

/** As peças sem data: arrasta-se daqui para um dia, e de um dia para cá. */
function FaixaSemData({
  podeEditar,
  quantidade,
  children,
}: {
  podeEditar: boolean;
  quantidade: number;
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: SEM_DATA, disabled: !podeEditar });
  return (
    <section
      ref={setNodeRef}
      className={cn(CARTAO, "grid gap-3", isOver && "ring-2 ring-primary/40")}
    >
      <div>
        <h3 className="text-base font-semibold">
          Sem data <span className="font-normal text-muted-foreground">{quantidade}</span>
        </h3>
        {podeEditar ? (
          <p className="text-sm text-muted-foreground">
            {quantidade > 0
              ? "Arraste para um dia do calendário, ou abra a peça e escolha a data."
              : "Todas as peças têm data. Solte uma aqui para tirar a data dela."}
          </p>
        ) : null}
      </div>
      {quantidade > 0 ? <div className="flex flex-wrap gap-2">{children}</div> : null}
    </section>
  );
}
