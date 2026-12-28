"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { ImportarLeadsDaCampanha } from "@/components/marketing/campanhas/ImportarLeadsDaCampanha";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useListaDaCampanha } from "@/hooks/automacoes/useListaDaCampanha";
import { useEscritaDeListas, useListas } from "@/hooks/automacoes/useListas";
import { apiClient } from "@/lib/api/client";
import { FILTRO_VAZIO, type Filtro } from "@/lib/listas/filtro";

const SALVAR: ReadonlyArray<{ rotulo: string; abordagem: Filtro["abordagem"] }> = [
  { rotulo: "Todos", abordagem: "qualquer" },
  { rotulo: "Não abordados", abordagem: "nao_abordado" },
  { rotulo: "Sem resposta", abordagem: "sem_resposta" },
  { rotulo: "Responderam", abordagem: "respondeu" },
];

const data = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });

/** A lista de leads da campanha de prospecção: painel, entrada de leads e listas compartilhadas. */
export function ListaDeLeadsDaCampanha({
  campanhaId,
  nome,
  podeEditar,
  temFunil,
}: {
  campanhaId: string;
  nome: string;
  podeEditar: boolean;
  temFunil: boolean;
}) {
  const qc = useQueryClient();
  const lista = useListaDaCampanha(campanhaId);
  const listas = useListas(podeEditar);
  const [origem, setOrigem] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const salvar = useEscritaDeListas(async (s: (typeof SALVAR)[number]) => {
    await apiClient.post("/api/v1/listas", {
      tipo: "filtro",
      nome: `${nome} · ${s.rotulo}`.slice(0, 120),
      filtro: { ...FILTRO_VAZIO, campanha_id: campanhaId, abordagem: s.abordagem },
    });
  });

  async function executar(fn: () => Promise<void>) {
    setOcupado(true);
    try {
      await fn();
      await qc.invalidateQueries();
    } catch (e) {
      showApiError(e);
    } finally {
      setOcupado(false);
    }
  }

  const criarFunil = () =>
    executar(async () => {
      await apiClient.post(`/api/v1/demand-campaigns/${campanhaId}/funnel`, {});
      toast.success("Funil criado. Agora é só subir os leads.");
    });

  const trazer = () =>
    executar(async () => {
      const r = await apiClient.get<{ data: { clientes: Array<{ id: string }> } }>(
        `/api/v1/listas/${origem}`,
      );
      const ids = r.data.clientes.map((c) => c.id);
      if (ids.length === 0) {
        toast.info("Essa lista está vazia.");
        return;
      }
      const posto = await apiClient.post<{ data: { adicionados: number; pulados: number } }>(
        `/api/v1/demand-campaigns/${campanhaId}/leads-em-lote`,
        { contact_ids: ids },
      );
      toast.success(
        `${posto.data.adicionados} leads na campanha` +
          (posto.data.pulados ? ` · ${posto.data.pulados} já estavam` : ""),
      );
      setOrigem("");
    });

  const p = lista.data?.painel;
  const numeros: Array<[string, number | undefined]> = [
    ["Leads na lista", p?.total],
    ["Já abordados", p?.abordados],
    ["Faltam abordar", p?.faltam],
    ["Responderam", p?.responderam],
    ["Abordados hoje", p?.hoje],
    ["Média por dia (7 dias)", p?.por_dia],
  ];

  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-2xl border bg-card p-4">
        {lista.isError ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
            Não foi possível carregar a lista. Só gerente ou acima pode ver.
            <Button variant="outline" className="h-11" onClick={() => void lista.refetch()}>
              Tentar de novo
            </Button>
          </div>
        ) : (
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {numeros.map(([rotulo, valor]) => (
              <div key={rotulo} className="rounded-xl bg-secondary p-3">
                <dt className="text-sm text-muted-foreground">{rotulo}</dt>
                <dd className="text-2xl font-bold tabular-nums">{valor ?? "…"}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="mt-3 text-sm text-muted-foreground">
          «Abordado» é quem recebeu mensagem pelo CRM depois de entrar na campanha.
        </p>
      </section>

      {podeEditar && !temFunil ? (
        <section className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-4">
          <p className="min-w-0 flex-1 text-sm">
            Para subir leads, a campanha precisa do funil dela.
          </p>
          <Button className="h-11" disabled={ocupado} onClick={() => void criarFunil()}>
            Criar funil
          </Button>
        </section>
      ) : null}

      {podeEditar && temFunil ? (
        <>
          <ImportarLeadsDaCampanha campanhaId={campanhaId} />
          <section className="space-y-3 rounded-2xl border bg-card p-4">
            <h3 className="font-semibold">Trazer clientes de uma lista</h3>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select value={origem} onValueChange={setOrigem}>
                <SelectTrigger className="h-11 w-full text-base" aria-label="Lista">
                  <SelectValue placeholder="Escolha a lista" />
                </SelectTrigger>
                <SelectContent>
                  {(listas.data ?? []).map((l) => (
                    <SelectItem key={l.id} value={l.id}>
                      {l.nome} ({l.total})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button className="h-11" disabled={!origem || ocupado} onClick={() => void trazer()}>
                Colocar na campanha
              </Button>
            </div>
            <p className="text-sm text-muted-foreground">Até 1.000 por vez.</p>
          </section>
        </>
      ) : null}

      {podeEditar ? (
        <section className="space-y-3 rounded-2xl border bg-card p-4">
          <h3 className="font-semibold">Salvar como lista</h3>
          <p className="text-sm text-muted-foreground">
            A lista se atualiza sozinha e aparece também em Automações.
          </p>
          <div className="flex flex-wrap gap-2">
            {SALVAR.map((s) => (
              <Button
                key={s.abordagem}
                variant="outline"
                className="h-11"
                disabled={salvar.isPending}
                onClick={() => salvar.mutate(s, { onSuccess: () => toast.success("Lista salva") })}
              >
                {s.rotulo}
              </Button>
            ))}
          </div>
        </section>
      ) : null}

      <section className="overflow-hidden rounded-2xl border bg-card">
        <h3 className="border-b p-4 font-semibold">Leads</h3>
        {!lista.data?.leads.length ? (
          <p className="p-4 text-sm text-muted-foreground">
            {lista.isLoading ? "Carregando…" : "Nenhum lead ainda. Suba uma planilha acima."}
          </p>
        ) : (
          <ul className="max-h-[32rem] divide-y overflow-y-auto">
            {lista.data.leads.map((l) => (
              <li key={l.contact_id}>
                <Link
                  href={`/app/contacts/${l.contact_id}`}
                  className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-secondary/60"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{l.nome}</span>
                    <span className="block text-sm text-muted-foreground">
                      {l.telefone ?? "Sem telefone"}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-sm">
                    {l.respondeu_em
                      ? `Respondeu ${data(l.respondeu_em)}`
                      : l.abordado_em
                        ? `Abordado ${data(l.abordado_em)}`
                        : "Falta abordar"}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {p && p.total > (lista.data?.leads.length ?? 0) ? (
          <p className="border-t p-3 text-sm text-muted-foreground">
            Mostrando {lista.data?.leads.length} de {p.total}.
          </p>
        ) : null}
      </section>
    </div>
  );
}
