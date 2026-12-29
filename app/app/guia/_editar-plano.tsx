"use client";

import { useId, useState, type ReactNode } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { TITULO_DO_FOCO, type Caminho } from "@/lib/guia/caminho";
import { TIRADA, type ItemDoGuia } from "@/lib/guia/lista-unica";
import {
  FOCOS,
  ehMinhaTarefa,
  limparPlano,
  novaEtapa,
  novaTarefa,
  planoDoRascunho,
  type EtapaNoRascunho,
  type Foco,
  type PlanoEditado,
} from "@/lib/guia/plano-editado";
import type { DaSemana } from "@/lib/guia/semana";
import { ArrowCounterClockwise, ArrowDown, ArrowUp, CaretDown, Plus, X } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const CAMPO = "w-full rounded-xl border bg-background px-3 text-base";
const PRIMARIO =
  "inline-flex min-h-12 items-center justify-center rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground";
const SECUNDARIO =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border bg-card px-4 text-base font-semibold hover:bg-secondary";
const QUADRADO =
  "grid size-11 shrink-0 place-items-center rounded-xl border bg-card hover:bg-secondary disabled:opacity-40";

function Campo({ rotulo, children }: { rotulo: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-base font-medium">
        {rotulo}
      </label>
      {children(id)}
    </div>
  );
}

