"use client";

import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import {
  BOTAO_PRINCIPAL,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  diaPorExtenso,
  EtiquetaDoStatus,
  IconeDoCanal,
} from "@/components/conteudo/Pecas";
import { opcoesDeLinha } from "@/components/conteudo/LinhaEditorial";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { useAcoesDasPecas, usePecas } from "@/hooks/conteudo/usePecas";
import {
  OPCOES_DE_CANAL,
  OPCOES_DE_FORMATO,
  OPCOES_DE_STATUS,
  codigoDaPeca,
  opcaoDe,
  type PecaResumida,
} from "@/lib/conteudo/pecas";
import { chaveDoDia } from "@/lib/inicio/datas";
import { diasDaGradeDoMes, inicioDoMes, somarMeses } from "@/lib/motor/calendario";
import { BASE_DA_COR, estiloDaEtiqueta } from "@/lib/motor/cores";
import { CaretLeft, CaretRight, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const SEM_DATA = "sem-data";
const POR_DIA = 3;
const corDe = (p: PecaResumida) => opcaoDe(OPCOES_DE_STATUS, p.status)!.cor;
const nomeDoMes = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const nomeDaSemana = new Intl.DateTimeFormat("pt-BR", { weekday: "short", timeZone: "UTC" });
const aoMeioDia = (dia: string) => new Date(`${dia}T12:00:00Z`);

/**
 * O CALENDÁRIO: um mês por vez, cada cartão é uma peça na cor da etapa. Arrastar muda a data; soltar
 * em "Sem data" tira. No celular, toca-se no dia e a lista dele aparece embaixo. Ideia não entra.
 */
export function CalendarioDePecas() {
  const { pecas, linhas, canais, podeEditar, carregando, erro, tentarDeNovo } = usePecas();
  const { editar, criar } = useAcoesDasPecas();
  const router = useRouter();
  const hoje = chaveDoDia(new Date(), Intl.DateTimeFormat().resolvedOptions().timeZone);
  const [mes, setMes] = useState(() => inicioDoMes(hoje));
  const [escolhido, setEscolhido] = useState(hoje);
  const [arrastandoId, setArrastandoId] = useState<string | null>(null);
  const [expandidos, setExpandidos] = useState<ReadonlySet<string>>(() => new Set());
  const [rede, setRede] = useState("");
  const [linha, setLinha] = useState("");
  const [criando, setCriando] = useState(false);
  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
  );

  if (carregando) return <CartaoCarregando />;
  if (erro) return <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />;

  const doCalendario = pecas.filter((p) => p.status !== "ideia");
  const visiveis = doCalendario.filter(
    (p) => (!rede || p.canais.some((c) => c === rede)) && (!linha || p.linha_editorial === linha),
  );
  const porDia = new Map<string, PecaResumida[]>();
  for (const p of visiveis) {
    if (p.data_prevista) porDia.set(p.data_prevista, [...(porDia.get(p.data_prevista) ?? []), p]);
  }
  const semData = visiveis.filter((p) => !p.data_prevista);
  const doDia = porDia.get(escolhido) ?? [];
  const dias = diasDaGradeDoMes(mes);
  const arrastada = visiveis.find((p) => p.id === arrastandoId);
  const opcoesLinha = opcoesDeLinha(
    podeEditar ? linhas : [],
    doCalendario.map((p) => p.linha_editorial),
  );
  const redesDoFiltro = OPCOES_DE_CANAL.filter(
    (c) => canais.includes(c.id) || doCalendario.some((p) => p.canais.includes(c.id)),
  );
  const abrir = (p: PecaResumida) => router.push(`/app/conteudo/conteudos/${p.id}?de=calendario`);

  function aoSoltar(e: DragEndEvent) {
    setArrastandoId(null);
    const destino = e.over ? String(e.over.id) : null;
    const peca = visiveis.find((p) => p.id === e.active.id);
    if (!destino || !peca) return;
    const data = destino === SEM_DATA ? null : destino;
    if (data !== peca.data_prevista) void editar(peca.id, { data_prevista: data });
  }

  async function novaPeca() {
    setCriando(true);
    const nova = await criar({
      titulo: "Nova peça",
      status: "rascunho",
      data_prevista: escolhido,
    });
    setCriando(false);
    if (nova) abrir(nova);
  }

  const chip = (p: PecaResumida) => (
    <Chip
      key={p.id}
      peca={p}
      arrastavel={podeEditar}
      aoAbrir={() => abrir(p)}
      apagado={arrastandoId === p.id}
    />
  );

  return (
    <DndContext
      sensors={sensores}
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
                disabled={criando}
                onClick={() => void novaPeca()}
                className={cn(BOTAO_PRINCIPAL, "sm:col-span-2 lg:col-span-1")}
              >
                <Plus size={16} weight="bold" aria-hidden />
                Nova peça em {Number(escolhido.slice(8))}/{escolhido.slice(5, 7)}
              </button>
            ) : null}
          </div>

          <div className="flex items-center gap-1">
            <h2 className="min-w-0 flex-1 truncate text-lg font-semibold first-letter:uppercase">
              {nomeDoMes.format(aoMeioDia(mes))}
            </h2>
            <button
              type="button"
              onClick={() => {
                setMes(inicioDoMes(hoje));
                setEscolhido(hoje);
              }}
              className="h-11 rounded-lg px-3 text-sm font-medium hover:bg-secondary"
            >
              Hoje
            </button>
            <BotaoDoMes rotulo="Mês anterior" aoClicar={() => setMes((m) => somarMeses(m, -1))}>
              <CaretLeft size={18} aria-hidden />
            </BotaoDoMes>
            <BotaoDoMes rotulo="Próximo mês" aoClicar={() => setMes((m) => somarMeses(m, 1))}>
              <CaretRight size={18} aria-hidden />
            </BotaoDoMes>
          </div>

          <div className="overflow-hidden rounded-xl border">
            <div className="grid grid-cols-7 border-b bg-secondary/50 text-center text-xs font-medium text-muted-foreground">
              {dias.slice(0, 7).map((d) => (
                <div key={d} className="py-2">
                  {nomeDaSemana.format(aoMeioDia(d)).replace(".", "")}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {dias.map((dia) => {
                const lista = porDia.get(dia) ?? [];
                const aberto = expandidos.has(dia);
                return (
                  <Dia
                    key={dia}
                    dia={dia}
                    doMes={dia.slice(0, 7) === mes.slice(0, 7)}
                    ehHoje={dia === hoje}
                    escolhido={dia === escolhido}
                    aoEscolher={() => setEscolhido(dia)}
                    quantidade={lista.length}
                  >
                    <div className="mt-1 flex flex-wrap justify-center gap-0.5 md:hidden">
                      {lista.slice(0, 4).map((p) => (
                        <span
                          key={p.id}
                          style={{ backgroundColor: BASE_DA_COR[corDe(p)] }}
                          className="h-2 w-2 rounded-full"
                        />
                      ))}
                    </div>
                    <div className="mt-1 hidden flex-col gap-1 md:flex">
                      {(aberto ? lista : lista.slice(0, POR_DIA)).map(chip)}
                      {lista.length > POR_DIA ? (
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
                          {aberto ? "Mostrar menos" : `+${lista.length - POR_DIA}`}
                        </button>
                      ) : null}
                    </div>
                  </Dia>
                );
              })}
            </div>
          </div>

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

        <section className={cn(CARTAO, "md:hidden")}>
          <h3 className="mb-3 text-base font-semibold first-letter:uppercase">
            {diaPorExtenso(escolhido)}
          </h3>
          {doDia.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma peça neste dia.</p>
          ) : (
            <ul className="grid gap-2">
              {doDia.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => abrir(p)}
                    className="grid min-h-11 w-full gap-1.5 rounded-xl border p-3 text-left"
                  >
                    <span className="text-sm font-medium [overflow-wrap:anywhere]">
                      <span className="mr-1.5 font-mono text-muted-foreground">
                        {codigoDaPeca(p)}
                      </span>
                      {p.titulo}
                    </span>
                    <span className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <EtiquetaDoStatus status={p.status} />
                      {opcaoDe(OPCOES_DE_FORMATO, p.formato)?.rotulo}
                      {p.canais.map((c) => (
                        <IconeDoCanal key={c} canal={c} />
                      ))}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {podeEditar || semData.length > 0 ? (
          <FaixaSemData podeEditar={podeEditar} quantidade={semData.length}>
            {semData.map((p) => (
              <div key={p.id} className="w-full sm:w-56">
                {chip(p)}
              </div>
            ))}
          </FaixaSemData>
        ) : null}
      </div>
      <DragOverlay dropAnimation={null}>
        {arrastada ? (
          <div className="w-48 cursor-grabbing shadow-xl">
            <ConteudoDoChip peca={arrastada} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}

function BotaoDoMes({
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

function Dia({
  dia,
  doMes,
  ehHoje,
  escolhido,
  quantidade,
  aoEscolher,
  children,
}: {
  dia: string;
  doMes: boolean;
  ehHoje: boolean;
  escolhido: boolean;
  quantidade: number;
  aoEscolher: () => void;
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
      {children}
    </div>
  );
}

function ConteudoDoChip({ peca }: { peca: PecaResumida }) {
  const formato = opcaoDe(OPCOES_DE_FORMATO, peca.formato)?.rotulo;
  return (
    <span style={estiloDaEtiqueta(corDe(peca))} className="block rounded-md px-2 py-1 text-xs">
      <span className="block truncate font-medium">{peca.titulo}</span>
      <span className="mt-0.5 flex items-center gap-1 opacity-90">
        <span className="font-mono">{codigoDaPeca(peca)}</span>
        {peca.canais.slice(0, 4).map((c) => (
          <IconeDoCanal key={c} canal={c} tamanho={13} />
        ))}
        <span className="truncate">{formato}</span>
      </span>
    </span>
  );
}

function Chip({
  peca,
  arrastavel,
  aoAbrir,
  apagado,
}: {
  peca: PecaResumida;
  arrastavel: boolean;
  aoAbrir: () => void;
  apagado: boolean;
}) {
  const { attributes, listeners, setNodeRef } = useDraggable({
    id: peca.id,
    disabled: !arrastavel,
  });
  const status = opcaoDe(OPCOES_DE_STATUS, peca.status)!.rotulo;
  return (
    <button
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      aria-disabled={undefined}
      type="button"
      title={`${codigoDaPeca(peca)} · ${peca.titulo} · ${status}`}
      onClick={(e) => {
        e.stopPropagation();
        aoAbrir();
      }}
      className={cn(
        "block w-full min-w-0 text-left",
        arrastavel && "cursor-grab active:cursor-grabbing",
        apagado && "opacity-40",
      )}
    >
      <ConteudoDoChip peca={peca} />
      <span className="sr-only">{status}</span>
    </button>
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
