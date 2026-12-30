"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { SecaoDaFicha } from "@/components/leads/SecaoDaFicha";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CampoDeMoeda } from "@/components/ui/CampoDeMoeda";
import { CLASSE_DO_INPUT, Input } from "@/components/ui/input";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { useTagDeIdioma } from "@/hooks/i18n/useLocaleDeData";
import { useT } from "@/hooks/i18n/useT";
import type { TenantCounts, TenantOrganization } from "@/hooks/useTenantDetail";
import { useUpdateTenant, type EdicaoDaEmpresa } from "@/hooks/useUpdateTenant";
import { EscolhaDoPlano } from "@/components/admin/tenants/EscolhaDoPlano";
import { lerModeloDeCrm } from "@/lib/crm/modelo";
import { TipoDeCrm } from "@/components/admin/tenants/TipoDeCrm";
import { AreasDeTrabalho } from "@/components/admin/tenants/AreasDeTrabalho";
import { INTERFACE_COMPLETA } from "@/lib/navigation/interface";
import { IDIOMAS } from "@/lib/i18n/idiomas";
import { copyToClipboard } from "@/lib/clipboard";
import { Copy } from "@/lib/ui/icons";
import { centavosDaMoeda, textoDaMoeda } from "@/lib/moeda-digitada";
import { simboloDaMoeda } from "@/lib/money";
import { cn } from "@/lib/utils";

const MOEDAS = ["BRL", "USD", "EUR", "MXN", "ARS", "CLP", "COP"];
const PAISES = ["BR", "PT", "US", "MX", "AR", "CL", "CO", "ES"];
const FUSOS_BASE = [
  "America/Sao_Paulo",
  "America/Manaus",
  "America/Fortaleza",
  "America/Mexico_City",
  "America/Argentina/Buenos_Aires",
  "America/Bogota",
  "America/Santiago",
  "Europe/Lisbon",
  "Europe/Madrid",
  "America/New_York",
  "UTC",
];

export type ParteDaFicha =
  "identificacao" | "volumes" | "regiao" | "lgpd" | "ia" | "marca" | "areas" | "plano" | "crm";
export const PARTES_DA_FICHA: readonly ParteDaFicha[] = [
  "identificacao",
  "volumes",
  "regiao",
  "lgpd",
  "ia",
  "marca",
  "areas",
  "plano",
];

type Salvar = (patch: EdicaoDaEmpresa, anterior: EdicaoDaEmpresa, rotulo: string) => void;

export function Linha({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-center gap-1 py-1.5 sm:grid-cols-[180px_1fr] sm:gap-4">
      <span className="text-xs text-text-muted">{rotulo}</span>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Texto salvo ao sair do campo (ou Enter), só se mudou. `key` reinicia com o valor do servidor. */
export function CampoDeTexto({
  rotulo,
  valor,
  obrigatorio,
  mono,
  placeholder,
  onSalvar,
}: {
  rotulo: string;
  valor: string | null;
  obrigatorio?: boolean;
  mono?: boolean;
  placeholder?: string;
  onSalvar: (novo: string | null, anterior: string | null) => void;
}) {
  const [texto, setTexto] = useState(valor ?? "");
  function confirmar() {
    const limpo = texto.trim();
    if (limpo === (valor ?? "")) return;
    if (obrigatorio && limpo === "") {
      setTexto(valor ?? "");
      return;
    }
    onSalvar(limpo === "" ? null : limpo, valor);
  }
  return (
    <Linha rotulo={rotulo}>
      <Input
        value={texto}
        placeholder={placeholder}
        onChange={(e) => setTexto(e.target.value)}
        onBlur={confirmar}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setTexto(valor ?? "");
        }}
        className={mono ? "font-mono" : undefined}
        aria-label={rotulo}
      />
    </Linha>
  );
}

function CampoDeSelecao({
  rotulo,
  valor,
  opcoes,
  onSalvar,
}: {
  rotulo: string;
  valor: string;
  opcoes: Array<{ id: string; nome: string }>;
  onSalvar: (novo: string, anterior: string) => void;
}) {
  const lista = opcoes.some((o) => o.id === valor)
    ? opcoes
    : [{ id: valor, nome: valor }, ...opcoes];
  return (
    <Linha rotulo={rotulo}>
      <SelectDoApp
        value={valor}
        aria-label={rotulo}
        onChange={(e) => e.target.value !== valor && onSalvar(e.target.value, valor)}
      >
        {lista.map((o) => (
          <option key={o.id} value={o.id}>
            {o.nome}
          </option>
        ))}
      </SelectDoApp>
    </Linha>
  );
}

