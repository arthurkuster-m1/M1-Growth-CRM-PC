"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { ListasDeClientes } from "@/components/listas/ListasDeClientes";
import { Recolhivel } from "@/components/listas/Recolhivel";
import { InterruptorAiDecide } from "@/app/app/settings/automacoes/_interruptor";
import { ActivityTab } from "@/app/app/webhooks/_components/ActivityTab";
import { Execucoes } from "@/components/automacoes/Execucoes";
import { GavetaDeGatilhos } from "@/components/automacoes/Gaveta";
import { AjustesDeProtecao, FaixaDasAutomacoes } from "@/components/automacoes/Protecoes";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { nomeLivre, useAutomacoes, useCriarAutomacao } from "@/hooks/automacoes/useAutomacoes";
import { useChannelSessions } from "@/hooks/channels/useChannelSessions";
import { configInicialDoGatilho } from "@/lib/automation/catalogo-de-gatilhos";
import {
  condicaoSugerida,
  gravarGatilhoDeEvento,
  lerGatilhoDeEvento,
} from "@/lib/automation/gatilho-do-fluxo";
import { montarModelo } from "@/lib/automation/modelos-de-automacao";
import type { Idioma } from "@/lib/i18n/idiomas";

import { ModelosProntos } from "./ModelosProntos";
import { TabelaDeAutomacoes } from "./TabelaDeAutomacoes";

/** Aba em pílula: ativa em verde profundo, as outras em cartão branco. */
const ABA =
  "h-11 rounded-full border border-border bg-card px-4 font-medium text-foreground shadow-none hover:bg-secondary data-[state=active]:border-deep data-[state=active]:bg-deep data-[state=active]:font-bold data-[state=active]:text-deep-foreground data-[state=active]:shadow-none lg:h-10";

export function AutomacoesClient({
  freioDaIa,
  idioma,
}: {
  freioDaIa: { ligado: boolean; erroDeLeitura: boolean };
  idioma: Idioma;
}) {
  // As abas do Radix geram ids por `useId`; com SSR eles divergem na hidratação: esqueleto no servidor.
  const montado = useSyncExternalStore(
    useCallback(() => () => {}, []),
    () => true,
    () => false,
  );
  if (!montado) return <Skeleton className="h-64 w-full rounded-2xl" />;

  return (
    <Tabs defaultValue="automacoes" className="flex flex-col gap-4">
      <FaixaDasAutomacoes />
      <TabsList className="h-auto w-full justify-start gap-2 bg-transparent p-0 sm:w-auto">
        <TabsTrigger value="automacoes" className={ABA}>
          Automações
        </TabsTrigger>
        <TabsTrigger value="execucoes" className={ABA}>
          Execuções
        </TabsTrigger>
        <TabsTrigger value="ajustes" className={ABA}>
          Ajustes
        </TabsTrigger>
      </TabsList>
      <TabsContent value="automacoes" className="mt-0">
        <Automacoes />
      </TabsContent>
      <TabsContent value="execucoes" className="mt-0">
        <TodasAsExecucoes />
      </TabsContent>
      <TabsContent value="ajustes" className="mt-0 flex max-w-3xl flex-col gap-4">
        <AjustesDeProtecao />
        {freioDaIa.erroDeLeitura ? (
          <p
            role="alert"
            className="rounded-2xl border border-destructive/40 bg-error-bg p-4 text-sm text-error-fg"
          >
            Não consegui ler agora o estado deste interruptor. Enquanto ele não puder ser lido,
            nenhum passo a IA decide consulta o modelo. Recarregue a página; se continuar, avise
            quem cuida da instalação.
          </p>
        ) : (
          <InterruptorAiDecide ligado={freioDaIa.ligado} idioma={idioma} />
        )}
        <div className="rounded-2xl border border-border bg-card p-4 text-sm">
          <p className="font-semibold">Eventos da Meta (Pixel e CAPI)</p>
          <p className="mt-1 text-muted-foreground">
            A conexão com o Pixel, a venda ganha e os eventos por etapa do funil ficam em{" "}
            <Link href="/app/settings/conversoes" className="font-medium text-foreground underline">
              Conversões
            </Link>
            . Para enviar um evento em outro momento, use o passo «Enviar evento para a Meta» em uma
            automação.
          </p>
        </div>
      </TabsContent>
    </Tabs>
  );
}

function Automacoes() {
  const router = useRouter();
  const { data: linhas } = useAutomacoes();
  const canais = useChannelSessions();
  const criar = useCriarAutomacao();
  const [escolhendo, setEscolhendo] = useState(false);
  const [modelo, setModelo] = useState<string | null>(null);
  const [listasAbertas, setListasAbertas] = useState(false);
  const [modelosAbertos, setModelosAbertos] = useState(false);

  const canal = (canais.data ?? []).find((c) => c.status === "WORKING") ?? null;
  const nomes = (linhas ?? []).map((l) => l.nome);

  return (
    <div className="flex flex-col gap-5">
      <TabelaDeAutomacoes onNova={() => setEscolhendo(true)} criando={criar.isPending} />
      <Recolhivel
        id="listas-de-clientes"
        titulo="Listas de clientes"
        texto="Junte pessoas à mão ou por filtro e dispare automações para elas."
        aberto={listasAbertas}
        onAlternar={() => setListasAbertas((v) => !v)}
      >
        <ListasDeClientes />
      </Recolhivel>
      <Recolhivel
        id="modelos-prontos"
        titulo="Modelos prontos"
        texto="Ao usar, o modelo vira uma automação sua, desligada, para você ajustar."
        aberto={modelosAbertos}
        onAlternar={() => setModelosAbertos((v) => !v)}
      >
      <ModelosProntos
        temCanal={canais.isLoading ? null : canal !== null}
        criando={modelo}
        onUsar={(m) => {
          const { trigger_config, graph } = montarModelo(m, { canalId: canal?.id });
          setModelo(m.id);
          criar.mutate(
            { name: nomeLivre(m.titulo, nomes), trigger_config, draft_graph: graph },
            {
              onSuccess: ({ id }) => {
                toast.success("Criada a partir do modelo. Confira e ligue quando quiser.");
                router.push(`/app/automacoes/${id}`);
              },
              onError: () => setModelo(null),
            },
          );
        }}
      />
      </Recolhivel>
      <GavetaDeGatilhos
        aberta={escolhendo}
        onFechar={() => setEscolhendo(false)}
        onEscolher={(g) => {
          const base = configInicialDoGatilho(g);
          const evento = lerGatilhoDeEvento(base);
          criar.mutate(
            {
              name: nomeLivre(g.titulo, nomes),
              trigger_config: evento
                ? gravarGatilhoDeEvento({ ...evento, condicoes: condicaoSugerida(evento.evento) })
                : base,
            },
            { onSuccess: ({ id }) => router.push(`/app/automacoes/${id}`) },
          );
        }}
      />
    </div>
  );
}

/** O histórico das antigas mora em outra tabela: só aparece para quem ainda tem alguma. */
function TodasAsExecucoes() {
  const { data } = useAutomacoes();
  const temAntiga = (data ?? []).some((l) => l.origem === "regra");
  return (
    <div className="flex flex-col gap-5">
      <Execucoes />
      {temAntiga && (
        <details className="rounded-2xl border border-border bg-card p-4">
          <summary className="min-h-11 cursor-pointer content-center font-medium">
            Histórico das automações do formato antigo
          </summary>
          <div className="mt-3">
            <ActivityTab />
          </div>
        </details>
      )}
    </div>
  );
}
