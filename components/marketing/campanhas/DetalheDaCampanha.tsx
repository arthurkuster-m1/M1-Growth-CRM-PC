"use client";

import { pedirFecharJanela } from "@/lib/agencia/embutido";
import { NumeroQueCabe } from "@/components/ui/NumeroQueCabe";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { SeletorDeData } from "@/components/marketing/cronograma/SeletorDeData";
import {
  COR_DA_NOTA,
  COR_DO_CANAL,
  COR_DO_STATUS,
  rotuloDaNota,
  rotuloDoCanal,
  rotuloDoPeriodo,
  rotuloDoStatus,
} from "@/components/marketing/campanhas/rotulos";
import { useConfirmar } from "@/components/marketing/campanhas/useConfirmar";
import { AgendamentosDaCampanha } from "@/components/marketing/campanhas/AgendamentosDaCampanha";
import { LandingPagesDaCampanha } from "@/components/marketing/campanhas/LandingPagesDaCampanha";
import { OrigemDosLeads } from "@/components/marketing/campanhas/OrigemDosLeads";
import { WebhooksDaCampanha } from "@/components/marketing/campanhas/WebhooksDaCampanha";
import { DistribuicaoDeLeads } from "@/components/marketing/campanhas/DistribuicaoDeLeads";
import { EntradaDeLeads } from "@/components/marketing/campanhas/EntradaDeLeads";
import { FunilDeConversao } from "@/components/marketing/campanhas/FunilDeConversao";
import { AbordagensDaCampanha } from "@/components/marketing/campanhas/AbordagensDaCampanha";
import { CriativosDaCampanha } from "@/components/marketing/campanhas/CriativosDaCampanha";
import { DiaADiaDaCampanha } from "@/components/marketing/campanhas/DiaADiaDaCampanha";
import { ResumoDaCampanha } from "@/components/marketing/campanhas/ResumoDaCampanha";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useClienteDaAgencia } from "@/components/agencia/ClienteDaAgenciaProvider";
import { CampoDeDescricao } from "@/components/anotacoes/CampoDeDescricao";
import { EditorDeTexto } from "@/components/anotacoes/EditorDeTexto";
import { ENVIO_DAS_IMAGENS_DA_PECA, lugarDaPeca } from "@/components/conteudo/ConteudoDaPeca";
import { CaixaRedonda } from "@/components/ui/CaixaRedonda";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SeletorDeOpcao } from "@/components/motor/SeletorDeOpcao";
import { useActiveOrg } from "@/hooks/auth/AuthProvider";
import { useT } from "@/hooks/i18n/useT";
import { useCatalogoDeProdutos } from "@/hooks/vendas/useCatalogoDeProdutos";
import {
  useCampanhasDeDemanda,
  useDiasDaCampanha,
  useNotasDaCampanha,
  useOpcoesDoMeta,
  useSincronizarComMeta,
  type EdicaoDeCampanha,
} from "@/hooks/marketing/useCampanhasDeDemanda";
import { ApagarCampanhasDialog } from "@/components/marketing/campanhas/ApagarCampanhasDialog";
import { lerNumero } from "@/lib/marketing/calculadora";
import { diasParaOrcamento, equivalenciasDoOrcamento } from "@/lib/marketing/orcamento-equivalente";
import {
  investimentoBaseDasMetas,
  metasRelacionadas,
  type CampoQueMudou,
} from "@/lib/marketing/metas-calculo";
import {
  CANAIS_DA_CAMPANHA,
  PERIODOS_DO_ORCAMENTO,
  STATUS_DA_CAMPANHA,
  TIPOS_DE_NOTA,
  investimentoLiquido,
  periodoDasMetas,
  type CampanhaDeDemanda,
  type TipoDeNota,
} from "@/lib/marketing/campanhas";
import {
  abaValida,
  ehAbaOpcional,
  opcionaisDaCampanha,
  type AbaDaCampanha,
} from "@/lib/marketing/campanhas-abas";
import { AutomacoesDaCampanha } from "@/components/marketing/campanhas/AutomacoesDaCampanha";
import { ListaDeLeadsDaCampanha } from "@/components/marketing/campanhas/ListaDeLeadsDaCampanha";
import { CadenciaDaCampanha } from "@/components/marketing/campanhas/CadenciaDaCampanha";
import { MotorDaCampanha } from "@/components/marketing/campanhas/MotorDaCampanha";
import { AbasDaCampanha } from "@/components/marketing/campanhas/AbasDaCampanha";
import { hojeIso, periodoComDados } from "@/lib/marketing/campanhas-resumo";
import { periodoPadraoDaCampanha } from "@/lib/marketing/periodo-da-campanha";
import { moedaDoNumero } from "@/lib/marketing/produtos-csv";
import type { Documento } from "@/lib/anotacoes/documento";
import type { LugarDosArquivos } from "@/lib/anotacoes/midia/arquivos";
import {
  escreverDescricao,
  lerDescricao,
  LIMITE_DAS_NOTAS_DA_CAMPANHA,
} from "@/lib/tarefas/descricao";
import type { CorDaOpcao } from "@/lib/tarefas/opcoes-de-status";
import {
  CalendarBlank,
  CaretDown,
  CaretRight,
  CurrencyDollar,
  Megaphone,
  NotePencil,
  Package,
  Plus,
  Target,
  Trash,
  X,
} from "@/lib/ui/icons";
import {
  CartaoDePasso,
  IconeDoCartao,
  ProgressoDoCadastro,
  TituloDaSecao,
} from "@/components/marketing/campanhas/visual/Pecas";
import { cn } from "@/lib/utils";
import { CampoDeMoeda } from "@/components/ui/CampoDeMoeda";
import { textoDaMoeda } from "@/lib/moeda-digitada";

const CAMPO =
  "h-10 w-full rounded-xl border bg-card px-3 text-sm outline-hidden focus:border-primary/60 focus:ring-2 focus:ring-primary/20 disabled:opacity-60";
const AREA =
  "w-full rounded-xl border bg-card px-3 py-2 text-sm outline-hidden focus:border-primary/60 focus:ring-2 focus:ring-primary/20 disabled:opacity-60";

const TOM_DO_BLOCO = {
  blue: "blue",
  emerald: "emerald",
  violet: "violet",
  amber: "amber",
  teal: "teal",
  rose: "rose",
} as const;

