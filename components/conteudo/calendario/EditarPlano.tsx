"use client";

import { useState } from "react";

import { nomeDoPedido } from "@/components/conteudo/calendario/DiaDoCalendario";
import { corDaLinha } from "@/components/conteudo/LinhaEditorial";
import { BOTAO, BOTAO_PRINCIPAL, CAMPO, diaCurto, IconeDoCanal } from "@/components/conteudo/Pecas";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SeletorMultiplo } from "@/components/motor/SeletorMultiplo";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import type { DadosDoPlanejamento } from "@/hooks/conteudo/usePlanejamento";
import {
  opcaoDe,
  OPCOES_DE_CANAL,
  OPCOES_DE_FORMATO,
  type CanalDaPeca,
  type FormatoDaPeca,
} from "@/lib/conteudo/pecas";
import {
  DIAS_DO_PLANO,
  diaDoPlano,
  domingoDaSemana,
  MAXIMO_NO_PLANO,
  porInicio,
  type EntradaDoPlano,
  type ItemDoPlano,
  type PlanoDeConteudo,
} from "@/lib/conteudo/planejamento";
import { somarDias } from "@/lib/inicio/datas";
import { randomId } from "@/lib/random-id";
import { Plus, X } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const ATALHOS = [
  { rotulo: "Segunda a sexta", dias: [1, 2, 3, 4, 5] },
  { rotulo: "Todos os dias", dias: [0, 1, 2, 3, 4, 5, 6] },
];

