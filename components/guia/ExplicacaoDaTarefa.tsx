"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useMemo } from "react";

import { useClienteDaAgencia } from "@/components/agencia/ClienteDaAgenciaProvider";
import { apiClient } from "@/lib/api/client";
import type { ExplicacaoDaTarefa as Explicacao } from "@/lib/guia/cronograma-do-plano-guardado";

// O texto do Guia traz o catálogo inteiro junto: só baixa quando há o que explicar.
const InfoDaTarefa = dynamic(
  () => import("@/app/app/guia/_tarefa-info").then((m) => m.InfoDaTarefa),
  { ssr: false },
);

/**
 * O QUE ESTA TAREFA SIGNIFICA, na ficha dela: por que fazer, como e onde, direto do Guia. É a mesma peça no
 * Cronograma, em Tarefas e no Modo agência. Tarefa que não veio do Guia não mostra nada.
 */
export function ExplicacaoDaTarefa(alvo: { tarefa: string } | { acao: string }) {
  const daAgencia = useClienteDaAgencia() !== null;
  const busca = new URLSearchParams(alvo).toString();
  const { data } = useQuery({
    queryKey: ["cronograma-explicacao", busca],
    queryFn: async () =>
      (
        await apiClient.get<{ data: { explicacao: Explicacao | null } }>(
          `/api/v1/marketing/cronograma/explicacao?${busca}`,
        )
      ).data.explicacao ?? null,
    retry: false,
    staleTime: 60_000,
  });
  const passosFeitos = useMemo(() => new Set(data?.passosFeitos ?? []), [data]);
  const feitas = useMemo(() => new Set(data?.feitas ?? []), [data]);
  if (!data || (!data.caminho && !data.acao)) return null;
  return (
    <InfoDaTarefa
      caminho={data.caminho}
      acao={data.acao}
      configuracoes={data.configuracoes}
      passosFeitos={passosFeitos}
      feitas={feitas}
      // No Modo agência os botões abririam a tela da empresa da sessão, não a deste cliente.
      semLinks={daAgencia}
      aoVerMotores={() => window.location.assign("/app/guia?fase=2")}
    />
  );
}
