"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { ListaDeCampanhas } from "@/app/app/campaigns/_client";
import { Recolhivel } from "@/components/listas/Recolhivel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { useArrumacao, useArrumar } from "@/hooks/automacoes/useArrumacao";
import { useCampanhas } from "@/hooks/campanhas/useCampanhas";
import {
  nomeLivre,
  useAutomacoes,
  useCriarAutomacao,
  useLigarAutomacao,
} from "@/hooks/automacoes/useAutomacoes";
import { useListaDaCampanha } from "@/hooks/automacoes/useListaDaCampanha";
import { useChannelSessions } from "@/hooks/channels/useChannelSessions";
import { apiClient } from "@/lib/api/client";
import type { FlowGraph } from "@/lib/followup/graph-schema";
import { FILTRO_VAZIO, GATILHO_DA_LISTA } from "@/lib/listas/filtro";
import { TAMANHO_DA_MENSAGEM, montarDisparo, montarLigarSemResposta } from "@/lib/listas/disparo";
import type { Abordagem } from "@/lib/marketing/abordagens";

const GATILHO_EM_BRANCO = (campanhaId: string) => ({
  kind: "event",
  params: {
    event_type: GATILHO_DA_LISTA,
    conditions: [],
    config: {
      lista_id: null,
      filtro: { ...FILTRO_VAZIO, campanha_id: campanhaId },
      repetir_dias: 0,
      por_dia: null,
    },
  },
});

