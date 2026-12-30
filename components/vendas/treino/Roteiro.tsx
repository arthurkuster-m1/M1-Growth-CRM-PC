"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import type { ModeloDeAtendimentoDoTipo } from "@/lib/agenda/modelos-de-atendimento";
import { apiClient } from "@/lib/api/client";
import { Microphone, PencilSimple } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import {
  ROTEIRO_PRONTO,
  documentoDoRoteiroPronto,
  ehRoteiroPadrao,
  etapasDoModelo,
  type EtapaDoRoteiro,
} from "@/lib/vendas/roteiro";

import { Cartao, PRIMARIO, SECUNDARIO } from "./pecas";
import { TreinarRoteiro } from "./TreinarRoteiro";

const EditorDoTipo = dynamic(
  () => import("@/components/agenda/EditorDaPaginaDeAtendimento").then((m) => m.EditorDoTipo),
  { ssr: false, loading: () => <p className="text-base text-muted-foreground">Carregando…</p> },
);

interface Resposta {
  modelos: Record<string, ModeloDeAtendimentoDoTipo>;
  tipos: { id: string; nome: string }[];
}
interface RoteiroNaTela {
  id: string;
  nome: string;
  modelo: ModeloDeAtendimentoDoTipo | null;
  /** Ninguém escreveu o da empresa: o que aparece é o modelo pronto. */
  pronto: boolean;
  etapas: readonly EtapaDoRoteiro[];
}

function roteirosDe({ modelos, tipos }: Resposta): RoteiroNaTela[] {
  const saida = tipos.flatMap(({ id, nome }): RoteiroNaTela[] => {
    const modelo = modelos[id];
    if (!modelo) return [];
    const pronto = ehRoteiroPadrao(modelo);
    const etapas = pronto ? ROTEIRO_PRONTO : etapasDoModelo(modelo);
    if (etapas.length === 0 && modelo.modelo !== "vendas") return [];
    return [{ id, nome, modelo, pronto, etapas }];
  });
  if (saida.length > 0)
    return saida.sort(
      (a, b) => Number(b.modelo?.modelo === "vendas") - Number(a.modelo?.modelo === "vendas"),
    );
  return [
    { id: "pronto", nome: "Reunião de vendas", modelo: null, pronto: true, etapas: ROTEIRO_PRONTO },
  ];
}

/** ROTEIRO (Vendas › Roteiro): o mesmo roteiro da Agenda, para ler, editar e treinar até decorar. */
export function Roteiro({ podeEditar }: { podeEditar: boolean }) {
  const qc = useQueryClient();
  const roteiros = useQuery({
    // Começa igual à da Agenda: salvar em qualquer um dos lugares atualiza os dois.
    queryKey: ["agenda", "modelos-de-atendimento", "com-nome"],
    queryFn: async () =>
      (await apiClient.get<{ data: Resposta }>("/api/v1/agenda/modelos-de-atendimento")).data,
  });
  const [escolhido, setEscolhido] = useState<string | null>(null);
  const [modo, setModo] = useState<"ler" | "editar" | "treinar">("ler");
  const usarPronto = useMutation({
    mutationFn: async (r: RoteiroNaTela) =>
      apiClient.put("/api/v1/agenda/modelos-de-atendimento", {
        event_type_id: r.id,
        modelo: r.modelo!.modelo,
        blocos: r.modelo!.blocos,
        roteiro: r.modelo!.roteiro,
        blocos_do_modelo: documentoDoRoteiroPronto(),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["agenda", "modelos-de-atendimento"] });
      toast.success("Agora este é o roteiro da empresa. Adapte as falas.");
      setModo("editar");
    },
    onError: showApiError,
  });

  if (roteiros.isPending)
    return (
      <Cartao>
        <p className="text-base text-muted-foreground">Carregando…</p>
      </Cartao>
    );
  if (!roteiros.data)
    return (
      <Cartao>
        <p className="text-base">Não foi possível abrir o roteiro.</p>
        <button type="button" className={SECUNDARIO} onClick={() => void roteiros.refetch()}>
          Tentar de novo
        </button>
      </Cartao>
    );

  const lista = roteirosDe(roteiros.data);
  const atual = lista.find((r) => r.id === escolhido) ?? lista[0]!;

  if (modo === "treinar")
    return (
      <TreinarRoteiro
        key={atual.id}
        id={atual.id}
        etapas={atual.etapas}
        aoSair={() => setModo("ler")}
      />
    );

  return (
    <Cartao>
      {lista.length > 1 ? (
        <div role="group" aria-label="Roteiro" className="flex flex-wrap gap-2">
          {lista.map((r) => (
            <button
              key={r.id}
              type="button"
              aria-pressed={r.id === atual.id}
              onClick={() => {
                setEscolhido(r.id);
                setModo("ler");
              }}
              className={cn(
                "min-h-11 rounded-full border px-4 text-base font-medium",
                r.id === atual.id
                  ? "border-primary bg-accent-soft text-primary"
                  : "bg-card hover:bg-secondary",
              )}
            >
              {r.nome}
            </button>
          ))}
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="grid min-w-0 flex-1 gap-0.5">
          <h2 className="text-xl font-bold break-words">{atual.nome}</h2>
          <p className="text-base text-muted-foreground">
            {atual.pronto
              ? "Modelo pronto. Sua empresa ainda não escreveu o dela."
              : "O mesmo roteiro que abre na reunião, dentro da Agenda."}
          </p>
        </div>
        {modo === "ler" && atual.etapas.length > 0 ? (
          <button type="button" className={PRIMARIO} onClick={() => setModo("treinar")}>
            <Microphone size={20} aria-hidden />
            Treinar roteiro
          </button>
        ) : null}
        {podeEditar && atual.modelo ? (
          <button
            type="button"
            className={SECUNDARIO}
            disabled={usarPronto.isPending}
            onClick={() =>
              modo === "editar"
                ? setModo("ler")
                : atual.pronto
                  ? usarPronto.mutate(atual)
                  : setModo("editar")
            }
          >
            <PencilSimple size={18} aria-hidden />
            {modo === "editar" ? "Fechar edição" : atual.pronto ? "Usar e adaptar" : "Editar"}
          </button>
        ) : null}
      </div>

      {!atual.modelo && podeEditar ? (
        <p className="rounded-xl bg-secondary px-4 py-3 text-base">
          Para ter o seu,{" "}
          <Link href="/app/settings/tenant/agenda" className="font-semibold text-primary underline">
            crie um tipo de reunião na Agenda
          </Link>
          .
        </p>
      ) : null}

      {modo === "editar" && atual.modelo ? (
        <EditorDoTipo key={atual.id} tipoId={atual.id} atual={atual.modelo} podeEditar />
      ) : atual.etapas.length > 0 ? (
        <ol className="grid gap-3">
          {atual.etapas.map((e, i) => (
            <li key={i} className="grid gap-1.5 rounded-xl border p-4">
              {e.titulo ? <h3 className="text-base font-semibold">{e.titulo}</h3> : null}
              {e.falas.map((f, j) => (
                <p key={j} className="text-base leading-relaxed break-words">
                  {f}
                </p>
              ))}
            </li>
          ))}
        </ol>
      ) : (
        <p className="rounded-xl bg-secondary px-4 py-6 text-center text-base">
          Este roteiro está vazio. {podeEditar ? "Toque em Editar para escrever as falas." : ""}
        </p>
      )}
    </Cartao>
  );
}
