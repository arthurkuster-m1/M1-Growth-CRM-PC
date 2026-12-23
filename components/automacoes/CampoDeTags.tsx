"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { ChipDeEtiqueta } from "@/components/tags/ChipDeEtiqueta";
import { useCategoriasDeTags } from "@/components/tags/CoresDasEtiquetas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiClient } from "@/lib/api/client";
import { normalizarTag } from "@/lib/contacts/tag-normalizada";
import { tagEhAutomatica } from "@/lib/tags/categorias";
import { Plus, X } from "@/lib/ui/icons";

const SUGESTOES = 14;

/** O cadastro de tags da empresa: o mesmo que a ficha do lead usa. */
export function useTagsDoCadastro() {
  return useQuery({
    queryKey: ["tags-existentes"],
    staleTime: 60_000,
    queryFn: async () =>
      (await apiClient.get<{ data: { tags: string[] } }>("/api/v1/tags/existentes")).data.tags,
  });
}

/**
 * Escolher tags do cadastro ou criar uma nova ali mesmo. O que está escolhido fica em cima, com o X; embaixo, as
 * tags que já existem, filtradas pelo que se digita.
 */
export function CampoDeTags({
  id,
  rotulo,
  ajuda,
  escolhidas,
  onChange,
  max = 20,
  doSistema = false,
}: {
  id: string;
  rotulo: string;
  ajuda?: string;
  escolhidas: readonly string[];
  onChange: (tags: string[]) => void;
  max?: number;
  /** Mostra também as tags que o sistema põe sozinho (Funil, Campanha…): servem para esperar, não para gravar. */
  doSistema?: boolean;
}) {
  const cadastro = useTagsDoCadastro();
  const categorias = useCategoriasDeTags();
  const [texto, setTexto] = useState("");

  const marcadas = new Set(escolhidas.map((t) => t.toLowerCase()));
  const existentes = (cadastro.data ?? []).filter(
    (t) => doSistema || !tagEhAutomatica(t, categorias),
  );
  const nova = normalizarTag(texto);
  const igual = existentes.find((t) => t.toLowerCase() === nova.toLowerCase());
  const proibida = nova !== "" && !doSistema && tagEhAutomatica(nova, categorias);
  const cheio = escolhidas.length >= max;
  const sugestoes = existentes
    .filter((t) => !marcadas.has(t.toLowerCase()))
    .filter((t) => !nova || t.toLowerCase().includes(nova.toLowerCase()));

  const adicionar = (tag: string) => {
    if (!tag || cheio || marcadas.has(tag.toLowerCase())) return;
    onChange([...escolhidas, tag]);
    setTexto("");
  };

  return (
    <div className="space-y-2" data-testid={id}>
      <Label htmlFor={id}>{rotulo}</Label>
      {escolhidas.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {escolhidas.map((tag) => (
            <button
              key={tag}
              type="button"
              aria-label={`Tirar a tag ${tag}`}
              className="inline-flex min-h-9 items-center rounded-full"
              onClick={() => onChange(escolhidas.filter((x) => x !== tag))}
            >
              <ChipDeEtiqueta tag={tag} contorno className="text-sm">
                <X size={13} weight="bold" aria-hidden className="ml-1.5" />
              </ChipDeEtiqueta>
            </button>
          ))}
        </div>
      )}
      {!cheio && (
        <div className="rounded-xl border border-border">
          <div className="flex items-center gap-2 p-2">
            <Input
              id={id}
              value={texto}
              maxLength={60}
              autoComplete="off"
              placeholder="Buscar ou criar uma tag"
              className="h-11 min-w-0 flex-1 text-base"
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (!proibida) adicionar(igual ?? nova);
              }}
            />
            {nova && !igual && !proibida && (
              <Button
                type="button"
                variant="outline"
                className="h-11 max-w-[50%] shrink-0"
                onClick={() => adicionar(nova)}
              >
                <Plus size={16} aria-hidden className="mr-1 shrink-0" />
                <span className="truncate">Criar “{nova}”</span>
              </Button>
            )}
          </div>
          {proibida && (
            <p className="px-3 pb-3 text-sm text-error-fg">
              Esta tag é posta pelo próprio sistema e não pode ser gravada por uma automação.
            </p>
          )}
          <div className="flex max-h-40 flex-wrap gap-x-2 gap-y-1 overflow-y-auto border-t border-border p-2">
            {cadastro.isLoading ? (
              <p className="p-1 text-sm text-muted-foreground">Carregando as tags…</p>
            ) : cadastro.isError ? (
              <p className="p-1 text-sm text-muted-foreground">
                Não foi possível carregar as tags. Você ainda pode escrever o nome.
              </p>
            ) : sugestoes.length === 0 ? (
              <p className="p-1 text-sm text-muted-foreground">
                {nova ? "Nenhuma tag com este nome." : "Nenhuma outra tag cadastrada."}
              </p>
            ) : (
              sugestoes.slice(0, nova ? 50 : SUGESTOES).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  aria-label={`Escolher a tag ${tag}`}
                  className="inline-flex min-h-9 items-center rounded-full opacity-85 hover:opacity-100"
                  onClick={() => adicionar(tag)}
                >
                  <ChipDeEtiqueta tag={tag} contorno className="text-sm" />
                </button>
              ))
            )}
            {!nova && sugestoes.length > SUGESTOES && (
              <p className="self-center p-1 text-sm text-muted-foreground">
                e mais {sugestoes.length - SUGESTOES}. Digite para buscar.
              </p>
            )}
          </div>
        </div>
      )}
      {ajuda && <p className="text-sm text-muted-foreground">{ajuda}</p>}
    </div>
  );
}