function Bloco({
  titulo,
  children,
  tom = "blue",
  ajuda,
}: {
  titulo: string;
  children: ReactNode;
  tom?: keyof typeof TOM_DO_BLOCO;
  ajuda?: string;
}) {
  return (
    <section className="grid grid-cols-1 gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
      <TituloDaSecao icone={NotePencil} tom={TOM_DO_BLOCO[tom]} ajuda={ajuda}>
        {titulo}
      </TituloDaSecao>
      {children}
    </section>
  );
}

function Rotulo({ texto, children }: { texto: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{texto}</span>
      {children}
    </label>
  );
}

/** Um campo de texto que grava ao sair (blur), só se mudou. */
function TextoGravavel({
  valor,
  aoGravar,
  desabilitado,
  rotulo,
  longo,
  max,
  className,
}: {
  valor: string;
  aoGravar: (v: string) => void;
  desabilitado: boolean;
  rotulo: string;
  longo?: boolean;
  max: number;
  className?: string;
}) {
  const [v, setV] = useState(valor);
  useEffect(() => setV(valor), [valor]);
  const comum = {
    value: v,
    maxLength: max,
    disabled: desabilitado,
    "aria-label": rotulo,
    onChange: (e: { target: { value: string } }) => setV(e.target.value),
    onBlur: () => v !== valor && aoGravar(v),
  };
  return longo ? (
    <textarea rows={3} className={AREA} {...comum} />
  ) : (
    <input className={cn(CAMPO, className)} {...comum} />
  );
}

/** Um número (ou dinheiro) que grava ao sair; vazio limpa. */
function NumeroGravavel({
  valor,
  aoGravar,
  desabilitado,
  rotulo,
  inteiro,
  prefixo,
  className,
}: {
  valor: number | null;
  aoGravar: (n: number | null) => void;
  desabilitado: boolean;
  rotulo: string;
  inteiro?: boolean;
  prefixo?: string;
  className?: string;
}) {
  const dinheiro = prefixo === "R$";
  const inicial =
    valor === null
      ? ""
      : dinheiro
        ? textoDaMoeda(Math.round(valor * 100))
        : String(valor).replace(".", ",");
  const [v, setV] = useState(inicial);
  useEffect(() => setV(inicial), [inicial]);
  const comum = {
    disabled: desabilitado,
    "aria-label": rotulo,
    onBlur: () => {
      if (v === inicial) return;
      if (v.trim() === "") return aoGravar(null);
      const n = lerNumero(v);
      if (n === null || n < 0) return setV(inicial);
      aoGravar(inteiro ? Math.round(n) : n);
    },
    className: cn(CAMPO, className),
  };
  if (dinheiro) return <CampoDeMoeda {...comum} valor={v} aoMudar={setV} />;
  return (
    <div className="relative">
      {prefixo ? (
        <span className="pointer-events-none absolute inset-y-0 left-3 grid place-items-center text-sm text-muted-foreground">
          {prefixo}
        </span>
      ) : null}
      <input
        {...comum}
        value={v}
        inputMode="decimal"
        maxLength={16}
        onChange={(e) => setV(e.target.value.replace(/[^\d.,]/g, ""))}
        className={cn(comum.className, prefixo && "pl-10")}
      />
    </div>
  );
}

/**
 * As portas dos arquivos da campanha: as do conteúdo, que guardam na empresa do Modo agência (o
 * cliente que está aberto) e levam a empresa no endereço.
 */
function useLugarDaCampanha(): LugarDosArquivos {
  const cliente = useClienteDaAgencia();
  const org = useActiveOrg();
  const orgId = cliente?.id ?? org?.orgId ?? "";
  return useMemo(() => lugarDaPeca(orgId), [orgId]);
}

/** As NOTAS da campanha: o editor de anotações; grava sozinho ao parar de digitar. */
function NotasDaCampanha({
  valor,
  podeEditar,
  aoSalvar,
}: {
  valor: string;
  podeEditar: boolean;
  aoSalvar: (texto: string) => void;
}) {
  const t = useT();
  return (
    <CampoDeDescricao
      rotulo={t("Notas da campanha")}
      valor={valor}
      podeEditar={podeEditar}
      aoSalvar={(texto) => aoSalvar(texto ?? "")}
      limite={LIMITE_DAS_NOTAS_DA_CAMPANHA}
      avisoDeTamanho={t(
        "As notas ficaram grandes demais — as últimas alterações não foram salvas.",
      )}
      lugar={useLugarDaCampanha()}
      envioDasImagens={ENVIO_DAS_IMAGENS_DA_PECA}
    />
  );
}

/** Um título de seção pequeno dentro do cartão do cadastro. */
function SecaoPequena({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="grid gap-2 border-t pt-3">
      <h3 className="text-[11px] font-semibold tracking-wider text-text-subtle uppercase">
        {titulo}
      </h3>
      {children}
    </div>
  );
}