function CampoDeNumero({
  rotulo,
  valor,
  sufixo,
  moeda,
  vazioSignifica,
  onSalvar,
}: {
  rotulo: string;
  valor: number | null;
  sufixo?: string;
  /** Dinheiro: o código da moeda; formata enquanto se digita. */
  moeda?: string;
  vazioSignifica?: string;
  onSalvar: (novo: number | null, anterior: number | null) => void;
}) {
  const simbolo = moeda ? simboloDaMoeda(moeda) : undefined;
  const inicial =
    valor === null ? "" : moeda ? textoDaMoeda(Math.round(valor * 100), simbolo) : String(valor);
  const [texto, setTexto] = useState(inicial);
  function confirmar() {
    const limpo = texto.trim().replace(",", ".");
    const cents = moeda ? centavosDaMoeda(texto) : null;
    const novo = moeda
      ? cents === null
        ? null
        : cents / 100
      : limpo === ""
        ? null
        : Number(limpo);
    if (novo !== null && (!Number.isFinite(novo) || novo < 0)) {
      setTexto(inicial);
      return;
    }
    if (novo !== valor) onSalvar(novo, valor);
  }
  const comum = {
    placeholder: vazioSignifica,
    onBlur: confirmar,
    onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) =>
      e.key === "Enter" && e.currentTarget.blur(),
    "aria-label": rotulo,
  };
  return (
    <Linha rotulo={rotulo}>
      <div className="flex items-center gap-2">
        {moeda ? (
          <CampoDeMoeda
            {...comum}
            simbolo={simbolo}
            valor={texto}
            aoMudar={setTexto}
            className={cn(CLASSE_DO_INPUT, "max-w-40")}
          />
        ) : (
          <Input
            {...comum}
            inputMode="decimal"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            className="max-w-40"
          />
        )}
        {sufixo ? <span className="text-xs text-text-muted">{sufixo}</span> : null}
      </div>
    </Linha>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: number }) {
  const tag = useTagDeIdioma();
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2">
      <div className="text-lg font-semibold tabular-nums">{valor.toLocaleString(tag)}</div>
      <div className="text-xs text-text-muted">{rotulo}</div>
    </div>
  );
}

