"use client";

import Link from "next/link";
import { useState } from "react";

import { Selo } from "@/components/automacoes/icones";
import { semChaves } from "@/components/automacoes/editor/resumo";
import { Button } from "@/components/ui/button";
import {
  CATEGORIAS_DE_GATILHO,
  gatilhoDoConfig,
  type CategoriaDeGatilho,
} from "@/lib/automation/catalogo-de-gatilhos";
import { passoPorId } from "@/lib/automation/catalogo-de-passos";
import {
  MODELOS_DE_AUTOMACAO,
  categoriaDoModelo,
  precisaDeCanal,
  type ModeloDeAutomacao,
  type PassoDoModelo,
} from "@/lib/automation/modelos-de-automacao";
import { CaretDown } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const PRIMEIROS = 6;

/** Os modelos em linhas: abrir mostra o que cada um faz, e um botão o usa como molde. */
export function ModelosProntos({
  temCanal,
  criando,
  onUsar,
}: {
  /** `null` = ainda não sabemos. */
  temCanal: boolean | null;
  criando: string | null;
  onUsar: (m: ModeloDeAutomacao) => void;
}) {
  const [aberto, setAberto] = useState<string | null>(null);
  const [categoria, setCategoria] = useState<CategoriaDeGatilho | null>(null);
  const [todos, setTodos] = useState(false);

  const comModelo = CATEGORIAS_DE_GATILHO.filter((c) =>
    MODELOS_DE_AUTOMACAO.some((m) => categoriaDoModelo(m) === c.id),
  );
  const filtrados = MODELOS_DE_AUTOMACAO.filter(
    (m) => !categoria || categoriaDoModelo(m) === categoria,
  );
  const visiveis = todos || categoria ? filtrados : filtrados.slice(0, PRIMEIROS);

  return (
    <section
      className="overflow-hidden rounded-2xl border border-border bg-card"
      aria-labelledby="titulo-modelos"
    >
      <div className="space-y-3 border-b border-border p-4">
        <div>
          <h2 id="titulo-modelos" className="text-lg font-bold tracking-tight">
            Modelos prontos
          </h2>
          <p className="text-sm text-muted-foreground">
            Abra para ver o que cada um faz. Ao usar, ele vira uma automação sua, desligada, para
            você ajustar.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[{ id: null, titulo: "Todos" }, ...comModelo].map((c) => (
            <button
              key={c.id ?? "todos"}
              type="button"
              aria-pressed={categoria === c.id}
              onClick={() => setCategoria(c.id)}
              className={cn(
                "min-h-9 rounded-full border px-3 text-sm transition-colors",
                categoria === c.id
                  ? "border-deep bg-deep text-deep-foreground"
                  : "border-border bg-card hover:bg-secondary",
              )}
            >
              {c.titulo}
            </button>
          ))}
        </div>
      </div>
      <ul className="divide-y divide-border">
        {visiveis.map((m) => {
          const g = gatilhoDoConfig(m.gatilho);
          const abertoAgora = aberto === m.id;
          return (
            <li key={m.id}>
              <button
                type="button"
                aria-expanded={abertoAgora}
                onClick={() => setAberto(abertoAgora ? null : m.id)}
                data-testid={`modelo-${m.id}`}
                className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-secondary/60"
              >
                <Selo icone={g?.icone ?? "Lightning"} cor={g?.categoria ?? "outras"} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{m.titulo}</span>
                  <span
                    className={cn(
                      "block text-sm text-muted-foreground",
                      !abertoAgora && "line-clamp-1",
                    )}
                  >
                    {m.descricao}
                  </span>
                </span>
                {m.bomPara && (
                  <span className="hidden shrink-0 text-sm text-muted-foreground lg:block">
                    {m.bomPara}
                  </span>
                )}
                <CaretDown
                  size={18}
                  aria-hidden
                  className={cn(
                    "shrink-0 text-muted-foreground transition-transform",
                    abertoAgora && "rotate-180",
                  )}
                />
              </button>
              {abertoAgora && (
                <Detalhe
                  m={m}
                  semCanal={precisaDeCanal(m) && temCanal === false}
                  criando={criando === m.id}
                  bloqueado={criando !== null || (precisaDeCanal(m) && temCanal !== true)}
                  onUsar={() => onUsar(m)}
                />
              )}
            </li>
          );
        })}
      </ul>
      {!categoria && MODELOS_DE_AUTOMACAO.length > PRIMEIROS && (
        <div className="border-t border-border p-2">
          <Button
            type="button"
            variant="ghost"
            className="h-11 w-full"
            onClick={() => setTodos((v) => !v)}
          >
            {todos ? "Mostrar menos" : `Ver todos os ${MODELOS_DE_AUTOMACAO.length} modelos`}
          </Button>
        </div>
      )}
    </section>
  );
}