export function DetalheDaCampanha({ id }: { id: string }) {
  const t = useT();
  const router = useRouter();
  const { campanhas, funis, podeEditar, carregando, editar, apagar } = useCampanhasDeDemanda();
  const c = campanhas.find((x) => x.id === id);
  const dias = useDiasDaCampanha(id);
  const [apagando, setApagando] = useState(false);
  // A tabela dos dias é longa: começa fechada para chegar logo no diário de bordo.
  const [diaAberto, setDiaAberto] = useState(false);
  const { produtos } = useCatalogoDeProdutos();
  const { confirmar, dialogo } = useConfirmar();
  const pathname = usePathname();
  const parametros = useSearchParams();
  const aba = abaValida(parametros.get("aba"), c?.channel ?? "trafego_pago", c?.optional_tabs);
  const irParaAba = (nova: AbaDaCampanha) => {
    const p = new URLSearchParams(parametros.toString());
    p.set("aba", nova);
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  };

  if (carregando) return <div className="h-64 animate-pulse rounded-2xl bg-secondary" />;
  if (!c) {
    return (
      <p className="rounded-2xl border border-dashed p-5 text-sm text-muted-foreground">
        {t("Campanha não encontrada.")}{" "}
        <Link className="text-primary underline" href="/app/marketing/geracao-de-demanda">
          {t("Voltar")}
        </Link>
      </p>
    );
  }
  const periodoPadrao = periodoComDados(periodoPadraoDaCampanha(c, hojeIso()), c, dias.dias);
  const grava = (patch: EdicaoDeCampanha) => void editar([c.id], patch);
  const bloqueado = !podeEditar;
  const periodoCompleto = Boolean(c.start_date) && (c.continuous || Boolean(c.end_date));
  const temMeta =
    c.goal_leads !== null ||
    c.goal_cpl !== null ||
    c.goal_sales !== null ||
    c.goal_revenue !== null;
  const liquido = c.budget === null ? null : investimentoLiquido(c.budget, c.tax_pct);

  /** Grava e, no mesmo gesto, recalcula as metas que dependem do que mudou. */
  const gravaComMetas = (patch: EdicaoDeCampanha, mudou: CampoQueMudou) => {
    const m = { ...c, ...patch };
    m.goal_period = periodoDasMetas(m);
    const liq = m.budget === null ? null : investimentoLiquido(m.budget, m.tax_pct);
    const relacionadas = metasRelacionadas(
      {
        goal_leads: m.goal_leads,
        goal_cpl: m.goal_cpl,
        goal_sales: m.goal_sales,
        goal_revenue: m.goal_revenue,
        ticket: m.ticket_cents === null ? null : m.ticket_cents / 100,
        investimento: investimentoBaseDasMetas(liq, m.budget_period, m.goal_period),
      },
      mudou,
    );
    grava({ ...patch, ...relacionadas });
  };

  const idsDosProdutos =
    c.product_ids.length > 0 ? c.product_ids : c.product_id ? [c.product_id] : [];
  const precoDe = (ids: string[]) =>
    ids.reduce((soma, pid) => soma + (produtos.find((p) => p.id === pid)?.valor ?? 0), 0);
  const gravaProdutos = (ids: string[]) => {
    const nomes = ids
      .map((pid) => produtos.find((p) => p.id === pid)?.nome ?? "")
      .filter(Boolean)
      .join(" + ");
    const patch: EdicaoDeCampanha = {
      product_ids: ids,
      product_id: ids[0] ?? null,
      product_name: nomes,
    };
    // O ticket acompanha a soma dos preços enquanto ninguém o mudou à mão.
    const somaAntes = Math.round(precoDe(idsDosProdutos) * 100);
    const somaNova = Math.round(precoDe(ids) * 100);
    if (somaNova > 0 && (c.ticket_cents === null || c.ticket_cents === somaAntes)) {
      gravaComMetas({ ...patch, ticket_cents: somaNova }, "ticket");
    } else {
      grava(patch);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {dialogo}
      <AbasDaCampanha
        canal={c.channel}
        escolhidas={c.optional_tabs}
        aba={aba}
        aoEscolher={irParaAba}
        podeEditar={podeEditar}
        aoAdicionar={(nova) => {
          const atuais = opcionaisDaCampanha(c.channel, c.optional_tabs);
          grava({ optional_tabs: [...atuais, nova] });
          irParaAba(nova);
        }}
        aoRemover={async (velha) => {
          if (
            !(await confirmar(
              t(
                "Tirar esta página da campanha? Os dados ficam guardados e voltam se você adicionar a página de novo.",
              ),
              t("Tirar"),
            ))
          ) {
            return;
          }
          grava({
            optional_tabs: opcionaisDaCampanha(c.channel, c.optional_tabs).filter(
              (x) => x !== velha,
            ),
          });
          if (aba === velha) irParaAba("visao");
        }}
      />

      {aba === "visao" ? (
        <>
          <ResumoDaCampanha
            c={c}
            dias={dias.dias}
            hoje={hojeIso()}
            coorte={dias.coorte}
            podeEditar={podeEditar}
            aoGravarComentarios={(comments) => grava({ comments })}
          />
          <AgendamentosDaCampanha
            campanhaId={c.id}
            podeEditar={podeEditar}
            periodoPadrao={periodoPadrao}
          />
          <OrigemDosLeads campanhaId={c.id} campanha={c} periodoPadrao={periodoPadrao} />
        </>
      ) : null}

      {aba === "dia" ? (
        <>
          <section className="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
            <button
              type="button"
              aria-expanded={diaAberto}
              onClick={() => setDiaAberto((v) => !v)}
              className="flex w-full items-center gap-3 text-left"
            >
              <IconeDoCartao icone={CalendarBlank} tom="blue" className="h-9 w-9" />
              <span className="text-base font-semibold">{t("Dia a dia")}</span>
              {diaAberto ? (
                <CaretDown size={14} weight="bold" aria-hidden />
              ) : (
                <CaretRight size={14} weight="bold" aria-hidden />
              )}
              <span className="ml-auto text-xs text-muted-foreground">
                {diaAberto ? t("Fechar a tabela") : t("Abrir a tabela dos dias")}
              </span>
            </button>
            {diaAberto ? (
              <DiaADiaDaCampanha
                canal={c.channel}
                campanha={c}
                dias={dias.dias}
                funilDefinido={dias.funilDefinido}
                automatico={dias.automatico}
                podeEditar={podeEditar}
              />
            ) : null}
          </section>
          <DiarioDeBordo campanhaId={c.id} podeEditar={podeEditar} />
        </>
      ) : null}

      {aba === "criativos" ? (
        <CriativosDaCampanha
          campanhaId={c.id}
          podeEditar={podeEditar}
          periodoPadrao={periodoPadrao}
        />
      ) : null}

      {aba === "landing" ? (
        <>
          <LandingPagesDaCampanha
            campanhaId={c.id}
            podeEditar={podeEditar}
            periodoPadrao={periodoPadrao}
          />
          <WebhooksDaCampanha
            campanhaId={c.id}
            nomeDaCampanha={c.name}
            podeEditar={podeEditar}
            temFunil={Boolean(c.pipeline_id)}
          />
          <DistribuicaoDeLeads campanhaId={c.id} podeEditar={podeEditar} />
        </>
      ) : null}

      {podeEditar && ehAbaOpcional(aba) ? (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={async () => {
              if (
                !(await confirmar(
                  t(
                    "Tirar esta página da campanha? Os dados ficam guardados e voltam se você adicionar a página de novo.",
                  ),
                  t("Tirar"),
                ))
              ) {
                return;
              }
              grava({
                optional_tabs: opcionaisDaCampanha(c.channel, c.optional_tabs).filter(
                  (x) => x !== aba,
                ),
              });
              irParaAba("visao");
            }}
            className="inline-flex h-9 items-center gap-2 rounded-xl border px-3 text-sm font-medium text-muted-foreground hover:bg-secondary hover:text-error-fg"
          >
            <Trash size={14} aria-hidden />
            {t("Tirar esta página da campanha")}
          </button>
        </div>
      ) : null}

      {aba === "funil" ? (
        <>
          <FunilDeConversao c={c} podeEditar={podeEditar} />
          <EntradaDeLeads
            campanhaId={c.id}
            podeEditar={podeEditar}
            temFunil={Boolean(c.pipeline_id)}
          />
          <DistribuicaoDeLeads campanhaId={c.id} podeEditar={podeEditar} />
        </>
      ) : null}

      {aba === "lista" ? (
        <ListaDeLeadsDaCampanha
          campanhaId={c.id}
          nome={c.name}
          podeEditar={podeEditar}
          temFunil={Boolean(c.pipeline_id)}
        />
      ) : null}
      {aba === "automacoes" ? (
        <AutomacoesDaCampanha campanhaId={c.id} nome={c.name} podeEditar={podeEditar} />
      ) : null}
      {aba === "cadencia" ? <CadenciaDaCampanha campanhaId={c.id} podeEditar={podeEditar} /> : null}
      {aba === "extracao" ? <MotorDaCampanha campanhaId={c.id} /> : null}

      {aba === "abordagem" ? (
        <AbordagensDaCampanha
          campanhaId={c.id}
          podeEditar={podeEditar}
          periodoPadrao={periodoPadrao}
          canal={c.channel}
        />
      ) : null}

      {aba === "cadastro" ? (
        <>
          <section className="grid min-w-0 gap-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex items-start gap-3">
              <IconeDoCartao icone={Megaphone} tom="blue" className="h-12 w-12" />
              <div className="min-w-0 flex-1">
                <p className="mb-1 text-xs font-medium tracking-wider text-text-subtle uppercase">
                  {t("Nome da campanha")}
                </p>
                <TextoGravavel
                  valor={c.name}
                  aoGravar={(name) =>
                    name.trim() && void editar([c.id], { name }).then(() => router.refresh())
                  }
                  desabilitado={bloqueado}
                  rotulo={t("Nome da campanha")}
                  max={160}
                  className="h-11 text-lg font-semibold"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t pt-3">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{t("Status")}</span>
                <SeletorDeOpcao
                  compacto
                  opcoes={STATUS_DA_CAMPANHA.map((x) => ({
                    id: x,
                    rotulo: rotuloDoStatus(t, x),
                    cor: COR_DO_STATUS[x] as CorDaOpcao,
                  }))}
                  valorId={c.status}
                  podeEditar={podeEditar}
                  rotulo={t("Status")}
                  aoEscolher={(id) => grava({ status: id as CampanhaDeDemanda["status"] })}
                >
                  <Etiqueta ponto cor={COR_DO_STATUS[c.status]}>
                    {rotuloDoStatus(t, c.status)}
                  </Etiqueta>
                </SeletorDeOpcao>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">{t("Tipo")}</span>
                <SeletorDeOpcao
                  compacto
                  opcoes={CANAIS_DA_CAMPANHA.map((x) => ({
                    id: x,
                    rotulo: rotuloDoCanal(t, x),
                    cor: COR_DO_CANAL[x] as CorDaOpcao,
                  }))}
                  valorId={c.channel}
                  podeEditar={podeEditar}
                  rotulo={t("Tipo de campanha")}
                  aoEscolher={(id) => grava({ channel: id as CampanhaDeDemanda["channel"] })}
                >
                  <Etiqueta cor={COR_DO_CANAL[c.channel]}>{rotuloDoCanal(t, c.channel)}</Etiqueta>
                </SeletorDeOpcao>
              </div>
            </div>
          </section>

          <ProgressoDoCadastro
            itens={[
              {
                id: "passo-periodo",
                rotulo: t("Período"),
                feito: periodoCompleto,
                importante: true,
              },
              {
                id: "passo-investimento",
                rotulo: t("Investimento"),
                feito: c.budget !== null && c.budget > 0,
                importante: true,
              },
              {
                id: "passo-produtos",
                rotulo: t("Produtos e ticket"),
                feito: idsDosProdutos.length > 0 && c.ticket_cents !== null,
              },
              { id: "passo-metas", rotulo: t("Metas"), feito: temMeta },
              {
                id: "passo-plataforma",
                rotulo: t("Campanhas do Meta e do Google"),
                feito: c.platform_campaigns.length > 0,
              },
              {
                id: "passo-funil",
                rotulo: t("Funil do CRM"),
                feito: Boolean(c.pipeline_id),
                importante: true,
                aoClicar: () => irParaAba("funil"),
              },
            ]}
          />

          <CartaoDePasso
            id="passo-periodo"
            numero={1}
            icone={CalendarBlank}
            tom="violet"
            titulo={t("Período")}
            descricao={t(
              "Quando a campanha começa e termina. É com isso que o pace de gastos e de leads é calculado.",
            )}
            estado={periodoCompleto ? "completo" : "pendente"}
          >
            <div className="grid grid-cols-1 items-end gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
              <Rotulo texto={t("Início")}>
                <SeletorDeData
                  valor={c.start_date ?? ""}
                  rotulo={t("Início")}
                  placeholder={t("Início")}
                  className="h-10 w-full px-3 text-sm"
                  aoMudar={(d) => !bloqueado && grava({ start_date: d || null })}
                />
              </Rotulo>
              <Rotulo texto={t("Fim")}>
                {c.continuous ? (
                  <span className="inline-flex h-10 w-full items-center rounded-xl border border-dashed px-3 text-sm text-muted-foreground">
                    {t("Sem fim (campanha contínua)")}
                  </span>
                ) : (
                  <SeletorDeData
                    valor={c.end_date ?? ""}
                    rotulo={t("Fim")}
                    placeholder={t("Fim")}
                    className="h-10 w-full px-3 text-sm"
                    aoMudar={(d) => !bloqueado && grava({ end_date: d || null })}
                  />
                )}
              </Rotulo>
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm sm:col-span-2 xl:col-span-1">
                <CaixaRedonda
                  disabled={bloqueado}
                  checked={c.continuous}
                  onChange={(e) => grava({ continuous: e.target.checked })}
                />
                {t("Contínua")}
              </label>
            </div>
          </CartaoDePasso>

          <CartaoDePasso
            id="passo-investimento"
            numero={2}
            icone={CurrencyDollar}
            tom="emerald"
            titulo={t("Investimento")}
            descricao={t(
              "Quanto vai ser gasto em anúncios. O imposto entra no cálculo do valor líquido.",
            )}
            estado={c.budget !== null && c.budget > 0 ? "completo" : "pendente"}
          >
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2 lg:gap-6">
              <div className="grid gap-2">
                <Rotulo texto={t("Investimento bruto")}>
                  <NumeroGravavel
                    valor={c.budget}
                    aoGravar={(budget) => gravaComMetas({ budget }, "investimento")}
                    desabilitado={bloqueado}
                    rotulo={t("Investimento bruto")}
                    prefixo="R$"
                    className="h-9"
                  />
                </Rotulo>
                <Rotulo texto={t("Vale por")}>
                  <SelectDoApp
                    className={cn(CAMPO, "h-9")}
                    disabled={bloqueado}
                    value={c.budget_period}
                    onChange={(e) =>
                      gravaComMetas(
                        { budget_period: e.target.value as CampanhaDeDemanda["budget_period"] },
                        "investimento",
                      )
                    }
                  >
                    {PERIODOS_DO_ORCAMENTO.map((p) => (
                      <option key={p} value={p}>
                        {rotuloDoPeriodo(t, p)}
                      </option>
                    ))}
                  </SelectDoApp>
                </Rotulo>
                <Rotulo texto={t("Imposto sobre o investimento (%)")}>
                  <NumeroGravavel
                    valor={c.tax_pct}
                    aoGravar={(n) =>
                      gravaComMetas({ tax_pct: Math.min(100, n ?? 0) }, "investimento")
                    }
                    desabilitado={bloqueado}
                    rotulo={t("Imposto sobre o investimento (%)")}
                    prefixo="%"
                    className="h-9"
                  />
                </Rotulo>
              </div>
              {c.budget !== null && c.budget > 0
                ? (() => {
                    const { dias, baseadoNoMes } = diasParaOrcamento(c);
                    // Só os valores finais interessam: o total da campanha e o gasto por dia.
                    const linhas = equivalenciasDoOrcamento(
                      c.budget,
                      c.budget_period,
                      dias,
                      c.tax_pct,
                    ).filter((l) => l.periodo === "total" || l.periodo === "diario");
                    const rotulos: Record<string, string> = {
                      total: baseadoNoMes ? t("Total do mês") : t("Total da campanha"),
                      diario: t("Por dia"),
                    };
                    return (
                      <div className="grid gap-2">
                        <div className="grid grid-cols-1 gap-1.5">
                          {linhas.map((l) => (
                            <div
                              key={l.periodo}
                              className="rounded-lg border bg-secondary/40 px-3 py-1.5"
                            >
                              <p className="text-xs text-muted-foreground">{rotulos[l.periodo]}</p>
                              <p className="text-base font-semibold tabular-nums">
                                <NumeroQueCabe>{moedaDoNumero(l.bruto)}</NumeroQueCabe>
                              </p>
                              <p className="text-xs text-muted-foreground tabular-nums">
                                <NumeroQueCabe abreviar={false}>
                                  {`${t("líquido")} ${moedaDoNumero(l.liquido)}`}
                                </NumeroQueCabe>
                              </p>
                            </div>
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {baseadoNoMes
                            ? t("Campanha contínua (ou sem datas): o total é o do mês, de 30 dias.")
                            : `${t("Calculado com")} ${dias} ${dias === 1 ? t("dia") : t("dias")} ${t("de campanha")}.`}
                          {c.tax_pct > 0
                            ? ` ${t("Imposto")}: ${String(c.tax_pct).replace(".", ",")}%.`
                            : ""}
                        </p>
                      </div>
                    );
                  })()
                : null}
            </div>
          </CartaoDePasso>

          <CartaoDePasso
            id="passo-produtos"
            numero={3}
            icone={Package}
            tom="amber"
            titulo={t("Produtos e ticket médio")}
            descricao={t(
              "O que a campanha vende e quanto cada lead deve render. Ajuda a calcular as metas.",
            )}
            estado={idsDosProdutos.length > 0 && c.ticket_cents !== null ? "completo" : "opcional"}
          >
            <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_15rem]">
              <Rotulo texto={t("Produtos que a campanha vende")}>
                <div className="grid gap-2">
                  <ul className="flex flex-wrap items-center gap-2">
                    {idsDosProdutos.map((pid) => {
                      const p = produtos.find((x) => x.id === pid);
                      return (
                        <li
                          key={pid}
                          className="inline-flex items-center gap-2 rounded-xl bg-secondary px-3 py-1.5 text-sm"
                        >
                          <span>{p?.nome ?? t("Produto removido")}</span>
                          {p && p.valor > 0 ? (
                            <span className="text-xs text-muted-foreground">
                              {moedaDoNumero(p.valor)}
                            </span>
                          ) : null}
                          {podeEditar ? (
                            <button
                              type="button"
                              aria-label={`${t("Tirar")} ${p?.nome ?? ""}`}
                              onClick={() => gravaProdutos(idsDosProdutos.filter((x) => x !== pid))}
                              className="grid h-5 w-5 place-items-center rounded-md text-muted-foreground hover:bg-card hover:text-error-fg"
                            >
                              <X size={12} weight="bold" aria-hidden />
                            </button>
                          ) : null}
                        </li>
                      );
                    })}
                    {podeEditar ? (
                      <li>
                        <Popover>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              aria-label={t("Adicionar produto")}
                              title={t("Adicionar produto")}
                              className="inline-flex h-8 items-center gap-1 rounded-xl border border-dashed px-2.5 text-sm text-muted-foreground hover:border-primary hover:text-primary"
                            >
                              <Plus size={14} weight="bold" aria-hidden />
                              {idsDosProdutos.length === 0 ? t("Produto") : null}
                            </button>
                          </PopoverTrigger>
                          <PopoverContent
                            align="start"
                            className="max-h-72 w-72 overflow-y-auto p-1.5"
                          >
                            {produtos.filter((p) => !idsDosProdutos.includes(p.id)).length === 0 ? (
                              <p className="px-2 py-1.5 text-sm text-muted-foreground">
                                {t("Nenhum outro produto cadastrado.")}
                              </p>
                            ) : (
                              produtos
                                .filter((p) => !idsDosProdutos.includes(p.id))
                                .map((p) => (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => gravaProdutos([...idsDosProdutos, p.id])}
                                    className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-secondary"
                                  >
                                    <span className="truncate">{p.nome}</span>
                                    {p.valor > 0 ? (
                                      <span className="shrink-0 text-xs text-muted-foreground">
                                        {moedaDoNumero(p.valor)}
                                      </span>
                                    ) : null}
                                  </button>
                                ))
                            )}
                          </PopoverContent>
                        </Popover>
                      </li>
                    ) : null}
                  </ul>
                </div>
              </Rotulo>
              <Rotulo texto={t("Ticket médio esperado por lead")}>
                <NumeroGravavel
                  valor={c.ticket_cents === null ? null : c.ticket_cents / 100}
                  aoGravar={(n) =>
                    gravaComMetas(
                      { ticket_cents: n === null ? null : Math.round(n * 100) },
                      "ticket",
                    )
                  }
                  desabilitado={bloqueado}
                  rotulo={t("Ticket médio esperado por lead")}
                  prefixo="R$"
                />
              </Rotulo>
            </div>
            {idsDosProdutos.length > 1 ? (
              <p className="text-xs text-muted-foreground">
                {t("Soma dos preços de tabela")}: {moedaDoNumero(precoDe(idsDosProdutos))}.{" "}
                {t("O ticket é seu: pode ser menor que a soma (desconto).")}
              </p>
            ) : null}
          </CartaoDePasso>

          <CartaoDePasso
            id="passo-metas"
            numero={4}
            icone={Target}
            tom="rose"
            titulo={t("Metas")}
            descricao={t("Aonde você quer chegar. Mude uma meta e as outras se ajustam sozinhas.")}
            estado={temMeta ? "completo" : "opcional"}
          >
            <p className="text-xs text-muted-foreground">
              {periodoDasMetas(c) === "mensal"
                ? t("As metas renovam todo mês (campanha contínua).")
                : t("As metas valem pela campanha toda (do início ao fim).")}
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <Rotulo texto={t("Meta de leads")}>
                <NumeroGravavel
                  valor={c.goal_leads}
                  inteiro
                  aoGravar={(goal_leads) => gravaComMetas({ goal_leads }, "goal_leads")}
                  desabilitado={bloqueado}
                  rotulo={t("Meta de leads")}
                />
              </Rotulo>
              <Rotulo texto={t("Meta de CPL")}>
                <NumeroGravavel
                  valor={c.goal_cpl}
                  aoGravar={(goal_cpl) => gravaComMetas({ goal_cpl }, "goal_cpl")}
                  desabilitado={bloqueado}
                  rotulo={t("Meta de CPL")}
                  prefixo="R$"
                />
              </Rotulo>
              <Rotulo texto={t("Meta de vendas")}>
                <NumeroGravavel
                  valor={c.goal_sales}
                  inteiro
                  aoGravar={(goal_sales) => gravaComMetas({ goal_sales }, "goal_sales")}
                  desabilitado={bloqueado}
                  rotulo={t("Meta de vendas")}
                />
              </Rotulo>
              <Rotulo texto={t("Meta de faturamento")}>
                <NumeroGravavel
                  valor={c.goal_revenue}
                  aoGravar={(goal_revenue) => gravaComMetas({ goal_revenue }, "goal_revenue")}
                  desabilitado={bloqueado}
                  rotulo={t("Meta de faturamento")}
                  prefixo="R$"
                />
              </Rotulo>
            </div>
            <p className="text-xs text-muted-foreground">
              {t(
                "As metas se calculam sozinhas: vendas × ticket = faturamento (e o inverso); investimento líquido ÷ leads = CPL (e o inverso). Mude uma e a outra acompanha.",
              )}{" "}
              {investimentoBaseDasMetas(liquido, c.budget_period, periodoDasMetas(c)) === null &&
              (c.goal_leads !== null || c.goal_cpl !== null)
                ? t(
                    "Leads e CPL só se calculam entre si quando o investimento e as metas valem pelo mesmo período (os dois pela campanha toda, ou os dois por mês).",
                  )
                : ""}
            </p>
          </CartaoDePasso>

          <CampanhasDaPlataforma c={c} podeEditar={podeEditar} aoGravar={grava} />

          <CartaoDePasso
            id="passo-notas"
            icone={NotePencil}
            tom="slate"
            titulo={t("Notas")}
            descricao={t("Anotações livres da campanha: combinados, aprendizados, links.")}
            estado="opcional"
          >
            <NotasDaCampanha
              valor={c.description}
              podeEditar={podeEditar}
              aoSalvar={(description) => grava({ description })}
            />
          </CartaoDePasso>

          {podeEditar ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setApagando(true)}
                className="inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-sm font-medium text-error-fg hover:bg-error-bg"
              >
                <Trash size={16} aria-hidden />
                {t("Apagar campanha")}
              </button>
            </div>
          ) : null}
          <ApagarCampanhasDialog
            ids={apagando ? [c.id] : []}
            aoFechar={() => setApagando(false)}
            aoConfirmar={async (destino) => {
              if (await apagar([c.id], destino)) {
                if (!pedirFecharJanela()) router.push("/app/marketing/geracao-de-demanda");
              }
            }}
          />
        </>
      ) : null}
    </div>
  );
}

