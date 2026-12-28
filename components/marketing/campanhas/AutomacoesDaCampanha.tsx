"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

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
import { Textarea } from "@/components/ui/textarea";
import { useCriarAutomacao } from "@/hooks/automacoes/useAutomacoes";
import { useListaDaCampanha } from "@/hooks/automacoes/useListaDaCampanha";
import { useChannelSessions } from "@/hooks/channels/useChannelSessions";
import { apiClient } from "@/lib/api/client";
import { TAMANHO_DA_MENSAGEM, montarDisparo } from "@/lib/listas/disparo";
import type { Abordagem } from "@/lib/marketing/abordagens";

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
  const automacoes = lista.data?.automacoes ?? [];

  function montar() {
    const d = montarDisparo({
      campanhaId,
      abertura,
      retomada,
      retomarEmDias: dias,
      porDia,
      canalId: canal!.id,
    });
    criar.mutate(
      {
        name: `Disparo · ${nome} · ${new Date().toLocaleString("pt-BR")}`.slice(0, 120),
        trigger_config: d.trigger_config,
        draft_graph: d.graph,
      },
      {
        onSuccess: ({ id }) => {
          toast.success("Disparo criado, desligado. Confira e ligue.");
          router.push(`/app/automacoes/${id}`);
        },
      },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section className="overflow-hidden rounded-2xl border bg-card">
        <h3 className="border-b p-4 font-semibold">Automações desta campanha</h3>
        {automacoes.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            {lista.isLoading ? "Carregando…" : "Nenhuma ainda."}
          </p>
        ) : (
          <ul className="divide-y">
            {automacoes.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/app/automacoes/${a.id}`}
                  className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-secondary/60"
                >
                  <span className="min-w-0 flex-1 truncate font-medium">{a.nome}</span>
                  <span className="shrink-0 text-sm">{a.ligada ? "Ligada" : "Desligada"}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {podeEditar ? (
        <section className="space-y-4 rounded-2xl border bg-card p-4">
          <div>
            <h3 className="font-semibold">Montar um disparo</h3>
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
