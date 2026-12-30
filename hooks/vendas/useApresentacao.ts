"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { obterArquivos, LUGAR_DA_AGENDA } from "@/lib/anotacoes/midia/arquivos";
import { apiClient } from "@/lib/api/client";
import {
  canalDaApresentacao,
  enderecoDaApresentacao,
  type Apresentacao,
  type Recado,
} from "@/lib/vendas/apresentacao";
import { slidesDoArquivo } from "@/lib/vendas/slides-do-arquivo";

const rota = (tipo: string) => `/api/v1/agenda/apresentacoes/${tipo}`;
const chave = (tipo: string) => ["agenda", "apresentacao", tipo] as const;

export const useApresentacao = (tipo: string | null) =>
  useQuery({
    queryKey: chave(tipo ?? ""),
    enabled: tipo !== null,
    queryFn: async () =>
      (await apiClient.get<{ data: { apresentacao: Apresentacao | null } }>(rota(tipo!))).data
        .apresentacao,
  });

export function useSalvarApresentacao(tipo: string) {
  const qc = useQueryClient();
  return useMutation({
    // Uma de cada vez: duas marcações seguidas chegariam trocadas.
    scope: { id: `apresentacao:${tipo}` },
    mutationFn: (apresentacao: Apresentacao | null) => apiClient.put(rota(tipo), { apresentacao }),
    onMutate: async (nova) => {
      await qc.cancelQueries({ queryKey: chave(tipo) });
      qc.setQueryData(chave(tipo), nova);
    },
    onError: (e) => {
      showApiError(e);
      void qc.invalidateQueries({ queryKey: chave(tipo) });
    },
  });
}

/** Prepara e sobe os slides, um por um. Devolve os nomes, na ordem. */
export async function enviarSlides(
  tipo: string,
  escolhidos: File[],
  aoAndar: (feitos: number, total: number) => void,
): Promise<string[]> {
  const arquivos = await obterArquivos({ ...LUGAR_DA_AGENDA, envio: rota(tipo) });
  const nomes: string[] = [];
  await slidesDoArquivo(escolhidos, async (total, slide) => {
    nomes.push(await arquivos.adicionar(slide, slide.name, slide.type));
    aoAndar(nomes.length, total);
  });
  return nomes;
}

/** O guia mandando na janela que o cliente vê. A janela também pode passar o slide, pelo teclado dela. */
export function useJanelaDoCliente({
  reuniao,
  slides,
  atual,
  aoIr,
}: {
  reuniao: string;
  slides: readonly string[];
  atual: number;
  aoIr: (slide: number) => void;
}) {
  const [aberta, setAberta] = useState(false);
  const canal = useRef<BroadcastChannel | null>(null);
  const agora = useRef({ slides, atual, aoIr });
  useEffect(() => {
    agora.current = { slides, atual, aoIr };
  });
  const lista = slides.join();

  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const c = new BroadcastChannel(canalDaApresentacao(reuniao));
    const mandar = (r: Recado) => c.postMessage(r);
    c.onmessage = ({ data }: MessageEvent<Recado>) => {
      if (data.de !== "tela") return;
      if (data.tipo === "ir") return agora.current.aoIr(data.atual);
      setAberta(data.tipo === "oi");
      if (data.tipo === "oi")
        mandar({
          de: "guia",
          tipo: "estado",
          slides: [...agora.current.slides],
          atual: agora.current.atual,
        });
    };
    canal.current = c;
    // O guia foi recarregado com a janela do cliente aberta: ela responde "oi".
    mandar({ de: "guia", tipo: "cade" });
    return () => {
      canal.current = null;
      c.close();
    };
  }, [reuniao]);

  useEffect(() => {
    if (!lista) return;
    canal.current?.postMessage({
      de: "guia",
      tipo: "estado",
      slides: lista.split(","),
      atual,
    } satisfies Recado);
  }, [lista, atual]);

  return {
    aberta,
    /** `false` = o navegador bloqueou a janela. */
    abrir: (): boolean =>
      window.open(
        enderecoDaApresentacao(reuniao),
        `apresentacao-${reuniao}`,
        // Uma janela larga, e não uma aba: ao lado da chamada, a aba ficaria estreita e o slide, pequeno.
        "popup,width=1280,height=760",
      ) !== null,
  };
}