/** O que cada código de falha da sincronização significa para quem opera. */
function textoDaFalhaDeSync(t: (s: string) => string, motivo: string): string {
  switch (motivo) {
    case "sem_campanhas":
      return t("Escolha da lista do Meta ao menos uma campanha para sincronizar.");
    case "sem_conta":
      return t("Escolha a conta de anúncio do Meta.");
    case "sem_conexao":
      return t("O Meta não está conectado. Conecte em Configurações › Meta Ads.");
    case "conta_nao_liberada":
      return t("Esta conta de anúncio não está liberada para a sua empresa. Fale com a agência.");
    case "token_invalido":
      return t("O Meta recusou o token de acesso. Gere um novo em Configurações › Meta Ads.");
    case "permissao_insuficiente":
      return t(
        "O token não tem permissão de leitura de anúncios (ads_read) ou não alcança esta conta.",
      );
    case "app_bloqueado":
      return t(
        "A Meta bloqueou o acesso à API do aplicativo (API access blocked). Resolva a restrição no painel do app no Meta for Developers.",
      );
    case "limite_de_chamadas":
      return t("O Meta limitou as chamadas. Tente de novo em alguns minutos.");
    default:
      return t("Não foi possível sincronizar com o Meta agora.");
  }
}

/** As campanhas da plataforma (Meta, Google…) atreladas a esta ação de vendas. */
function CampanhasDaPlataforma({
  c,
  podeEditar,
  aoGravar,
}: {
  c: CampanhaDeDemanda;
  podeEditar: boolean;
  aoGravar: (p: EdicaoDeCampanha) => void;
}) {
  const t = useT();
  const [nome, setNome] = useState("");
  const [escolhendo, setEscolhendo] = useState(false);
  const [busca, setBusca] = useState("");
  const [soSemAssociacao, setSoSemAssociacao] = useState(true);
  const [sincronizando, setSincronizando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const meta = useOpcoesDoMeta(c.meta_account_id, escolhendo);
  const sincronizar = useSincronizarComMeta(c.id);

  const adicionar = () => {
    const n = nome.trim();
    if (!n || c.platform_campaigns.some((p) => p.name.toLowerCase() === n.toLowerCase())) return;
    aoGravar({ platform_campaigns: [...c.platform_campaigns, { id: null, name: n }] });
    setNome("");
  };
  const atrelar = (id: string, name: string) => {
    if (c.platform_campaigns.some((p) => p.id === id)) return;
    // O nome digitado antes vira a campanha real (com id) em vez de ficar duplicado.
    const resto = c.platform_campaigns.filter(
      (p) => !(p.id === null && p.name.toLowerCase() === name.toLowerCase()),
    );
    aoGravar({ platform_campaigns: [...resto, { id, name }] });
  };
  const atreladas = c.platform_campaigns.filter((p) => p.id).length;
  const visiveis = (meta.opcoes?.campanhas ?? []).filter(
    (m) =>
      !c.platform_campaigns.some((p) => p.id === m.id) &&
      (!soSemAssociacao || m.associada_a === null) &&
      (busca.trim() === "" || m.name.toLowerCase().includes(busca.trim().toLowerCase())),
  );
  const quando = c.meta_synced_at
    ? new Date(c.meta_synced_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })
    : null;

  return (
    <CartaoDePasso
      id="passo-plataforma"
      numero={5}
      icone={Megaphone}
      tom="teal"
      titulo={t("Campanhas do Meta e do Google")}
      descricao={t(
        "Ligue as campanhas dos anúncios a esta campanha para o dia a dia entrar sozinho.",
      )}
      estado={c.platform_campaigns.length > 0 ? "completo" : "opcional"}
    >
      <p className="text-xs text-muted-foreground">
        {t(
          "Uma campanha do Software pode ter várias campanhas do Meta ou do Google atreladas ao mesmo objetivo. Escolha da lista do Meta para o dia a dia entrar sozinho, ou digite o nome.",
        )}
      </p>
      {c.platform_campaigns.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("Nenhuma campanha atrelada ainda.")}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-2">
          {c.platform_campaigns.map((p, i) => (
            <li
              key={`${p.id ?? p.name}-${i}`}
              className="flex items-center justify-between gap-2 rounded-xl bg-secondary/50 px-3 py-2 text-sm"
            >
              <span className="min-w-0 truncate">{p.name}</span>
              <span className="flex shrink-0 items-center gap-2">
                <Etiqueta cor={p.id ? "green" : "gray"}>
                  {p.id ? t("Meta · automático") : t("Só o nome")}
                </Etiqueta>
                {podeEditar ? (
                  <button
                    type="button"
                    aria-label={t("Tirar campanha")}
                    onClick={() =>
                      aoGravar({
                        platform_campaigns: c.platform_campaigns.filter((_, k) => k !== i),
                      })
                    }
                    className="grid h-8 w-8 shrink-0 grid-cols-1 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-error-fg"
                  >
                    <Trash size={14} aria-hidden />
                  </button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      )}

      {podeEditar ? (
        <div className="flex flex-wrap gap-2">
          <input
            value={nome}
            maxLength={200}
            placeholder={t("Nome da campanha no Meta ou no Google")}
            aria-label={t("Nome da campanha da plataforma")}
            onChange={(e) => setNome(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && adicionar()}
            className={cn(CAMPO, "min-w-0 flex-1 basis-64")}
          />
          <button
            type="button"
            disabled={nome.trim() === ""}
            onClick={adicionar}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium whitespace-nowrap hover:bg-secondary disabled:opacity-50"
          >
            <Plus size={14} weight="bold" aria-hidden />
            {t("Atrelar pelo nome")}
          </button>
          <button
            type="button"
            aria-expanded={escolhendo}
            onClick={() => setEscolhendo((v) => !v)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-3 text-sm font-medium whitespace-nowrap text-primary-foreground"
          >
            {escolhendo ? t("Fechar lista do Meta") : t("Escolher do Meta")}
          </button>
        </div>
      ) : null}

      {podeEditar && escolhendo ? (
        <div className="grid grid-cols-1 gap-2 rounded-xl border border-dashed p-3">
          {meta.carregando && !meta.opcoes ? (
            <div className="h-16 animate-pulse rounded-xl bg-secondary" aria-busy="true" />
          ) : meta.erro ? (
            <p role="alert" className="text-sm text-error-fg">
              {meta.erro}
            </p>
          ) : meta.opcoes ? (
            <>
              <Rotulo texto={t("Conta de anúncio")}>
                <SelectDoApp
                  className={CAMPO}
                  value={c.meta_account_id || meta.opcoes.account_id || ""}
                  onChange={(e) => aoGravar({ meta_account_id: e.target.value })}
                >
                  {(meta.opcoes.contas ?? []).map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nome || t("Conta sem nome")}
                      {a.status !== undefined && a.status !== 1 ? ` — ${t("inativa")}` : ""}
                    </option>
                  ))}
                </SelectDoApp>
              </Rotulo>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  value={busca}
                  placeholder={t("Buscar campanha do Meta")}
                  aria-label={t("Buscar campanha do Meta")}
                  onChange={(e) => setBusca(e.target.value)}
                  className={cn(CAMPO, "min-w-0 flex-1 basis-48")}
                />
                <label className="flex items-center gap-2 text-sm whitespace-nowrap">
                  <input
                    type="checkbox"
                    checked={soSemAssociacao}
                    onChange={(e) => setSoSemAssociacao(e.target.checked)}
                  />
                  {t("Só as sem associação")}
                </label>
              </div>
              {visiveis.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("Nenhuma campanha do Meta para mostrar com esse filtro.")}
                </p>
              ) : (
                <ul className="grid max-h-72 grid-cols-1 gap-1.5 overflow-y-auto">
                  {visiveis.map((m) => (
                    <li key={m.id}>
                      <button
                        type="button"
                        onClick={() => atrelar(m.id, m.name)}
                        className="flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm hover:bg-secondary"
                      >
                        <span className="min-w-0 truncate">{m.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {m.associada_a
                            ? `${t("Já está em")} ${m.associada_a.name}`
                            : (m.status ?? "")}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : null}
        </div>
      ) : null}

      {atreladas > 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-secondary/40 px-3 py-2">
          <p className="min-w-0 flex-1 text-sm text-muted-foreground">
            {c.meta_sync_error
              ? textoDaFalhaDeSync(t, c.meta_sync_error)
              : quando
                ? `${t("Dia a dia atualizado do Meta em")} ${quando}. ${t("Atualiza sozinho a cada hora.")}`
                : t("Ainda não sincronizou com o Meta. Atualiza sozinho a cada hora.")}
            {aviso ? ` ${aviso}` : ""}
          </p>
          {podeEditar ? (
            <button
              type="button"
              disabled={sincronizando}
              onClick={async () => {
                setSincronizando(true);
                setAviso(null);
                const r = await sincronizar();
                setSincronizando(false);
                setAviso(
                  r.ok ? `${r.dias} ${t("dias atualizados.")}` : textoDaFalhaDeSync(t, r.motivo),
                );
              }}
              className="inline-flex h-9 items-center rounded-xl border px-3 text-sm font-medium whitespace-nowrap hover:bg-secondary disabled:opacity-50"
            >
              {sincronizando ? t("Sincronizando…") : t("Sincronizar agora")}
            </button>
          ) : null}
        </div>
      ) : null}
    </CartaoDePasso>
  );
}

/** O diário de bordo: análise, feedback do cliente, planejamento e otimização, com data. */
function DiarioDeBordo({ campanhaId, podeEditar }: { campanhaId: string; podeEditar: boolean }) {
  const t = useT();
  const { notas, carregando, adicionar, apagar } = useNotasDaCampanha(campanhaId);
  const [tipo, setTipo] = useState<TipoDeNota>("analise");
  const lugar = useLugarDaCampanha();
  const [documento, setDocumento] = useState<Documento>([]);
  // Trocar a chave remonta o editor vazio depois de registrar.
  const [versao, setVersao] = useState(0);
  const [data, setData] = useState("");
  const [filtro, setFiltro] = useState<TipoDeNota | null>(null);
  const visiveis = filtro === null ? notas : notas.filter((n) => n.kind === filtro);
  const texto = useMemo(() => escreverDescricao(documento), [documento]);
  const grandeDemais = texto !== null && texto.length > LIMITE_DAS_NOTAS_DA_CAMPANHA;

  return (
    <Bloco titulo={t("Diário de bordo")} tom="rose">
      {podeEditar ? (
        <div className="grid grid-cols-1 gap-2 rounded-xl border border-dashed p-3">
          <div className="flex flex-wrap items-center gap-2">
            <SeletorDeOpcao
              compacto
              opcoes={TIPOS_DE_NOTA.map((k) => ({
                id: k,
                rotulo: rotuloDaNota(t, k),
                cor: COR_DA_NOTA[k] as CorDaOpcao,
              }))}
              valorId={tipo}
              podeEditar
              rotulo={t("Tipo da nota")}
              aoEscolher={(id) => setTipo(id as TipoDeNota)}
            >
              <Etiqueta cor={COR_DA_NOTA[tipo]}>{rotuloDaNota(t, tipo)}</Etiqueta>
            </SeletorDeOpcao>
            <SeletorDeData
              valor={data}
              rotulo={t("Data da nota")}
              placeholder={t("Hoje")}
              className="h-9 w-[9.5rem] px-2.5 text-sm"
              aoMudar={setData}
            />
          </div>
          <div
            key={versao}
            className="rounded-xl border bg-card px-2 py-2 focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/20"
          >
            <EditorDeTexto
              inicial={[]}
              editavel
              aoMudar={setDocumento}
              lugar={lugar}
              envioDasImagens={ENVIO_DAS_IMAGENS_DA_PECA}
            />
          </div>
          {grandeDemais ? (
            <p role="alert" className="text-xs text-error-fg">
              {t("A nota ficou grande demais para registrar.")}
            </p>
          ) : null}
          <button
            type="button"
            disabled={texto === null || grandeDemais}
            onClick={async () => {
              if (texto === null) return;
              await adicionar({
                kind: tipo,
                body: texto,
                ...(data ? { note_date: data } : {}),
              });
              setDocumento([]);
              setVersao((v) => v + 1);
              setData("");
            }}
            className="inline-flex h-10 w-fit items-center gap-1.5 rounded-xl bg-primary px-4 text-sm font-medium text-primary-foreground disabled:opacity-50"
          >
            <Plus size={14} weight="bold" aria-hidden />
            {t("Registrar")}
          </button>
          <p className="text-xs text-muted-foreground">
            {t("Depois de registrada, a nota não pode ser alterada (só apagada).")}
          </p>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-pressed={filtro === null}
          onClick={() => setFiltro(null)}
          className={cn(
            "inline-flex h-7 items-center rounded-md border px-2.5 text-xs font-medium whitespace-nowrap",
            filtro === null ? "border-primary bg-primary/10" : "hover:bg-secondary",
          )}
        >
          {t("Todas")}
        </button>
        {TIPOS_DE_NOTA.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={filtro === k}
            onClick={() => setFiltro(filtro === k ? null : k)}
            className={cn(
              "rounded-md transition-opacity",
              filtro !== null && filtro !== k && "opacity-50 hover:opacity-100",
              filtro === k && "ring-2 ring-primary/50",
            )}
          >
            <Etiqueta cor={COR_DA_NOTA[k]}>{rotuloDaNota(t, k)}</Etiqueta>
          </button>
        ))}
      </div>

      {carregando ? (
        <div className="h-16 animate-pulse rounded-xl bg-secondary" aria-busy="true" />
      ) : visiveis.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("Nenhuma nota ainda.")}</p>
      ) : (
        <ul className="grid grid-cols-1 gap-2">
          {visiveis.map((n) => (
            <li key={n.id} className="grid grid-cols-1 gap-1.5 rounded-xl border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <Etiqueta cor={COR_DA_NOTA[n.kind]}>{rotuloDaNota(t, n.kind)}</Etiqueta>
                <span className="text-xs text-muted-foreground">
                  {n.note_date.split("-").reverse().join("/")}
                </span>
                {podeEditar ? (
                  <button
                    type="button"
                    aria-label={t("Apagar nota")}
                    onClick={() => void apagar(n.id)}
                    className="ml-auto grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-error-fg"
                  >
                    <Trash size={14} aria-hidden />
                  </button>
                ) : null}
              </div>
              {/* Publicada, a nota só se lê: o editor abre sem permissão de edição. */}
              <EditorDeTexto
                inicial={lerDescricao(n.body)}
                editavel={false}
                lugar={lugar}
                soTexto
              />
            </li>
          ))}
        </ul>
      )}
    </Bloco>
  );
}
