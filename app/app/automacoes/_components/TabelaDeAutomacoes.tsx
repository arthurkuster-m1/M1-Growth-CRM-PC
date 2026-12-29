"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { ListaArrumada } from "@/components/arrumacao/ListaArrumada";
import { OrganizarDialog } from "@/components/arrumacao/OrganizarDialog";
import { ConfirmarExclusao } from "@/components/automacoes/ConfirmarExclusao";
import { ExecutarAutomacao } from "@/components/automacoes/ExecutarAutomacao";
import { Selo } from "@/components/automacoes/icones";
import { quando } from "@/components/automacoes/quando";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  useAutomacoes,
  useConverterRegra,
  useDuplicarAutomacao,
  useExcluirAutomacao,
  useLigarAutomacao,
} from "@/hooks/automacoes/useAutomacoes";
import { useArrumacao, useNomesDasCampanhas } from "@/hooks/automacoes/useArrumacao";
import { CATEGORIAS_DE_GATILHO } from "@/lib/automation/catalogo-de-gatilhos";
import type { LinhaDeAutomacao } from "@/lib/automation/leitura-das-automacoes";
import { DotsThree, MagnifyingGlass, Play, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { FilaDePassos } from "./ModelosProntos";

const COLUNAS =
  "md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1.5fr)_minmax(0,0.9fr)_132px_116px_44px]";

const semAcento = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

/** As automações da empresa: o que dispara, o que fazem, como andam, e a chave de ligar. */
export function TabelaDeAutomacoes({ onNova, criando }: { onNova: () => void; criando: boolean }) {
  const router = useRouter();
  const { data, isLoading, isError, refetch } = useAutomacoes();
  const ligar = useLigarAutomacao();
  const converter = useConverterRegra();
  const duplicar = useDuplicarAutomacao();
  const excluir = useExcluirAutomacao();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("todas");
  const [aExecutar, setAExecutar] = useState<{ id: string; nome: string } | null>(null);
  const [aExcluir, setAExcluir] = useState<LinhaDeAutomacao | null>(null);
  const [aOrganizar, setAOrganizar] = useState<LinhaDeAutomacao | null>(null);
  const arrumacao = useArrumacao("automacao").data;
  const campanhas = useNomesDasCampanhas().data;
  const arrumados = useMemo(
    () => new Map((arrumacao?.itens ?? []).map((i) => [i.item_id, i])),
    [arrumacao],
  );
  const etiquetas = (id: string) => {
    const i = arrumados.get(id);
    return [
      arrumacao?.categorias.find((c) => c.id === i?.categoria_id)?.nome,
      campanhas?.find((c) => c.id === i?.campanha_id)?.name,
    ].filter(Boolean) as string[];
  };

  const linhas = useMemo(() => {
    const termo = semAcento(busca.trim());
    return (data ?? []).filter((l) => {
      if (filtro === "ligadas" && l.estado !== "ligada") return false;
      if (filtro === "desligadas" && l.estado === "ligada") return false;
      if (CATEGORIAS_DE_GATILHO.some((c) => c.id === filtro) && l.gatilho?.categoria !== filtro)
        return false;
      const [de, id] = filtro.split(":");
      if (de === "cat" && arrumados.get(l.id)?.categoria_id !== id) return false;
      if (de === "camp" && arrumados.get(l.id)?.campanha_id !== id) return false;
      return !termo || semAcento(`${l.nome} ${l.gatilho?.titulo ?? ""}`).includes(termo);
    });
  }, [data, busca, filtro, arrumados]);

  const abrir = (l: LinhaDeAutomacao) => {
    if (l.origem === "fluxo") router.push(`/app/automacoes/${l.id}`);
    // A do formato antigo vira diagrama na primeira vez que é aberta.
    else converter.mutate(l.id, { onSuccess: (id) => router.push(`/app/automacoes/${id}`) });
  };

  const executar = (l: LinhaDeAutomacao) => {
    if (l.origem === "fluxo") setAExecutar({ id: l.id, nome: l.nome });
    else converter.mutate(l.id, { onSuccess: (id) => setAExecutar({ id, nome: l.nome }) });
  };

  return (
    <section
      className="overflow-hidden rounded-2xl border border-border bg-card"
      aria-labelledby="titulo-automacoes"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
        <h2 id="titulo-automacoes" className="mr-auto text-lg font-bold tracking-tight">
          Suas automações
        </h2>
        <div className="order-last flex w-full gap-2 sm:order-none sm:w-auto">
          <div className="relative min-w-0 flex-1 sm:w-56">
            <MagnifyingGlass
              size={18}
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar"
              aria-label="Buscar automação"
              className="h-11 pl-10 text-base"
            />
          </div>
          <Select value={filtro} onValueChange={setFiltro}>
            <SelectTrigger className="h-11 w-40 shrink-0" aria-label="Filtrar">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas</SelectItem>
              <SelectItem value="ligadas">Ligadas</SelectItem>
              <SelectItem value="desligadas">Desligadas</SelectItem>
              {CATEGORIAS_DE_GATILHO.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.titulo}
                </SelectItem>
              ))}
              {(arrumacao?.categorias ?? []).map((c) => (
                <SelectItem key={c.id} value={`cat:${c.id}`}>
                  Categoria: {c.nome}
                </SelectItem>
              ))}
              {(campanhas ?? [])
                .filter((c) => arrumacao?.itens.some((i) => i.campanha_id === c.id))
                .map((c) => (
                  <SelectItem key={c.id} value={`camp:${c.id}`}>
                    Campanha: {c.name}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          type="button"
          className="h-11"
          onClick={onNova}
          disabled={criando}
          data-testid="nova-automacao"
        >
          <Plus size={18} aria-hidden className="mr-1.5" />
          Nova automação
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-3 p-4" aria-label="Carregando automações">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-3 p-6 text-sm">
          Não foi possível carregar as automações.
          <Button type="button" variant="outline" className="h-11" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
        </div>
      ) : linhas.length === 0 ? (
        <div className="p-8 text-center">
          <p className="font-semibold">
            {data?.length ? "Nenhuma automação com este filtro" : "Você ainda não tem automações"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {data?.length
              ? "Mude a busca ou o filtro."
              : "Abra «Modelos prontos» aqui embaixo, ou crie do zero."}
          </p>
        </div>
      ) : (
        <>
          <div
            aria-hidden
            className={cn(
              "hidden gap-4 border-b border-border bg-secondary/50 px-4 py-2 text-sm font-medium text-muted-foreground md:grid",
              COLUNAS,
            )}
          >
            <span>Automação</span>
            <span>Gatilho</span>
            <span>O que faz</span>
            <span>Últimos 30 dias</span>
            <span>Status</span>
            <span />
            <span />
          </div>
          <ListaArrumada
            tipo="automacao"
            itens={linhas}
            nomeDoItem={(l) => l.nome}
            achatada={busca.trim() !== "" || filtro !== "todas"}
          >
            {(l, alca) => (
              <div
                data-testid={`automacao-${l.id}`}
                className={cn(
                  "relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 transition-colors hover:bg-secondary/40 md:gap-4",
                  COLUNAS,
                )}
              >
                <div className="flex min-w-0 items-center gap-1">
                  {alca}
                  <button
                    type="button"
                    onClick={() => abrir(l)}
                    disabled={converter.isPending}
                    className="min-h-11 min-w-0 flex-1 text-left after:absolute after:inset-0 after:content-['']"
                  >
                    <span className="block truncate font-semibold">{l.nome}</span>
                    <span className="block text-sm text-muted-foreground">
                      {converter.isPending && converter.variables === l.id
                        ? "Abrindo…"
                        : `Alterada ${quando(l.alteradaEm)}`}
                    </span>
                    {etiquetas(l.id).length > 0 && (
                      <span className="flex flex-wrap gap-1">
                        {etiquetas(l.id).map((e) => (
                          <span key={e} className="rounded-full bg-secondary px-2 text-sm">
                            {e}
                          </span>
                        ))}
                      </span>
                    )}
                  </button>
                </div>

                <div className="order-3 col-span-2 flex min-w-0 items-center gap-2.5 md:order-none md:col-span-1">
                  {l.gatilho ? (
                    <>
                      <Selo icone={l.gatilho.icone} cor={l.gatilho.categoria} size={34} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">
                          {l.gatilho.titulo}
                        </span>
                        {l.detalhe && (
                          <span className="block truncate text-sm text-muted-foreground">
                            {l.detalhe}
                          </span>
                        )}
                      </span>
                    </>
                  ) : (
                    <span className="text-sm text-muted-foreground">Sem gatilho</span>
                  )}
                </div>

                <div className="relative order-4 md:order-none">
                  {l.passos.length > 0 ? (
                    <FilaDePassos passos={l.passos} />
                  ) : (
                    <span className="text-sm text-muted-foreground">Sem passos</span>
                  )}
                </div>

                <div className="order-5 text-right text-sm md:order-none md:text-left">
                  {l.origem === "regra" ? (
                    <span className="text-muted-foreground">
                      {l.ultimaExecucao ? `Rodou ${quando(l.ultimaExecucao)}` : "Ainda não rodou"}
                    </span>
                  ) : l.execucoes30d === 0 ? (
                    <span className="text-muted-foreground">Ainda não rodou</span>
                  ) : (
                    <>
                      <span className="block">
                        {l.execucoes30d === 1 ? "1 vez" : `${l.execucoes30d} vezes`}
                      </span>
                      {l.falhas30d > 0 && (
                        <span className="block text-error-fg">
                          {l.falhas30d === 1 ? "1 falha" : `${l.falhas30d} falhas`}
                        </span>
                      )}
                    </>
                  )}
                </div>

                <label className="relative order-2 flex min-h-11 cursor-pointer items-center gap-2 md:order-none">
                  <Switch
                    checked={l.estado === "ligada"}
                    disabled={ligar.isPending && ligar.variables?.linha.id === l.id}
                    onCheckedChange={(v) => ligar.mutate({ linha: l, ligar: v })}
                    aria-label={`${l.estado === "ligada" ? "Desligar" : "Ligar"} ${l.nome}`}
                  />
                  <span
                    className={cn(
                      "text-sm font-medium",
                      l.estado === "ligada" ? "text-success-fg" : "text-muted-foreground",
                    )}
                  >
                    {l.estado === "ligada"
                      ? "Ligada"
                      : l.estado === "rascunho"
                        ? "Rascunho"
                        : "Desligada"}
                  </span>
                </label>

                <div className="relative order-6 col-span-2 md:order-none md:col-span-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full px-3 md:h-10"
                    disabled={l.passos.length === 0 || !l.gatilho || converter.isPending}
                    title={
                      l.passos.length === 0 || !l.gatilho
                        ? "Escolha o gatilho e um passo antes de executar"
                        : undefined
                    }
                    onClick={() => executar(l)}
                    aria-label={`Executar ${l.nome}`}
                    data-testid={`executar-${l.id}`}
                  >
                    <Play size={16} aria-hidden className="mr-1.5" />
                    Executar
                  </Button>
                </div>

                <div className="absolute top-14 right-2 md:relative md:top-auto md:right-auto">
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-11 w-11"
                        aria-label={`Opções de ${l.nome}`}
                      >
                        <DotsThree size={20} aria-hidden />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => abrir(l)}>Abrir</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setAOrganizar(l)}>
                        Organizar (pasta, categoria, campanha)
                      </DropdownMenuItem>
                      {l.origem === "fluxo" && (
                        <DropdownMenuItem onSelect={() => duplicar.mutate(l.id)}>
                          Duplicar
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive"
                        onSelect={() => setAExcluir(l)}
                      >
                        Excluir
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            )}
          </ListaArrumada>
        </>
      )}

      {aOrganizar && (
        <OrganizarDialog tipo="automacao" item={aOrganizar} onFechar={() => setAOrganizar(null)} />
      )}
      {aExecutar && (
        <ExecutarAutomacao
          automacaoId={aExecutar.id}
          nome={aExecutar.nome}
          onFechar={() => setAExecutar(null)}
          onExecutada={() => router.push(`/app/automacoes/${aExecutar.id}?vista=execucoes`)}
        />
      )}
      <ConfirmarExclusao
        nome={aExcluir?.nome ?? ""}
        aberta={aExcluir !== null}
        onFechar={() => setAExcluir(null)}
        onConfirmar={() => aExcluir && excluir.mutate(aExcluir)}
      />
    </section>
  );
}