/** O PLANO DA SEMANA: o que cada dia pede, e a partir de quando. O passado nunca muda. */
export function EditarPlano({
  dados,
  base,
  canais,
  aoSalvar,
  aoFechar,
}: {
  dados: DadosDoPlanejamento;
  /** O plano de onde se parte: o de hoje, ou um que ainda vai começar. */
  base: PlanoDeConteudo | null;
  canais: readonly CanalDaPeca[];
  aoSalvar: (entrada: EntradaDoPlano) => Promise<boolean>;
  aoFechar: () => void;
}) {
  const { hoje, linhas, planos } = dados;
  const futuro = base !== null && base.inicio > hoje;
  const proximoDomingo = somarDias(domingoDaSemana(hoje), 7);
  const [itens, setItens] = useState<ItemDoPlano[]>(base?.itens ?? []);
  const [nome, setNome] = useState(base?.nome ?? "");
  const [inicio, setInicio] = useState(futuro ? base.inicio : hoje);
  const [formato, setFormato] = useState<string>("video_curto");
  const [linha, setLinha] = useState("");
  const [redes, setRedes] = useState<CanalDaPeca[]>([]);
  const [dias, setDias] = useState<number[]>([]);
  const [salvando, setSalvando] = useState(false);

  const seguinte = porInicio(planos).find((p) => p.inicio > inicio);
  const inicioValido = /^\d{4}-\d{2}-\d{2}$/.test(inicio) && inicio >= hoje;
  const cabem = itens.length + dias.length <= MAXIMO_NO_PLANO;

  const adicionar = () => {
    setItens((atuais) => [
      ...atuais,
      ...dias.map((dia) => ({
        id: randomId(),
        dia,
        formato: (formato || null) as FormatoDaPeca | null,
        linha_id: linha || null,
        canais: redes,
      })),
    ]);
  };
  const salvar = async () => {
    setSalvando(true);
    const deu = await aoSalvar({ inicio, nome, itens });
    setSalvando(false);
    if (deu) aoFechar();
  };

  return (
    <Dialog open onOpenChange={(a) => (a ? null : aoFechar())}>
      <DialogContent className="grid-cols-1 p-4 sm:max-w-5xl sm:p-6">
        <DialogTitle className="pr-8">Plano da semana</DialogTitle>
        <DialogDescription>
          Diga o que cada dia pede. O plano se repete toda semana até você mudar.
        </DialogDescription>

        <div className="grid grid-cols-1 gap-3 rounded-2xl border bg-card p-3 sm:p-4">
          <h3 className="text-base font-semibold">Adicionar ao plano</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="grid content-start gap-1 text-sm">
              O que publicar
              <SelectDoApp
                aria-label="O que publicar"
                value={formato}
                onChange={(e) => setFormato(e.target.value)}
                className="min-h-11 w-full"
              >
                {OPCOES_DE_FORMATO.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.rotulo}
                  </option>
                ))}
                <option value="">Qualquer formato</option>
              </SelectDoApp>
            </label>
            <label className="grid content-start gap-1 text-sm">
              Linha editorial (se quiser)
              <SelectDoApp
                aria-label="Linha editorial"
                value={linha}
                onChange={(e) => setLinha(e.target.value)}
                className="min-h-11 w-full"
              >
                <option value="">Qualquer linha</option>
                {linhas.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nome}
                  </option>
                ))}
              </SelectDoApp>
            </label>
            <div className="grid content-start gap-1 text-sm">
              Redes (se quiser)
              <div className="flex min-h-11 items-center rounded-xl border bg-background px-1 [&>*]:flex-1">
                <SeletorMultiplo
                  opcoes={OPCOES_DE_CANAL.filter((c) => canais.includes(c.id))}
                  valorIds={redes}
                  podeEditar
                  rotulo="Redes"
                  aoMudar={(ids) => setRedes(ids as CanalDaPeca[])}
                />
              </div>
            </div>
          </div>
          <fieldset className="grid gap-2">
            <legend className="mb-1 text-sm">Em quais dias</legend>
            <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
              {DIAS_DO_PLANO.map((d, i) => {
                const ligado = dias.includes(i);
                return (
                  <button
                    key={d}
                    type="button"
                    aria-pressed={ligado}
                    onClick={() =>
                      setDias((v) => (ligado ? v.filter((x) => x !== i) : [...v, i].sort()))
                    }
                    className={cn(
                      "min-h-11 rounded-xl border px-1 text-sm font-medium",
                      ligado
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-background hover:bg-secondary",
                    )}
                  >
                    {d}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {ATALHOS.map((a) => (
                <button
                  key={a.rotulo}
                  type="button"
                  onClick={() => setDias(a.dias)}
                  className="min-h-11 rounded-lg px-2 text-sm text-primary underline-offset-2 hover:underline"
                >
                  {a.rotulo}
                </button>
              ))}
              <button
                type="button"
                disabled={dias.length === 0 || !cabem}
                onClick={adicionar}
                className={cn(BOTAO, "max-sm:w-full sm:ml-auto")}
              >
                <Plus size={16} aria-hidden />
                {dias.length > 1 ? `Adicionar em ${dias.length} dias` : "Adicionar"}
              </button>
            </div>
          </fieldset>
        </div>

        <div className="overflow-x-auto rounded-2xl border bg-card">
          <div className="grid grid-cols-1 divide-y sm:min-w-[52rem] sm:grid-cols-7 sm:divide-x sm:divide-y-0">
            {DIAS_DO_PLANO.map((d, i) => {
              const doDia = itens.filter((x) => x.dia === i);
              return (
                <section key={d} className="grid min-w-0 content-start gap-2 p-2.5" aria-label={d}>
                  <h3 className="text-sm font-semibold">{d}</h3>
                  {doDia.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Livre</p>
                  ) : (
                    doDia.map((x) => {
                      const nomeDaLinha = linhas.find((l) => l.id === x.linha_id)?.nome;
                      return (
                        <div
                          key={x.id}
                          className="flex min-w-0 items-start gap-1 rounded-lg bg-secondary/60 p-1.5"
                        >
                          <div className="grid min-w-0 flex-1 justify-items-start gap-1">
                            <Etiqueta cor={opcaoDe(OPCOES_DE_FORMATO, x.formato)?.cor ?? "gray"}>
                              {nomeDoPedido(x)}
                            </Etiqueta>
                            {nomeDaLinha ? (
                              <Etiqueta cor={corDaLinha(nomeDaLinha)}>{nomeDaLinha}</Etiqueta>
                            ) : null}
                            {x.canais.length > 0 ? (
                              <span className="flex flex-wrap gap-1 text-muted-foreground">
                                {x.canais.map((c) => (
                                  <IconeDoCanal key={c} canal={c} />
                                ))}
                              </span>
                            ) : null}
                          </div>
                          <button
                            type="button"
                            aria-label={`Tirar ${nomeDoPedido(x)} de ${d}`}
                            onClick={() => setItens((v) => v.filter((y) => y.id !== x.id))}
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-md hover:bg-card max-sm:h-11 max-sm:w-11"
                          >
                            <X size={14} aria-hidden />
                          </button>
                        </div>
                      );
                    })
                  )}
                </section>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <label className="grid content-start gap-1 text-sm">
            Nome deste período (se quiser)
            <input
              value={nome}
              maxLength={80}
              placeholder="Ex.: Um post por dia"
              onChange={(e) => setNome(e.target.value)}
              className={CAMPO}
            />
          </label>
          <div className="grid content-start gap-1 text-sm">
            Vale a partir de
            {futuro ? (
              <p className="flex min-h-11 items-center text-base font-medium">
                {diaCurto(base.inicio)}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-[auto_auto_1fr]">
                {[
                  { rotulo: "Hoje", dia: hoje },
                  { rotulo: `Domingo, ${diaCurto(proximoDomingo)}`, dia: proximoDomingo },
                ].map((o) => (
                  <button
                    key={o.dia}
                    type="button"
                    aria-pressed={inicio === o.dia}
                    onClick={() => setInicio(o.dia)}
                    className={cn(
                      "min-h-11 rounded-xl border px-3 text-sm font-medium",
                      inicio === o.dia
                        ? "border-primary bg-primary text-primary-foreground"
                        : "bg-card hover:bg-secondary",
                    )}
                  >
                    {o.rotulo}
                  </button>
                ))}
                <input
                  type="date"
                  min={hoje}
                  value={inicio}
                  aria-label="Outro dia para começar"
                  onChange={(e) => setInicio(e.target.value)}
                  className={cn(CAMPO, "col-span-2 sm:col-span-1")}
                />
              </div>
            )}
          </div>
        </div>
        <p className="rounded-xl bg-secondary/50 p-3 text-sm">
          {!inicioValido
            ? "Escolha hoje ou um dia à frente."
            : `São ${itens.length} por semana. ${
                planos.some((p) => p.inicio < inicio)
                  ? "O que vem antes desse dia continua com o plano que valia. "
                  : ""
              }${seguinte ? `Vale até ${diaCurto(somarDias(seguinte.inicio, -1))}, quando começa o próximo plano.` : ""}`}
          {inicioValido && inicio > hoje && diaDoPlano(inicio) !== 0
            ? " Esse dia cai no meio de uma semana."
            : ""}
        </p>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
          <button type="button" onClick={aoFechar} className={BOTAO}>
            Cancelar
          </button>
          <button
            type="button"
            disabled={salvando || !inicioValido || (itens.length === 0 && planos.length === 0)}
            onClick={() => void salvar()}
            className={BOTAO_PRINCIPAL}
          >
            Salvar plano
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