/** As automações de disparo da campanha, e o atalho que monta uma a partir de uma abordagem. */
export function AutomacoesDaCampanha({
  campanhaId,
  nome,
  podeEditar,
}: {
  campanhaId: string;
  nome: string;
  podeEditar: boolean;
}) {
  const router = useRouter();
  const lista = useListaDaCampanha(campanhaId);
  const canais = useChannelSessions();
  const criar = useCriarAutomacao();
  const abordagens = useQuery({
    queryKey: ["campanha-abordagens", campanhaId, "automacoes"],
    queryFn: async () =>
      (
        await apiClient.get<{ data: { abordagens: Abordagem[] } }>(
          `/api/v1/demand-campaigns/${campanhaId}/approaches`,
        )
      ).data.abordagens,
  });
  const [escolhida, setEscolhida] = useState("");
  const [abertura, setAbertura] = useState("");
  const [retomada, setRetomada] = useState("");
  const [dias, setDias] = useState(3);
  const [porDia, setPorDia] = useState(30);
  const canal = (canais.data ?? []).find((c) => c.status === "WORKING") ?? null;
  const todas = useAutomacoes();
  const arrumacao = useArrumacao("automacao");
  const arrumar = useArrumar();
  const ligar = useLigarAutomacao();
  const disparosAntigos = useCampanhas({ limit: 1, demandCampaignId: campanhaId });
  const [antigosAbertos, setAntigosAbertos] = useState(false);
  // Ligadas à campanha à mão, ou porque o gatilho fala dos leads dela.
  const daCampanha = new Set([
    ...(lista.data?.automacoes ?? []).map((a) => a.id),
    ...(arrumacao.data?.itens ?? [])
      .filter((i) => i.campanha_id === campanhaId)
      .map((i) => i.item_id),
  ]);
  const automacoes = (todas.data ?? []).filter((a) => daCampanha.has(a.id));
  const soltas = (todas.data ?? []).filter((a) => !daCampanha.has(a.id));

  function criarNaCampanha(
    titulo: string,
    trigger_config: Record<string, unknown>,
    draft_graph?: FlowGraph,
  ) {
    const usados = (todas.data ?? []).map((a) => a.nome);
    criar.mutate(
      {
        name: nomeLivre(`${titulo} · ${nome}`, usados),
        trigger_config,
        ...(draft_graph ? { draft_graph } : {}),
      },
      {
        onSuccess: ({ id }) => {
          arrumar.mutate(
            { acao: "organizar", tipo: "automacao", item_id: id, campanha_id: campanhaId },
            { onSettled: () => router.push(`/app/automacoes/${id}`) },
          );
          toast.success("Criada, desligada. Confira e ligue.");
        },
      },
    );
  }

  function montar() {
    const d = montarDisparo({
      campanhaId,
      abertura,
      retomada,
      retomarEmDias: dias,
      porDia,
      canalId: canal!.id,
    });
    criarNaCampanha("Disparo", d.trigger_config, d.graph);
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="overflow-hidden rounded-2xl border bg-card">
        <h3 className="border-b p-4 font-semibold">Automações desta campanha</h3>
        {automacoes.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            {todas.isLoading ? "Carregando…" : "Nenhuma ainda."}
          </p>
        ) : (
          <ul className="divide-y">
            {automacoes.map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-2">
                <Link href={`/app/automacoes/${a.id}`} className="min-h-11 min-w-0 flex-1">
                  <span className="block truncate font-medium">{a.nome}</span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {a.gatilho?.titulo ?? "Sem gatilho"}
                  </span>
                </Link>
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <Switch
                    checked={a.estado === "ligada"}
                    disabled={!podeEditar || ligar.isPending}
                    onCheckedChange={(v) => ligar.mutate({ linha: a, ligar: v })}
                    aria-label={`${a.estado === "ligada" ? "Desligar" : "Ligar"} ${a.nome}`}
                  />
                  {a.estado === "ligada" ? "Ligada" : "Desligada"}
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>

      {podeEditar ? (
        <section className="space-y-3 rounded-2xl border bg-card p-4">
          <h3 className="font-semibold">Adicionar automação</h3>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="h-11"
              disabled={criar.isPending}
              onClick={() => {
                const m = montarLigarSemResposta(campanhaId);
                criarNaCampanha("Ligar para quem não respondeu", m.trigger_config, m.graph);
              }}
            >
              Modelo: ligar para quem não respondeu
            </Button>
            <Button
              variant="outline"
              className="h-11"
              disabled={criar.isPending}
              onClick={() => criarNaCampanha("Automação", GATILHO_EM_BRANCO(campanhaId))}
            >
              Começar do zero
            </Button>
          </div>
          {soltas.length > 0 && (
            <Select
              value=""
              onValueChange={(id) =>
                arrumar.mutate({
                  acao: "organizar",
                  tipo: "automacao",
                  item_id: id,
                  campanha_id: campanhaId,
                })
              }
            >
              <SelectTrigger className="h-11 w-full text-base" aria-label="Ligar uma que já existe">
                <SelectValue placeholder="Ligar uma automação que já existe" />
              </SelectTrigger>
              <SelectContent>
                {soltas.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.nome}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </section>
      ) : null}

      {podeEditar ? (
        <section className="space-y-4 rounded-2xl border bg-card p-4">
          <div>
            <h3 className="font-semibold">Modelo: disparo de prospecção</h3>
            <p className="text-sm text-muted-foreground">
              Vai para quem está na lista de leads e ainda não foi abordado. Quem responde para de
              receber.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="disparo-abordagem">Usar uma abordagem</Label>
            <Select
              value={escolhida}
              onValueChange={(v) => {
                setEscolhida(v);
                const a = abordagens.data?.find((x) => x.id === v);
                setAbertura((a?.script || a?.hook || "").slice(0, TAMANHO_DA_MENSAGEM));
                setRetomada((a?.follow_up ?? "").slice(0, TAMANHO_DA_MENSAGEM));
              }}
              disabled={!abordagens.data?.length}
            >
              <SelectTrigger id="disparo-abordagem" className="h-11 w-full text-base">
                <SelectValue
                  placeholder={
                    abordagens.data?.length
                      ? "Escolha"
                      : "Sem abordagem cadastrada (crie na Cadência)"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {(abordagens.data ?? []).map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="disparo-abertura">Primeira mensagem</Label>
            <Textarea
              id="disparo-abertura"
              rows={5}
              maxLength={TAMANHO_DA_MENSAGEM}
              className="text-base"
              value={abertura}
              placeholder="Oi {{primeiro_nome}}, tudo bem?"
              onChange={(e) => setAbertura(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="disparo-retomada">Segunda mensagem (opcional)</Label>
            <Textarea
              id="disparo-retomada"
              rows={3}
              maxLength={TAMANHO_DA_MENSAGEM}
              className="text-base"
              value={retomada}
              onChange={(e) => setRetomada(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Numero
              id="disparo-dias"
              rotulo="Segunda mensagem depois de (dias)"
              valor={dias}
              max={60}
              onChange={setDias}
            />
            <Numero
              id="disparo-por-dia"
              rotulo="Abordar quantos por dia"
              valor={porDia}
              max={1000}
              onChange={setPorDia}
            />
          </div>
          {!canais.isLoading && !canal ? (
            <p className="text-sm text-warning-fg">
              <Link href="/app/connections" className="font-medium underline">
                Conecte um número de WhatsApp
              </Link>{" "}
              para montar o disparo.
            </p>
          ) : null}
          <p className="text-sm text-muted-foreground">
            Muita mensagem para quem não te conhece pode bloquear o número. Comece com poucos por
            dia.
          </p>
          <Button
            className="h-11 w-full sm:w-auto"
            disabled={!canal || !abertura.trim() || porDia < 1 || criar.isPending}
            onClick={montar}
          >
            {criar.isPending ? "Criando…" : "Montar disparo"}
          </Button>
        </section>
      ) : null}
      {!!disparosAntigos.data?.pages[0]?.data.length && (
        <Recolhivel
          id="disparos-antigos"
          titulo="Disparos antigos"
          texto="Os feitos no formato anterior, com o histórico."
          aberto={antigosAbertos}
          onAlternar={() => setAntigosAbertos((v) => !v)}
        >
          <div className="p-4">
            <ListaDeCampanhas campanhaId={campanhaId} />
          </div>
        </Recolhivel>
      )}
    </div>
  );
}

function Numero({
  id,
  rotulo,
  valor,
  max,
  onChange,
}: {
  id: string;
  rotulo: string;
  valor: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={0}
        max={max}
        className="h-11 text-base"
        value={valor}
        onChange={(e) => onChange(Math.min(max, Math.max(0, Math.floor(Number(e.target.value)))))}
      />
    </div>
  );
}