export function FichaDaEmpresa({
  organization: org,
  counts,
  agenciaLead = null,
  partes = PARTES_DA_FICHA,
}: {
  organization: TenantOrganization;
  counts: TenantCounts;
  agenciaLead?: { id: string; title: string } | null;
  /** Quais tópicos desenhar: a ficha é repartida entre a Visão Geral e as Configurações. */
  partes?: readonly ParteDaFicha[];
}) {
  const t = useT();
  const tag = useTagDeIdioma();
  const { mutate } = useUpdateTenant(org.id);

  const salvar: Salvar = (patch, anterior, rotulo) =>
    mutate({ patch, anterior, rotulo }, { onError: (err) => showApiError(err) });

  const data = (iso: string | null) =>
    iso ? new Date(iso).toLocaleString(tag, { dateStyle: "short", timeStyle: "short" }) : "—";

  const fusos = (() => {
    try {
      const todos = (
        Intl as unknown as { supportedValuesOf?: (k: string) => string[] }
      ).supportedValuesOf?.("timeZone");
      return todos && todos.length > 0 ? todos : FUSOS_BASE;
    } catch {
      return FUSOS_BASE;
    }
  })();

  const marca = ((org.settings as { branding?: { app_name?: string; accent_hex?: string } } | null)
    ?.branding ?? {}) as { app_name?: string; accent_hex?: string };

  const crmModelo = lerModeloDeCrm(org.settings);
  const orcamentoReais = org.ai_budget_cents === null ? null : org.ai_budget_cents / 100;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      {partes.includes("identificacao") ? (
        <SecaoDaFicha id="empresa-identificacao" titulo={t("Identificação")}>
          <Linha rotulo={t("Identificador (slug)")}>
            <div className="flex items-center gap-2">
              <code className="rounded-md bg-secondary px-2 py-1 font-mono text-xs">
                {org.slug}
              </code>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={t("Copiar")}
                onClick={async () =>
                  (await copyToClipboard(org.slug)) ? toast.success(t("Copiado")) : undefined
                }
              >
                <Copy size={14} aria-hidden />
              </Button>
              <span className="text-xs text-text-muted">
                {t("Não pode ser trocado depois de criado")}
              </span>
            </div>
          </Linha>
          <CampoDeTexto
            key={`dn-${org.display_name}`}
            rotulo={t("Nome")}
            valor={org.display_name}
            obrigatorio
            onSalvar={(novo, ant) =>
              salvar({ display_name: novo ?? "" }, { display_name: ant ?? "" }, t("Nome"))
            }
          />
          <CampoDeTexto
            key={`ln-${org.legal_name}`}
            rotulo={t("Razão social")}
            valor={org.legal_name}
            obrigatorio
            onSalvar={(novo, ant) =>
              salvar({ legal_name: novo ?? "" }, { legal_name: ant ?? "" }, t("Razão social"))
            }
          />
          <CampoDeTexto
            key={`cnpj-${org.cnpj}`}
            rotulo="CNPJ"
            valor={org.cnpj}
            mono
            onSalvar={(novo, ant) => salvar({ cnpj: novo }, { cnpj: ant }, "CNPJ")}
          />
          <Linha rotulo={t("Lead no CRM da agência")}>
            {agenciaLead ? (
              <div className="flex items-center gap-2">
                <span className="truncate text-sm font-medium">{agenciaLead.title}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    salvar(
                      { agencia_lead_id: null },
                      { agencia_lead_id: agenciaLead.id },
                      t("Lead no CRM da agência"),
                    )
                  }
                >
                  {t("Desvincular")}
                </Button>
              </div>
            ) : (
              <span className="text-xs text-text-muted">
                {t("Sem lead ligado. A entrada e a mensalidade saem do lead da agência.")}
              </span>
            )}
          </Linha>
          <Linha rotulo={t("Situação")}>
            <Badge variant={org.status === "active" ? "success" : "warning"}>
              {org.status === "active"
                ? t("Ativo")
                : org.status === "suspended"
                  ? t("Suspenso")
                  : t("Redigido")}
            </Badge>
            {org.suspended_reason ? (
              <span className="ml-2 text-xs text-text-muted">{org.suspended_reason}</span>
            ) : null}
          </Linha>
        </SecaoDaFicha>
      ) : null}

      {partes.includes("plano") ? (
        <SecaoDaFicha id="empresa-plano" titulo={t("Plano")}>
          <EscolhaDoPlano
            plano={org.plano ?? null}
            onSalvar={(novo, anterior) => salvar({ plano: novo }, { plano: anterior }, t("Plano"))}
          />
        </SecaoDaFicha>
      ) : null}

      {partes.includes("regiao") ? (
        <SecaoDaFicha id="empresa-regiao" titulo={t("Região e idioma")}>
          <CampoDeSelecao
            rotulo={t("Fuso horário")}
            valor={org.timezone}
            opcoes={fusos.map((f) => ({ id: f, nome: f }))}
            onSalvar={(novo, ant) =>
              salvar({ timezone: novo }, { timezone: ant }, t("Fuso horário"))
            }
          />
          <CampoDeSelecao
            rotulo={t("Idioma")}
            valor={org.locale}
            opcoes={IDIOMAS.map((i) => ({ id: i, nome: i }))}
            onSalvar={(novo, ant) => salvar({ locale: novo }, { locale: ant }, t("Idioma"))}
          />
          <CampoDeSelecao
            rotulo={t("Moeda")}
            valor={org.currency}
            opcoes={MOEDAS.map((m) => ({ id: m, nome: m }))}
            onSalvar={(novo, ant) => salvar({ currency: novo }, { currency: ant }, t("Moeda"))}
          />
          <CampoDeSelecao
            rotulo={t("País")}
            valor={org.country ?? "BR"}
            opcoes={PAISES.map((p) => ({ id: p, nome: p }))}
            onSalvar={(novo, ant) => salvar({ country: novo }, { country: ant }, t("País"))}
          />
        </SecaoDaFicha>
      ) : null}

      {partes.includes("lgpd") ? (
        <SecaoDaFicha id="empresa-lgpd" titulo={t("Privacidade (LGPD)")}>
          <CampoDeTexto
            key={`dpo-${org.dpo_email}`}
            rotulo={t("E-mail do encarregado (DPO)")}
            valor={org.dpo_email}
            onSalvar={(novo, ant) =>
              salvar({ dpo_email: novo }, { dpo_email: ant }, t("E-mail do encarregado (DPO)"))
            }
          />
          <CampoDeTexto
            key={`pp-${org.privacy_policy_url}`}
            rotulo={t("Política de privacidade (link)")}
            valor={org.privacy_policy_url}
            placeholder="https://"
            onSalvar={(novo, ant) =>
              salvar(
                { privacy_policy_url: novo },
                { privacy_policy_url: ant },
                t("Política de privacidade (link)"),
              )
            }
          />
          <CampoDeNumero
            key={`ret-${org.media_retention_days}`}
            rotulo={t("Guardar mídias por")}
            valor={org.media_retention_days}
            sufixo={t("dias")}
            onSalvar={(novo, ant) =>
              novo !== null && novo >= 1
                ? salvar(
                    { media_retention_days: Math.round(novo) },
                    { media_retention_days: ant ?? 365 },
                    t("Guardar mídias por"),
                  )
                : undefined
            }
          />
        </SecaoDaFicha>
      ) : null}

      {partes.includes("ia") ? (
        <SecaoDaFicha id="empresa-ia" titulo={t("Limite de IA")}>
          <CampoDeNumero
            key={`ia-${org.ai_budget_cents}`}
            rotulo={t("Orçamento mensal de IA")}
            valor={orcamentoReais}
            moeda={org.currency}
            vazioSignifica={t("Sem limite")}
            onSalvar={(novo, ant) =>
              salvar(
                { ai_budget_cents: novo === null ? null : Math.round(novo * 100) },
                { ai_budget_cents: ant === null ? null : Math.round(ant * 100) },
                t("Orçamento mensal de IA"),
              )
            }
          />
        </SecaoDaFicha>
      ) : null}

      {partes.includes("marca") ? (
        <SecaoDaFicha id="empresa-marca" titulo={t("Marca")}>
          <CampoDeTexto
            key={`mn-${marca.app_name ?? ""}`}
            rotulo={t("Nome na marca")}
            valor={marca.app_name ?? null}
            placeholder={t("Igual ao da instalação")}
            onSalvar={(novo, ant) =>
              salvar(
                { marca: { app_name: novo, accent_hex: marca.accent_hex ?? null } },
                { marca: { app_name: ant, accent_hex: marca.accent_hex ?? null } },
                t("Nome na marca"),
              )
            }
          />
          <CampoDeTexto
            key={`mc-${marca.accent_hex ?? ""}`}
            rotulo={t("Cor principal")}
            valor={marca.accent_hex ?? null}
            mono
            placeholder="#366D6F"
            onSalvar={(novo, ant) =>
              salvar(
                { marca: { app_name: marca.app_name ?? null, accent_hex: novo } },
                { marca: { app_name: marca.app_name ?? null, accent_hex: ant } },
                t("Cor principal"),
              )
            }
          />
        </SecaoDaFicha>
      ) : null}

      {partes.includes("crm") ? (
        <SecaoDaFicha id="empresa-crm" titulo="Tipo de CRM">
          {org.plano === "essencial" ? (
            <p className="rounded-xl bg-secondary/60 p-3 text-sm">
              No plano Essencial o CRM é sempre o simples, com a tabela de clientes e as vendas. A
              escolha de tipo abaixo só vale se a empresa voltar ao Completo.
            </p>
          ) : null}
          <TipoDeCrm
            key={JSON.stringify(crmModelo)}
            valor={crmModelo}
            onSalvar={(novo, anterior) =>
              salvar({ crm_modelo: novo }, { crm_modelo: anterior }, "Tipo de CRM")
            }
          />
        </SecaoDaFicha>
      ) : null}

      {partes.includes("areas") ? (
        <SecaoDaFicha id="empresa-interface" titulo={t("Áreas de trabalho")}>
          <AreasDeTrabalho
            key={JSON.stringify(org.interface_settings)}
            valor={org.interface_settings ?? INTERFACE_COMPLETA}
            onSalvar={(novo, anterior) =>
              salvar(
                { interface_settings: novo },
                { interface_settings: anterior },
                t("Áreas de trabalho"),
              )
            }
          />
        </SecaoDaFicha>
      ) : null}

      {partes.includes("volumes") ? (
        <SecaoDaFicha id="empresa-volumes" titulo={t("Volumes e datas")}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            <Numero rotulo={t("Usuários")} valor={counts.user_count} />
            <Numero rotulo={t("Conversas")} valor={counts.conversations_count} />
            <Numero rotulo={t("Mensagens")} valor={counts.messages_count} />
            <Numero rotulo={t("Leads")} valor={counts.leads_count} />
            <Numero rotulo={t("Vendas pagas")} valor={counts.vendas_pagas} />
          </div>
          <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 border-t pt-3 text-xs sm:grid-cols-2">
            <div>
              <dt className="text-text-muted">{t("Criada em")}</dt>
              <dd className="font-medium">{data(org.created_at)}</dd>
            </div>
            <div>
              <dt className="text-text-muted">{t("Onboarding concluído")}</dt>
              <dd className="font-medium">{data(org.onboarded_at)}</dd>
            </div>
            {org.suspended_at ? (
              <div>
                <dt className="text-text-muted">{t("Suspensa em")}</dt>
                <dd className="font-medium">{data(org.suspended_at)}</dd>
              </div>
            ) : null}
          </dl>
        </SecaoDaFicha>
      ) : null}
    </div>
  );
}