/** EDITAR O FOCO AGORA: qual é, com que nome e por quê. Campo vazio = o texto do app. */
export function EditarFoco({
  caminho: c,
  plano,
  aoSalvar,
  aoFechar,
}: {
  caminho: Pick<Caminho, "foco" | "focoSugerido" | "titulo" | "motivo">;
  plano: PlanoEditado;
  aoSalvar: (p: PlanoEditado | null) => void;
  aoFechar: () => void;
}) {
  const [id, setId] = useState<Foco | "">(plano.foco?.id ?? "");
  const [titulo, setTitulo] = useState(plano.foco?.titulo ?? "");
  const [texto, setTexto] = useState(plano.foco?.texto ?? "");
  const escolhido = id || c.focoSugerido;
  const salvar = (foco: PlanoEditado["foco"]) => {
    aoSalvar(limparPlano({ ...plano, foco }));
    aoFechar();
  };
  return (
    <Dialog open onOpenChange={(aberto) => !aberto && aoFechar()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-left text-xl">Editar o foco</DialogTitle>
          <DialogDescription className="text-left text-base">
            Trocar o foco refaz as tarefas do plano. O nome e o texto são seus: deixe vazio para
            usar os do app.
          </DialogDescription>
        </DialogHeader>
        <Campo rotulo="Foco agora">
          {(campo) => (
            <div className="relative">
              <SelectDoApp
                id={campo}
                aria-label="Foco agora"
                value={id}
                onChange={(e) => setId(e.target.value as Foco | "")}
                className={cn(CAMPO, "min-h-12 py-2 text-foreground lg:pr-10")}
              >
                <option value="">Sugerido: {TITULO_DO_FOCO[c.focoSugerido]}</option>
                {FOCOS.filter((f) => f !== c.focoSugerido || f === id).map((f) => (
                  <option key={f} value={f}>
                    {TITULO_DO_FOCO[f]}
                  </option>
                ))}
              </SelectDoApp>
              <CaretDown
                size={18}
                aria-hidden
                className="pointer-events-none absolute top-1/2 right-3 hidden -translate-y-1/2 lg:block"
              />
            </div>
          )}
        </Campo>
        <Campo rotulo="Nome do foco">
          {(campo) => (
            <input
              id={campo}
              value={titulo}
              maxLength={120}
              placeholder={TITULO_DO_FOCO[escolhido]}
              onChange={(e) => setTitulo(e.target.value)}
              className={cn(CAMPO, "h-12")}
            />
          )}
        </Campo>
        <Campo rotulo="Por que este é o foco">
          {(campo) => (
            <textarea
              id={campo}
              value={texto}
              maxLength={600}
              rows={4}
              placeholder="O app escreve com os números da empresa."
              onChange={(e) => setTexto(e.target.value)}
              className={cn(CAMPO, "py-3 leading-relaxed")}
            />
          )}
        </Campo>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            className={cn(PRIMARIO, "sm:order-2", !plano.foco && "sm:col-span-2")}
            onClick={() => salvar({ ...(id ? { id } : {}), titulo, texto })}
          >
            Salvar foco
          </button>
          {plano.foco ? (
            <button type="button" className={SECUNDARIO} onClick={() => salvar(undefined)}>
              <ArrowCounterClockwise size={18} aria-hidden />
              Voltar ao sugerido
            </button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const doProjeto = (p: NonNullable<DaSemana["foco"]>, fora: boolean): EtapaNoRascunho => ({
  id: p.id,
  titulo: p.titulo,
  porque: p.porque,
  tituloDoApp: p.tituloDoApp,
  porqueDoApp: p.porqueDoApp,
  fora,
  tarefas: p.itens.map((i) => ({ id: i.id, titulo: i.titulo, fora: false })),
});

/**
 * EDITAR O PLANO: a ordem das etapas (a primeira aberta é o foco da semana), o nome e o porquê de cada uma, as
 * tarefas que entram, e as etapas da pessoa. Nada muda até "Salvar plano".
 */
export function EditarPlano({
  semana: s,
  itens,
  plano,
  usados,
  aberta,
  aoSalvar,
  aoFechar,
}: {
  semana: DaSemana;
  /** Todas as linhas do Guia: daqui saem as que a pessoa já tirou. */
  itens: readonly ItemDoGuia[];
  plano: PlanoEditado;
  /** Ids que já viraram tarefa: não se reaproveitam. */
  usados: readonly string[];
  /** A etapa que já abre para editar. */
  aberta?: string;
  aoSalvar: (p: PlanoEditado | null) => void;
  aoFechar: () => void;
}) {
  const [etapas, setEtapas] = useState<EtapaNoRascunho[]>(() => [
    ...[...(s.foco ? [s.foco] : []), ...s.depois, ...s.prontos].map((p) => doProjeto(p, false)),
    ...s.fora.map((p) => doProjeto(p, true)),
  ]);
  const [tiradas, setTiradas] = useState(() => itens.filter((i) => i.recolhida === TIRADA));
  const [editando, setEditando] = useState<string | null>(aberta ?? null);
  /** Todo id que já existiu nesta janela, para o próximo não repetir. */
  const [vistos, setVistos] = useState<readonly string[]>(() => [
    ...usados,
    ...itens.map((i) => i.id),
    ...(plano.minhas ?? []).map((t) => t.id),
  ]);
  const prontas = new Set(s.prontos.map((p) => p.id));
  const noPlano = etapas.filter((e) => !e.fora);
  const fora = etapas.filter((e) => e.fora);
  const focoId = noPlano.find((e) => !prontas.has(e.id))?.id;

  const mudar = (id: string, m: Partial<EtapaNoRascunho>) =>
    setEtapas((antes) => antes.map((e) => (e.id === id ? { ...e, ...m } : e)));
  const mover = (id: string, passo: 1 | -1) =>
    setEtapas(() => {
      const lista = [...noPlano];
      const i = lista.findIndex((e) => e.id === id);
      const j = i + passo;
      if (j < 0 || j >= lista.length) return etapas;
      [lista[i], lista[j]] = [lista[j]!, lista[i]!];
      return [...lista, ...fora];
    });
  const criarEtapa = () => {
    const id = novaEtapa([...etapas.map((e) => e.id), ...Object.keys(plano.etapas ?? {})]);
    if (!id) return;
    const nova = { id, titulo: "", porque: "", tituloDoApp: "", porqueDoApp: "", fora: false };
    setEtapas([...noPlano, { ...nova, tarefas: [] }, ...fora]);
    setEditando(id);
  };
  const criarTarefa = (etapa: EtapaNoRascunho) => {
    const id = novaTarefa(vistos);
    if (!id) return;
    setVistos((v) => [...v, id]);
    mudar(etapa.id, { tarefas: [...etapa.tarefas, { id, titulo: "", fora: false }] });
  };
  const semNome = noPlano.some((e) => !e.titulo.trim());

  function salvar() {
    const voltaram = new Set(
      itens.filter((i) => i.recolhida === TIRADA && !tiradas.includes(i)).map((i) => i.id),
    );
    aoSalvar(
      planoDoRascunho(
        { ...plano, tiradas: plano.tiradas?.filter((id) => !voltaram.has(id)) },
        etapas,
        s.ordemDoApp,
      ),
    );
    aoFechar();
  }

  return (
    <Dialog open onOpenChange={(abre) => !abre && aoFechar()}>
      <DialogContent
        // O foco vai para a janela: num campo, o celular abriria o teclado sozinho.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="flex max-h-[calc(100dvh-1.5rem)] max-w-3xl flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="border-b px-4 pt-5 pr-14 pb-4 sm:px-6">
          <DialogTitle className="text-left text-xl font-bold sm:text-2xl">
            Editar o plano
          </DialogTitle>
          <DialogDescription className="text-left text-base">
            A primeira etapa em aberto é o foco da semana. As outras seguem na ordem.
          </DialogDescription>
        </DialogHeader>

        <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto bg-secondary/50 p-3 sm:p-5">
          <ol aria-label="Etapas do plano" className="grid gap-3">
            {noPlano.map((e, i) => (
              <EtapaDoEditor
                key={e.id}
                etapa={e}
                numero={i + 1}
                situacao={e.id === focoId ? "Foco da semana" : prontas.has(e.id) ? "Pronta" : null}
                aberta={editando === e.id}
                aoAbrir={() => setEditando(editando === e.id ? null : e.id)}
                aoSubir={i > 0 ? () => mover(e.id, -1) : undefined}
                aoDescer={i < noPlano.length - 1 ? () => mover(e.id, 1) : undefined}
                aoMudar={(m) => mudar(e.id, m)}
                aoCriarTarefa={() => criarTarefa(e)}
                aoTirar={() =>
                  // A etapa nova e vazia some de vez; as outras ficam guardadas em "Fora do plano".
                  e.tituloDoApp === "" && !e.titulo.trim() && e.tarefas.length === 0
                    ? setEtapas(etapas.filter((x) => x.id !== e.id))
                    : setEtapas([
                        ...noPlano.filter((x) => x.id !== e.id),
                        ...fora,
                        { ...e, fora: true },
                      ])
                }
              />
            ))}
          </ol>
          <button type="button" onClick={criarEtapa} className={cn(SECUNDARIO, "border-dashed")}>
            <Plus size={18} weight="bold" aria-hidden />
            Acrescentar etapa
          </button>

          {fora.length > 0 ? (
            <Guardadas
              titulo="Etapas fora do plano"
              linhas={fora.map((e) => ({ id: e.id, titulo: e.titulo || "Etapa sem nome" }))}
              aoVoltar={(id) =>
                setEtapas([
                  ...noPlano,
                  { ...fora.find((e) => e.id === id)!, fora: false },
                  ...fora.filter((e) => e.id !== id),
                ])
              }
            />
          ) : null}
          {tiradas.length > 0 ? (
            <Guardadas
              titulo="Tarefas que você tirou"
              linhas={tiradas}
              aoVoltar={(id) => setTiradas(tiradas.filter((t) => t.id !== id))}
            />
          ) : null}
          {plano.ordem || plano.etapas || plano.minhas || plano.tiradas ? (
            <button
              type="button"
              className={SECUNDARIO}
              onClick={() => {
                aoSalvar(limparPlano({ foco: plano.foco }));
                aoFechar();
              }}
            >
              <ArrowCounterClockwise size={18} aria-hidden />
              Voltar ao plano do app
            </button>
          ) : null}
        </div>

        <div className="grid gap-2 border-t p-3 sm:grid-cols-2 sm:px-6 sm:py-4">
          <button
            type="button"
            className={cn(PRIMARIO, "disabled:opacity-50 sm:order-2")}
            disabled={semNome}
            onClick={salvar}
          >
            {semNome ? "Dê nome a todas as etapas" : "Salvar plano"}
          </button>
          <button type="button" className={SECUNDARIO} onClick={aoFechar}>
            Cancelar
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function EtapaDoEditor({
  etapa: e,
  numero,
  situacao,
  aberta,
  aoAbrir,
  aoSubir,
  aoDescer,
  aoMudar,
  aoCriarTarefa,
  aoTirar,
}: {
  etapa: EtapaNoRascunho;
  numero: number;
  situacao: string | null;
  aberta: boolean;
  aoAbrir: () => void;
  aoSubir?: () => void;
  aoDescer?: () => void;
  aoMudar: (m: Partial<EtapaNoRascunho>) => void;
  aoCriarTarefa: () => void;
  aoTirar: () => void;
}) {
  const nome = e.titulo.trim() || "Etapa nova";
  const quantas = e.tarefas.filter((t) => !t.fora).length;
  const tarefa = (id: string, m: Partial<EtapaNoRascunho["tarefas"][number]>) =>
    aoMudar({ tarefas: e.tarefas.map((t) => (t.id === id ? { ...t, ...m } : t)) });
  return (
    <li
      className={cn(
        "overflow-hidden rounded-2xl border bg-card",
        situacao === "Foco da semana" && "border-2 border-primary",
      )}
    >
      <div className="flex items-center gap-2 p-3">
        <button
          type="button"
          aria-expanded={aberta}
          onClick={aoAbrir}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-base font-bold tabular-nums">
            {numero}
          </span>
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="text-base leading-snug font-semibold">{nome}</span>
            <span className="text-sm text-muted-foreground">
              {situacao ? `${situacao} · ` : ""}
              {quantas} {quantas === 1 ? "tarefa" : "tarefas"}
            </span>
          </span>
          <CaretDown
            size={18}
            aria-hidden
            className={cn("shrink-0 transition-transform max-sm:hidden", aberta && "rotate-180")}
          />
        </button>
        <button
          type="button"
          aria-label={`Subir: ${nome}`}
          disabled={!aoSubir}
          onClick={aoSubir}
          className={QUADRADO}
        >
          <ArrowUp size={18} aria-hidden />
        </button>
        <button
          type="button"
          aria-label={`Descer: ${nome}`}
          disabled={!aoDescer}
          onClick={aoDescer}
          className={QUADRADO}
        >
          <ArrowDown size={18} aria-hidden />
        </button>
      </div>
      {aberta ? (
        <div className="grid gap-4 border-t p-4">
          <Campo rotulo="Nome da etapa">
            {(campo) => (
              <input
                id={campo}
                value={e.titulo}
                maxLength={120}
                placeholder={e.tituloDoApp || "Ex.: Gravar o vídeo de vendas"}
                onChange={(x) => aoMudar({ titulo: x.target.value })}
                className={cn(CAMPO, "h-12")}
              />
            )}
          </Campo>
          <Campo rotulo="Por quê">
            {(campo) => (
              <textarea
                id={campo}
                value={e.porque}
                maxLength={300}
                rows={2}
                placeholder={e.porqueDoApp || "O que esta etapa destrava."}
                onChange={(x) => aoMudar({ porque: x.target.value })}
                className={cn(CAMPO, "py-2.5 leading-relaxed")}
              />
            )}
          </Campo>
          <div className="grid gap-2">
            <span className="text-base font-medium">Tarefas</span>
            <ul className="grid gap-2">
              {e.tarefas.map((t) => (
                <li key={t.id} className="flex items-center gap-2">
                  {ehMinhaTarefa(t.id) ? (
                    <input
                      aria-label="Título da tarefa"
                      value={t.titulo}
                      maxLength={200}
                      placeholder="O que precisa ser feito"
                      onChange={(x) => tarefa(t.id, { titulo: x.target.value })}
                      disabled={t.fora}
                      className={cn(CAMPO, "h-11 min-w-0 flex-1", t.fora && "line-through")}
                    />
                  ) : (
                    <span
                      className={cn(
                        "flex min-h-11 min-w-0 flex-1 items-center rounded-xl bg-secondary px-3 py-2 text-base leading-snug",
                        t.fora && "text-muted-foreground line-through",
                      )}
                    >
                      {t.titulo}
                    </span>
                  )}
                  <button
                    type="button"
                    aria-label={`${t.fora ? "Colocar de volta" : "Tirar"}: ${t.titulo || "tarefa nova"}`}
                    onClick={() => tarefa(t.id, { fora: !t.fora })}
                    className={QUADRADO}
                  >
                    {t.fora ? (
                      <ArrowCounterClockwise size={18} aria-hidden />
                    ) : (
                      <X size={18} aria-hidden />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={aoCriarTarefa} className={SECUNDARIO}>
              <Plus size={18} weight="bold" aria-hidden />
              Acrescentar tarefa
            </button>
            <button type="button" onClick={aoTirar} className={SECUNDARIO}>
              <X size={18} aria-hidden />
              Tirar do plano
            </button>
          </div>
        </div>
      ) : null}
    </li>
  );
}

function Guardadas({
  titulo,
  linhas,
  aoVoltar,
}: {
  titulo: string;
  linhas: ReadonlyArray<{ id: string; titulo: string }>;
  aoVoltar: (id: string) => void;
}) {
  return (
    <section aria-label={titulo} className="overflow-hidden rounded-2xl border bg-card">
      <h3 className="border-b px-4 py-3 text-base font-semibold">{titulo}</h3>
      <ul className="divide-y">
        {linhas.map((l) => (
          <li key={l.id} className="flex items-center gap-3 px-4 py-2.5">
            <span className="min-w-0 flex-1 text-base leading-snug">{l.titulo}</span>
            <button
              type="button"
              aria-label={`Colocar de volta: ${l.titulo}`}
              onClick={() => aoVoltar(l.id)}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border px-3 text-base font-medium hover:bg-secondary"
            >
              <ArrowCounterClockwise size={18} aria-hidden />
              Voltar
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
