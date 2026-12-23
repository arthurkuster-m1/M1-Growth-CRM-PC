"use client";

import { useMemo, useState } from "react";

import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  CATEGORIAS_DE_GATILHO,
  GATILHOS,
  type GatilhoDoCatalogo,
} from "@/lib/automation/catalogo-de-gatilhos";
import { GRUPOS_DE_PASSO, PASSOS, type PassoDoCatalogo } from "@/lib/automation/catalogo-de-passos";
import { CaretRight, MagnifyingGlass } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { Selo, type COR } from "./icones";

interface Item {
  id: string;
  secao: keyof typeof COR;
  titulo: string;
  descricao: string;
  icone: string;
}
interface Secao {
  id: keyof typeof COR;
  titulo: string;
}

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** A gaveta da direita: seções, busca e uma linha por opção. Um toque escolhe. */
function Gaveta({
  aberta,
  onFechar,
  titulo,
  subtitulo,
  secoes,
  itens,
  onEscolher,
}: {
  aberta: boolean;
  onFechar: () => void;
  titulo: string;
  subtitulo: string;
  secoes: readonly Secao[];
  itens: readonly Item[];
  onEscolher: (id: string) => void;
}) {
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<string | null>(null);
  const fechar = () => {
    setBusca("");
    setFiltro(null);
    onFechar();
  };
  const achados = useMemo(() => {
    const termos = semAcento(busca).split(/\s+/).filter(Boolean);
    return itens.filter((i) => {
      if (termos.length === 0) return filtro === null || i.secao === filtro;
      const texto = semAcento(`${i.titulo} ${i.descricao}`);
      return termos.every((t) => texto.includes(t));
    });
  }, [busca, filtro, itens]);

  return (
    <Sheet open={aberta} onOpenChange={(a) => !a && fechar()}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-0 bg-card p-0 sm:max-w-md"
        // O teclado do celular não abre sozinho por cima da lista.
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <div className="space-y-3 border-b border-border p-4 pr-12">
          <div>
            <SheetTitle className="text-lg">{titulo}</SheetTitle>
            <SheetDescription>{subtitulo}</SheetDescription>
          </div>
          <div className="relative">
            <MagnifyingGlass
              size={18}
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar"
              aria-label="Buscar"
              className="h-11 pl-10 text-base"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[{ id: null, titulo: "Tudo" }, ...secoes].map((s) => (
              <button
                key={s.id ?? "tudo"}
                type="button"
                aria-pressed={filtro === s.id}
                onClick={() => {
                  setFiltro(s.id);
                  setBusca("");
                }}
                className={cn(
                  "min-h-9 rounded-full border border-border px-3 text-sm transition-colors",
                  filtro === s.id
                    ? "border-deep bg-deep text-deep-foreground"
                    : "bg-card hover:bg-secondary",
                )}
              >
                {s.titulo}
              </button>
            ))}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 pb-6">
          {achados.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">
              Nada encontrado com esse nome.
            </p>
          )}
          {secoes.map((s) => {
            const daSecao = achados.filter((i) => i.secao === s.id);
            if (daSecao.length === 0) return null;
            return (
              <section key={s.id} aria-label={s.titulo}>
                <h3 className="px-3 pt-4 pb-1 text-sm font-semibold text-muted-foreground">
                  {s.titulo}
                </h3>
                {daSecao.map((i) => (
                  <button
                    key={i.id}
                    type="button"
                    data-testid={`opcao-${i.id}`}
                    onClick={() => {
                      onEscolher(i.id);
                      fechar();
                    }}
                    className="group flex w-full items-center gap-3 rounded-xl p-3 text-left transition-colors hover:bg-secondary"
                  >
                    <Selo icone={i.icone} cor={i.secao} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-medium">{i.titulo}</span>
                      <span className="block text-sm text-muted-foreground">{i.descricao}</span>
                    </span>
                    <CaretRight size={16} aria-hidden className="text-muted-foreground" />
                  </button>
                ))}
              </section>
            );
          })}
        </div>
      </SheetContent>
    </Sheet>
  );
}

const ITENS_DE_GATILHO: Item[] = GATILHOS.map((g) => ({ ...g, secao: g.categoria }));
const ITENS_DE_PASSO: Item[] = PASSOS.map((p) => ({ ...p, secao: p.grupo }));

export function GavetaDeGatilhos({
  aberta,
  onFechar,
  onEscolher,
}: {
  aberta: boolean;
  onFechar: () => void;
  onEscolher: (g: GatilhoDoCatalogo) => void;
}) {
  return (
    <Gaveta
      aberta={aberta}
      onFechar={onFechar}
      titulo="O que dispara esta automação?"
      subtitulo="O gatilho é o acontecimento que faz tudo começar."
      secoes={CATEGORIAS_DE_GATILHO}
      itens={ITENS_DE_GATILHO}
      onEscolher={(id) => onEscolher(GATILHOS.find((g) => g.id === id)!)}
    />
  );
}

export function GavetaDePassos({
  aberta,
  onFechar,
  onEscolher,
}: {
  aberta: boolean;
  onFechar: () => void;
  onEscolher: (p: PassoDoCatalogo) => void;
}) {
  return (
    <Gaveta
      aberta={aberta}
      onFechar={onFechar}
      titulo="O que acontece depois?"
      subtitulo="Escolha o próximo passo da automação."
      secoes={GRUPOS_DE_PASSO}
      itens={ITENS_DE_PASSO}
      onEscolher={(id) => onEscolher(PASSOS.find((p) => p.id === id)!)}
    />
  );
}
