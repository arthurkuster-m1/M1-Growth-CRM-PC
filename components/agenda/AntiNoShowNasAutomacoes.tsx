"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { AntiNoShow } from "@/components/agenda/AntiNoShow";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { nomeLivre, useAutomacoes, useCriarAutomacao } from "@/hooks/automacoes/useAutomacoes";
import { useAntiNoShow } from "@/hooks/agenda/useAntiNoShow";
import { montarAntiNoShow, type PlanoAntiNoShow } from "@/lib/agenda/anti-no-show-automacoes";
import { FLUXO_MODELO } from "@/lib/agenda/anti-no-show";

/** A aba Anti no-show da Agenda: quem manda são as Automações; aqui se cria e se chega até elas. */
export function AntiNoShowNasAutomacoes({ podeEditar }: { podeEditar: boolean }) {
  const automacoes = useAutomacoes();
  const { dados } = useAntiNoShow();
  const criarPlano = useCriarPlano();
  const [horas, setHoras] = useState(FLUXO_MODELO.call_hours_before ?? 3);
  const [tipos, setTipos] = useState<string[]>([]);
  const daAgenda = (automacoes.data ?? []).filter((a) => a.gatilho?.categoria === "agenda");

  return (
    <div className="space-y-4">
      <section className="space-y-3 rounded-2xl border bg-card p-4">
        <p className="text-sm">
          O anti no-show é feito de automações. Tudo que você criar aqui aparece, se edita e se liga
          em Automações. O aviso que o cliente recebe antes do horário continua em «Tipos de
          atendimento».
        </p>
        <Button asChild variant="outline" className="h-11">
          <Link href="/app/automacoes">Abrir Automações</Link>
        </Button>
      </section>

      <section className="overflow-hidden rounded-2xl border bg-card">
        <h3 className="border-b p-4 font-semibold">Automações da agenda</h3>
        {daAgenda.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">
            {automacoes.isLoading
              ? "Carregando…"
              : automacoes.isError
                ? "Só gerente ou acima vê as automações."
                : "Nenhuma ainda."}
          </p>
        ) : (
          <ul className="divide-y">
            {daAgenda.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/app/automacoes/${a.id}`}
                  className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-secondary/60"
                >
                  <span className="min-w-0 flex-1 truncate font-medium">{a.nome}</span>
                  <span className="shrink-0 text-sm">{a.estado === "ligada" ? "Ligada" : "Desligada"}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {podeEditar ? (
        <section className="space-y-4 rounded-2xl border bg-card p-4">
          <h3 className="font-semibold">Criar o anti no-show</h3>
          <div className="space-y-2">
            <Label htmlFor="noshow-horas">Ligar para quem não confirmou, quantas horas antes</Label>
            <Input
              id="noshow-horas"
              type="number"
              inputMode="numeric"
              min={1}
              max={168}
              className="h-11 text-base"
              value={horas}
              onChange={(e) => setHoras(Math.min(168, Math.max(1, Number(e.target.value) || 1)))}
            />
          </div>
          {!!dados?.tipos.length && (
            <fieldset className="space-y-1">
              <legend className="text-sm font-medium">Para quais atendimentos</legend>
              <p className="text-sm text-muted-foreground">Nenhum marcado = todos.</p>
              {dados.tipos.map((t) => (
                <label key={t.id} className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    className="size-5"
                    checked={tipos.includes(t.name)}
                    onChange={(e) =>
                      setTipos(
                        e.target.checked ? [...tipos, t.name] : tipos.filter((x) => x !== t.name),
                      )
                    }
                  />
                  {t.name}
                </label>
              ))}
            </fieldset>
          )}
          <Button
            className="h-11 w-full sm:w-auto"
            disabled={criarPlano.criando}
            onClick={() =>
              void criarPlano.criar({
                nome: "Anti no-show",
                tipos,
                ligarHorasAntes: horas,
                tagConfirmou: FLUXO_MODELO.confirm_tag,
                tagFaltou: FLUXO_MODELO.no_show_tag,
                remarcarDias: FLUXO_MODELO.remarcar_days,
                tentativas: FLUXO_MODELO.remarcar_attempts,
                intervaloDias: FLUXO_MODELO.remarcar_interval_days,
              })
            }
          >
            {criarPlano.criando ? "Criando…" : "Criar automações"}
          </Button>
          <p className="text-sm text-muted-foreground">
            Cria três: ligar para quem não confirmou, marcar quem confirmou e cobrar a remarcação de
            quem faltou. Nascem desligadas.
          </p>
        </section>
      ) : null}

      {!!dados?.fluxos.length && (
        <section className="space-y-3 rounded-2xl border bg-card p-4">
          <h3 className="font-semibold">Fluxos antigos, ainda valendo</h3>
          <p className="text-sm text-muted-foreground">
            Para passar um deles às Automações: toque em «Transformar», ligue as automações criadas
            e apague o fluxo antigo aqui embaixo. Com os dois ligados, tudo acontece em dobro.
          </p>
          <div className="flex flex-wrap gap-2">
            {podeEditar &&
              dados.fluxos.map((f) => (
                <Button
                  key={f.id}
                  variant="outline"
                  className="h-11"
                  disabled={criarPlano.criando}
                  onClick={() =>
                    void criarPlano.criar({
                      nome: f.name,
                      tipos: dados.tipos
                        .filter((t) => f.event_type_ids.includes(t.id))
                        .map((t) => t.name),
                      ligarHorasAntes: f.call_hours_before,
                      tagConfirmou: f.confirm_tag,
                      tagFaltou: f.no_show_tag,
                      remarcarDias: f.remarcar_days,
                      tentativas: f.remarcar_attempts,
                      intervaloDias: f.remarcar_interval_days,
                    })
                  }
                >
                  Transformar «{f.name}»
                </Button>
              ))}
          </div>
          <AntiNoShow podeEditar={podeEditar} somenteAntigos />
        </section>
      )}
    </div>
  );
}

function useCriarPlano() {
  const automacoes = useAutomacoes();
  const criar = useCriarAutomacao();
  const [criando, setCriando] = useState(false);
  return {
    criando,
    async criar(plano: PlanoAntiNoShow) {
      setCriando(true);
      const usados = (automacoes.data ?? []).map((a) => a.nome);
      try {
        for (const a of montarAntiNoShow(plano)) {
          const nome = nomeLivre(a.nome, usados);
          usados.push(nome);
          await criar.mutateAsync({
            name: nome,
            trigger_config: a.trigger_config,
            draft_graph: a.graph,
          });
        }
        toast.success("Automações criadas, desligadas. Confira e ligue.");
      } catch {
        // o aviso do erro já saiu pelo gancho
      } finally {
        setCriando(false);
      }
    },
  };
}
