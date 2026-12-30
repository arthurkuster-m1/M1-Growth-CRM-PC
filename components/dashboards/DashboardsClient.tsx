"use client";

import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";

import { Atendimento, type DadosDeAtendimento } from "@/components/dashboards/Atendimento";
import { PerdasPanel } from "@/components/dashboards/PerdasPanel";
import { PrevisaoPanel } from "@/components/dashboards/PrevisaoPanel";
import { Relatorios } from "@/components/dashboards/atividades/Relatorios";
import { useClienteDaAgencia } from "@/components/agencia/ClienteDaAgenciaProvider";
import { FotoDaEmpresa } from "@/components/empresa/FotoDaEmpresa";
import { useActiveOrgSeguro } from "@/hooks/auth/AuthProvider";
import { CompartilharPagina } from "@/components/marketing/CompartilharPagina";
import { CHAVE_DOS_DASHBOARDS } from "@/lib/dashboards/chave";
import { ShareNetwork } from "@/lib/ui/icons";
import { ROLE_RANK } from "@/lib/auth/types";
import { Business, type DadosDeBusiness } from "@/components/dashboards/Business";
import { Comercial } from "@/components/dashboards/Comercial";
import type { DadosDoComercial } from "@/components/dashboards/comercial/tipos";
import { ProspeccaoAtiva, type DadosDeProspeccao } from "@/components/dashboards/ProspeccaoAtiva";
import { SeletorDeCampanhas } from "@/components/dashboards/SeletorDeCampanhas";
import { TrafegoPago, type DadosDeTrafego } from "@/components/dashboards/TrafegoPago";
import { SeletorDePeriodo } from "@/components/motor/CalendarioDePeriodo";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { CaixaRedonda } from "@/components/ui/CaixaRedonda";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAtalhosDePeriodo } from "@/components/motor/atalhos-de-periodo";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { PAINEIS, type IdDoPainel } from "@/lib/dashboards/visibilidade";
import {
  CalendarCheck,
  ChartLineUp,
  ClockCounterClockwise,
  Eye,
  Megaphone,
  Receipt,
  UsersThree,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

type Painel = IdDoPainel;

/**
 * OS DASHBOARDS (D0 — protótipo visual): Tráfego Pago · Prospecção Ativa · Business · Atendimento.
 * Cabeçalho único (período, campanha, comparação); a cor de destaque é a da marca da empresa.
 * Os números são de EXEMPLO e a tela diz isso; cada painel liga nos dados reais por fases.
 */
export function DashboardsClient({
  empresa,
  logoUrl = null,
  painelInicial,
  publico = false,
}: {
  empresa: string;
  /** A logo da empresa, no quadradinho da capa; sem ela aparecem as iniciais. */
  logoUrl?: string | null;
  painelInicial?: string;
  /** Aberto pelo link sem login: só leitura, sem as opções de quem administra. */
  publico?: boolean;
}) {
  const t = useT();
  const [escolhido, setPainel] = useState<Painel>(
    (PAINEIS as readonly string[]).includes(painelInicial ?? "")
      ? (painelInicial as Painel)
      : "trafego",
  );
  const { atalhos, hoje } = useAtalhosDePeriodo();
  const papel = useActiveOrgSeguro()?.role;
  const [compartilhando, setCompartilhando] = useState(false);
  // No modo agência só valem os painéis cujos dados já sabem de qual cliente falar; os demais
  // (Atividades, Previsão e Perdas) leem a empresa da sessão e ficam de fora.
  const noModoAgencia = useClienteDaAgencia() !== null;
  const podeVerPerdas = papel !== undefined && ROLE_RANK[papel] >= ROLE_RANK.manager;
  const [janela, setJanela] = useState(() => ({ de: `${hoje.slice(0, 7)}-01`, ate: hoje }));
  const [campanhas, setCampanhas] = useState<string[]>([]);
  const [campanhasDeProspeccao, setCampanhasDeProspeccao] = useState<string[]>([]);
  const queryClient = useQueryClient();
  const visibilidade = useQuery({
    queryKey: ["dashboard-visibilidade"],
    staleTime: 60_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { ocultos: Painel[]; podeEditar: boolean } }>(
          "/api/v1/dashboards/visibilidade",
        )
      ).data,
  });
  const ocultos = visibilidade.data?.ocultos ?? [];
  const salvarOcultos = async (novos: Painel[]) => {
    await apiClient.put("/api/v1/dashboards/visibilidade", { ocultos: novos });
    await queryClient.invalidateQueries({ queryKey: ["dashboard-visibilidade"] });
  };

  const todasAsAbas: Array<{
    id: Painel;
    rotulo: string;
    icone: React.ReactNode;
    breve?: boolean;
  }> = [
    {
      id: "trafego",
      rotulo: t("Tráfego Pago"),
      icone: <Megaphone size={16} weight="duotone" aria-hidden />,
    },
    {
      id: "prospeccao",
      rotulo: t("Prospecção Ativa"),
      icone: <UsersThree size={16} weight="duotone" aria-hidden />,
    },
    {
      id: "comercial",
      rotulo: t("Comercial"),
      icone: <CalendarCheck size={16} weight="duotone" aria-hidden />,
    },
    {
      id: "atendimento",
      rotulo: t("Atendimento"),
      icone: <ChartLineUp size={16} weight="duotone" aria-hidden />,
    },
    {
      id: "business",
      rotulo: t("Business"),
      icone: <Receipt size={16} weight="duotone" aria-hidden />,
    },
    {
      id: "atividades",
      rotulo: t("Atividades"),
      icone: <ClockCounterClockwise size={16} weight="duotone" aria-hidden />,
    },
  ];
  const abas = todasAsAbas.filter(
    (a) => !ocultos.includes(a.id) && !(noModoAgencia && a.id === "atividades"),
  );
  // Se o painel escolhido foi escondido, cai no primeiro que sobrou.
  const painel: Painel = abas.some((a) => a.id === escolhido)
    ? escolhido
    : (abas[0]?.id ?? escolhido);
  // No celular a fila de abas não cabe inteira: a escolhida (inclusive a que veio pelo link) rola para a vista.
  const filaDeAbas = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fila = filaDeAbas.current;
    const aba = fila?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (fila && aba) {
      fila.scrollLeft = aba.offsetLeft - fila.offsetLeft - (fila.clientWidth - aba.offsetWidth) / 2;
    }
  }, [painel]);

  const atendimento = useQuery({
    queryKey: ["dashboard-atendimento", janela.de, janela.ate],
    enabled: painel === "atendimento",
    staleTime: 30_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: DadosDeAtendimento }>(
          `/api/v1/dashboards/atendimento?de=${janela.de}&ate=${janela.ate}`,
        )
      ).data,
  });
  const [mesesAtivo, setMesesAtivo] = useState(6);
  const business = useQuery({
    queryKey: ["dashboard-business", janela.de, janela.ate, mesesAtivo],
    enabled: painel === "business",
    staleTime: 30_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: DadosDeBusiness }>(
          `/api/v1/dashboards/business?de=${janela.de}&ate=${janela.ate}&ativo=${mesesAtivo}`,
        )
      ).data,
  });
  const prospeccao = useQuery({
    queryKey: ["dashboard-prospeccao", janela.de, janela.ate, campanhasDeProspeccao.join(",")],
    enabled: painel === "prospeccao",
    staleTime: 30_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: DadosDeProspeccao }>(
          `/api/v1/dashboards/prospeccao?de=${janela.de}&ate=${janela.ate}${
            campanhasDeProspeccao.length > 0 ? `&campanhas=${campanhasDeProspeccao.join(",")}` : ""
          }`,
        )
      ).data,
  });
  const [doComercial, setDoComercial] = useState({
    origem: "captacao",
    campanhas: [] as string[],
    responsavel: "",
  });
  const comercial = useQuery({
    queryKey: [
      "dashboard-comercial",
      janela.de,
      janela.ate,
      doComercial.origem,
      doComercial.campanhas.join(","),
      doComercial.responsavel,
    ],
    enabled: painel === "comercial",
    staleTime: 30_000,
    // Mudar um filtro não apaga a tela: os números de antes ficam até os novos chegarem.
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const busca = new URLSearchParams({
        de: janela.de,
        ate: janela.ate,
        origem: doComercial.origem,
      });
      if (doComercial.campanhas.length > 0) busca.set("campanhas", doComercial.campanhas.join(","));
      if (doComercial.responsavel) busca.set("responsavel", doComercial.responsavel);
      return (
        await apiClient.get<{ data: DadosDoComercial }>(
          `/api/v1/dashboards/comercial?${busca.toString()}`,
          { timeoutMs: 45_000 },
        )
      ).data;
    },
  });
  const trafego = useQuery({
    queryKey: ["dashboard-trafego", janela.de, janela.ate, campanhas.join(",")],
    enabled: painel === "trafego",
    staleTime: 30_000,
    queryFn: async () =>
      (
        await apiClient.get<{ data: DadosDeTrafego }>(
          `/api/v1/dashboards/trafego?de=${janela.de}&ate=${janela.ate}${
            campanhas.length > 0 ? `&campanhas=${campanhas.join(",")}` : ""
          }`,
        )
      ).data,
  });

  return (
    <div
      className={cn(
        // No celular a tela ocupa a largura toda: cancela o `p-4` lateral do <main> (o conteúdo
        // ficava com duas camadas de margem) e deixa só uma faixa fina de respiro. Na página pública
        // não há <main> em volta, então não há padding a cancelar.
        "flex max-w-[2000px] min-w-0 flex-col gap-3 px-2.5 pb-4 sm:mx-auto sm:w-full sm:gap-4 sm:p-6",
        !publico && "-mx-4 sm:mx-auto",
      )}
    >
      <header className="relative flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-[22px] bg-deep p-4 text-deep-foreground shadow-md sm:p-6">
        {!publico && !noModoAgencia && podeVerPerdas ? (
          <button
            type="button"
            onClick={() => setCompartilhando(true)}
            aria-label={t("Compartilhar com o cliente")}
            title={t("Compartilhar com o cliente")}
            className="absolute top-3 right-3 grid size-10 place-items-center rounded-full bg-white/14 text-deep-foreground transition-colors hover:bg-white/25 sm:top-4 sm:right-4"
          >
            <ShareNetwork size={18} aria-hidden />
          </button>
        ) : null}
        <div className="flex min-w-0 items-center gap-3 pr-10">
          <FotoDaEmpresa
            tamanho="lg"
            nome={empresa}
            logoUrl={logoUrl}
            classeSemLogo="border-transparent bg-white/16 font-bold text-deep-foreground"
          />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-bold tracking-tight sm:text-3xl">
              {t("Dashboards")}
            </h1>
            <p className="truncate text-sm text-deep-foreground opacity-85">
              {empresa} · {t("Performance ao vivo")}
            </p>
          </div>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-2 rounded-full bg-white/14 px-3.5 py-1.5 text-xs font-bold text-deep-foreground",
            // Deixa livre o canto do botão de compartilhar.
            !publico && !noModoAgencia && podeVerPerdas && "sm:mr-12",
          )}
        >
          <span className={cn("h-2 w-2 rounded-full", "bg-green-400")} aria-hidden />
          {painel === "trafego"
            ? t("Dados reais · Meta Ads + CRM")
            : painel === "business"
              ? t("Dados reais · vendas e parcelas")
              : painel === "atendimento"
                ? t("Dados reais · conversas e mensagens")
                : painel === "comercial"
                  ? t("Dados reais · leads, ações, agenda e vendas")
                  : painel === "atividades"
                    ? t("Dados reais · atividades da operação")
                    : t("Dados reais · CRM, abordagens e vendas")}
        </span>
      </header>

      <div
        ref={filaDeAbas}
        role="tablist"
        aria-label={t("Dashboards")}
        className="flex max-w-full [scrollbar-width:none] gap-1.5 overflow-x-auto [&::-webkit-scrollbar]:hidden"
      >
        {abas.map((a) => (
          <button
            key={a.id}
            type="button"
            role="tab"
            aria-selected={painel === a.id}
            onClick={() => setPainel(a.id)}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
              painel === a.id
                ? "border-deep bg-deep font-bold text-deep-foreground"
                : "bg-card text-foreground hover:bg-secondary",
            )}
          >
            {a.icone}
            {a.rotulo}
            {a.breve ? (
              <span className="rounded-full bg-secondary px-1.5 py-0.5 text-[10px]">
                {t("Em breve")}
              </span>
            ) : null}
          </button>
        ))}
        {visibilidade.data?.podeEditar && !publico ? (
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                title={t("Escolher quais dashboards esta empresa usa")}
                className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border bg-card px-4 text-sm text-foreground hover:bg-secondary"
              >
                <Eye size={16} aria-hidden />
                {t("Dashboards desta empresa")}
              </button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-64 p-2">
              <p className="px-1 pb-1 text-xs font-semibold tracking-wider text-text-subtle uppercase">
                {t("Mostrar para esta empresa")}
              </p>
              {todasAsAbas.map((a) => (
                <label
                  key={a.id}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-secondary"
                >
                  <CaixaRedonda
                    checked={!ocultos.includes(a.id)}
                    onChange={(e) =>
                      void salvarOcultos(
                        e.target.checked ? ocultos.filter((o) => o !== a.id) : [...ocultos, a.id],
                      )
                    }
                  />
                  {a.rotulo}
                </label>
              ))}
              <p className="px-1 pt-1 text-[11px] text-muted-foreground">
                {t("Só o administrador da plataforma vê esta opção.")}
              </p>
            </PopoverContent>
          </Popover>
        ) : null}
      </div>

      {!publico && !noModoAgencia && podeVerPerdas ? (
        <CompartilharPagina
          aberto={compartilhando}
          aoFechar={() => setCompartilhando(false)}
          chave={CHAVE_DOS_DASHBOARDS}
          temPublicado
        />
      ) : null}

      {/* No celular os filtros dividem a largura do bloco por igual (sem sobra à direita).
          Atividades tem o próprio seletor de período dentro da página. */}
      {painel === "atividades" ? null : (
        <div className="grid grid-cols-1 items-center gap-2 rounded-[22px] border bg-card p-3 sm:flex sm:flex-wrap sm:p-4">
          <div
            className={cn(
              "min-w-0 [&_button]:w-full [&_button]:justify-center sm:[&_button]:w-auto",
            )}
          >
            <SeletorDePeriodo
              de={janela.de}
              ate={janela.ate}
              rotulo={t("Período")}
              atalhos={atalhos}
              aoMudar={setJanela}
            />
          </div>
          {painel === "prospeccao" ? (
            <div className="min-w-0 [&_button]:w-full [&_button]:justify-center sm:[&_button]:w-auto">
              <SeletorDeCampanhas
                catalogo={prospeccao.data?.catalogo ?? []}
                escolhidas={campanhasDeProspeccao}
                aoMudar={setCampanhasDeProspeccao}
              />
            </div>
          ) : null}
          {painel === "trafego" ? (
            <div className="min-w-0 [&_button]:w-full [&_button]:justify-center sm:[&_button]:w-auto">
              <SeletorDeCampanhas
                catalogo={trafego.data?.catalogo ?? []}
                escolhidas={campanhas}
                aoMudar={setCampanhas}
              />
            </div>
          ) : null}
          {painel === "comercial" ? (
            <>
              {doComercial.campanhas.length === 0 ? (
                <SeletorEmPopup
                  rotulo={t("Origem dos leads")}
                  valor={doComercial.origem}
                  aoEscolher={(origem) => setDoComercial((f) => ({ ...f, origem }))}
                  opcoes={[
                    { id: "captacao", rotulo: t("Leads que chegaram") },
                    { id: "prospeccao", rotulo: t("Prospecção ativa") },
                    { id: "todos", rotulo: t("Todas as origens") },
                  ]}
                  className="min-h-11 rounded-full px-4 sm:w-52"
                />
              ) : null}
              <div className="min-w-0 [&_button]:w-full [&_button]:justify-center sm:[&_button]:w-auto">
                <SeletorDeCampanhas
                  catalogo={comercial.data?.catalogo.campanhas ?? []}
                  escolhidas={doComercial.campanhas}
                  aoMudar={(ids) => setDoComercial((f) => ({ ...f, campanhas: ids }))}
                />
              </div>
              <SeletorEmPopup
                rotulo={t("Responsável")}
                valor={doComercial.responsavel}
                aoEscolher={(responsavel) => setDoComercial((f) => ({ ...f, responsavel }))}
                placeholder={t("Toda a equipe")}
                rotuloVazio={t("Toda a equipe")}
                opcoes={(comercial.data?.catalogo.responsaveis ?? []).map((p) => ({
                  id: p.id,
                  rotulo: p.nome,
                }))}
                className="min-h-11 rounded-full px-4 sm:w-52"
              />
            </>
          ) : null}
          <span className="text-center text-xs text-muted-foreground sm:ml-auto sm:text-right">
            {t("Variações (▲▼) comparam com o período anterior de mesmo tamanho.")}
          </span>
        </div>
      )}

      {painel === "trafego" ? (
        trafego.isLoading ? (
          <div className="h-48 animate-pulse rounded-[22px] bg-secondary" aria-busy="true" />
        ) : trafego.isError || !trafego.data ? (
          <p className="rounded-[22px] border border-dashed bg-card p-6 text-sm text-muted-foreground">
            {t("Não consegui carregar os números de tráfego agora. Tente de novo em instantes.")}
          </p>
        ) : trafego.data.catalogo.length === 0 ? (
          <p className="rounded-[22px] border border-dashed bg-card p-6 text-sm text-muted-foreground">
            {t(
              "Nenhuma campanha de tráfego pago cadastrada. Crie uma em Campanhas para ver os números aqui.",
            )}
          </p>
        ) : (
          <TrafegoPago dados={trafego.data} />
        )
      ) : null}
      {painel === "business" ? (
        business.isLoading ? (
          <div className="h-48 animate-pulse rounded-[22px] bg-secondary" aria-busy="true" />
        ) : business.isError || !business.data ? (
          <p className="rounded-[22px] border border-dashed bg-card p-6 text-sm text-muted-foreground">
            {t("Não consegui carregar os números do Business agora. Tente de novo em instantes.")}
          </p>
        ) : (
          <Business dados={business.data} aoMudarMeses={setMesesAtivo} />
        )
      ) : null}
      {painel === "atendimento" ? (
        atendimento.isLoading ? (
          <div className="h-48 animate-pulse rounded-[22px] bg-secondary" aria-busy="true" />
        ) : atendimento.isError || !atendimento.data ? (
          <p className="rounded-[22px] border border-dashed bg-card p-6 text-sm text-muted-foreground">
            {t(
              "Não consegui carregar os números de atendimento agora. Tente de novo em instantes.",
            )}
          </p>
        ) : (
          <div className="grid min-w-0 gap-4">
            <Atendimento
              periodo={janela}
              podeVerAtrito={papel !== undefined && ROLE_RANK[papel] >= ROLE_RANK.agent}
              podeEditarRegua={podeVerPerdas}
              dados={atendimento.data}
              aoSalvarHorario={async (h) => {
                await apiClient.put("/api/v1/dashboards/atendimento", h);
                await queryClient.invalidateQueries({ queryKey: ["dashboard-atendimento"] });
              }}
            />
            {/* Vindos da página Desempenho: a previsão do que ainda vai ser vendido (funil aberto,
                ponderado pela chance de fechar) e o porquê de cada perda no período escolhido.
                Perdas é do gerente para cima (o funil inteiro). */}
            {noModoAgencia || publico ? null : <PrevisaoPanel />}
            {podeVerPerdas && !noModoAgencia && !publico ? <PerdasPanel periodo={janela} /> : null}
          </div>
        )
      ) : null}
      {painel === "comercial" ? (
        comercial.isLoading ? (
          <div className="h-48 animate-pulse rounded-[22px] bg-secondary" aria-busy="true" />
        ) : comercial.isError || !comercial.data ? (
          <p className="rounded-[22px] border border-dashed bg-card p-6 text-sm text-muted-foreground">
            {t("Não consegui carregar os números do Comercial agora. Tente de novo em instantes.")}
          </p>
        ) : (
          <div
            className={cn(
              "min-w-0 transition-opacity",
              comercial.isPlaceholderData && "opacity-60",
            )}
            aria-busy={comercial.isPlaceholderData}
          >
            <Comercial
              dados={comercial.data}
              periodo={janela}
              comNomes={!publico && papel !== undefined && ROLE_RANK[papel] >= ROLE_RANK.agent}
              comAgenda={!noModoAgencia}
              comLink={!noModoAgencia && !publico}
              aoSalvarValor={async (valor_cents) => {
                await apiClient.put("/api/v1/dashboards/comercial", { valor_cents });
                await queryClient.invalidateQueries({ queryKey: ["dashboard-comercial"] });
              }}
            />
          </div>
        )
      ) : null}
      {painel === "atividades" ? <Relatorios abaInicial="atividades" /> : null}
      {painel === "prospeccao" ? (
        prospeccao.isLoading ? (
          <div className="h-48 animate-pulse rounded-[22px] bg-secondary" aria-busy="true" />
        ) : prospeccao.isError || !prospeccao.data ? (
          <p className="rounded-[22px] border border-dashed bg-card p-6 text-sm text-muted-foreground">
            {t("Não consegui carregar os números de prospecção agora. Tente de novo em instantes.")}
          </p>
        ) : (
          <ProspeccaoAtiva dados={prospeccao.data} />
        )
      ) : null}
    </div>
  );
}