function Detalhe({
  m,
  semCanal,
  criando,
  bloqueado,
  onUsar,
}: {
  m: ModeloDeAutomacao;
  semCanal: boolean;
  criando: boolean;
  bloqueado: boolean;
  onUsar: () => void;
}) {
  const g = gatilhoDoConfig(m.gatilho);
  return (
    <div className="space-y-4 bg-secondary/40 px-4 py-4 sm:pl-[68px]">
      <ol className="space-y-0">
        <Linha
          icone={g?.icone ?? "Lightning"}
          cor={g?.categoria ?? "outras"}
          titulo={g?.titulo ?? ""}
          rotulo="Quando"
        />
        <Passos passos={m.passos} />
      </ol>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          className="h-11"
          disabled={bloqueado}
          onClick={onUsar}
          data-testid={`usar-${m.id}`}
        >
          {criando ? "Criando…" : "Usar como molde"}
        </Button>
        {semCanal && (
          <p className="text-sm text-warning-fg">
            Este modelo envia WhatsApp.{" "}
            <Link href="/app/connections" className="font-medium underline">
              Conecte um número
            </Link>{" "}
            para usar.
          </p>
        )}
      </div>
    </div>
  );
}

function Passos({ passos }: { passos: PassoDoModelo[] }) {
  return passos.map((p, i) => {
    const c = passoPorId(p.passo);
    const texto = typeof p.config?.template === "string" ? semChaves(p.config.template) : null;
    return (
      <li key={i}>
        <Linha
          icone={c?.icone ?? "Lightning"}
          cor={c?.grupo ?? "crm"}
          titulo={p.nome}
          texto={texto}
          comoDiv
        />
        {p.caminhos?.map((r) => (
          <div key={r.saida} className="ml-4 border-l-2 border-border-strong pb-2 pl-4">
            <p className="pt-1 text-sm font-semibold text-muted-foreground">{r.rotulo}</p>
            <ol>
              <Passos passos={r.passos} />
            </ol>
          </div>
        ))}
      </li>
    );
  });
}

function Linha({
  icone,
  cor,
  titulo,
  texto,
  rotulo,
  comoDiv,
}: {
  icone: string;
  cor: React.ComponentProps<typeof Selo>["cor"];
  titulo: string;
  texto?: string | null;
  rotulo?: string;
  comoDiv?: boolean;
}) {
  const Tag = comoDiv ? "div" : "li";
  return (
    <Tag className="flex items-start gap-3 py-1.5">
      <Selo icone={icone} cor={cor} size={32} />
      <span className="min-w-0 pt-1">
        <span className="block text-sm font-medium">
          {rotulo && <span className="text-muted-foreground">{rotulo}: </span>}
          {titulo}
        </span>
        {texto && <span className="mt-0.5 block text-sm text-muted-foreground">“{texto}”</span>}
      </span>
    </Tag>
  );
}

/** Os passos de uma automação em fila de ícones, com o nome de cada um ao passar o mouse. */
export function FilaDePassos({
  passos,
}: {
  passos: Array<{ titulo: string; icone: string; grupo: PassoDoGrupo }>;
}) {
  const visiveis = passos.slice(0, 5);
  return (
    <span className="flex items-center gap-1.5">
      {visiveis.map((p, i) => (
        <span key={i} title={p.titulo}>
          <Selo icone={p.icone} cor={p.grupo} size={30} className="rounded-lg" />
        </span>
      ))}
      {passos.length > visiveis.length && (
        <span className="text-sm text-muted-foreground">+{passos.length - visiveis.length}</span>
      )}
    </span>
  );
}
type PassoDoGrupo = React.ComponentProps<typeof Selo>["cor"];
