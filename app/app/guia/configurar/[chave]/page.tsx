import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { TenantForm } from "@/app/app/settings/tenant/_form";
import { FormularioDaMarcaDaOrganizacao } from "@/app/app/settings/marca/_form";
import { AttendantsClient } from "@/app/app/team/_components/AttendantsClient";
import { TeamInvitesClient } from "@/app/app/team/_components/TeamInvitesClient";
import { TeamMembersClient } from "@/app/app/team/_components/TeamMembersClient";
import { ConteudoDaConfiguracaoDaAgenda } from "@/app/app/settings/tenant/agenda/_conteudo";
import { TemplatesClient } from "@/app/app/templates/_components/TemplatesClient";
import { ConexoesShell } from "@/components/connections/ConexoesShell";
import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import {
  canalGraphParceiroLigado,
  GRAPH_PARTNER_LABEL,
} from "@/lib/channels/graph-parceiro/credentials";
import { lerEstadoDaConexao } from "@/lib/conversoes/estado-da-conexao";
import { lerEtapasAbertas } from "@/lib/conversoes/etapas-abertas";
import { listarRegrasMeta } from "@/lib/conversoes/regras-meta";
import { identidadeDaMeta } from "@/lib/plataformas-de-anuncio/meta/identidade";
import { existeConexaoDeLeitura } from "@/lib/plataformas-de-anuncio/credenciais-de-leitura";
import { createAdminClient } from "@/lib/supabase/admin";
import { marcaDaInstalacao } from "@/lib/branding/instalacao";
import { marcaDaOrganizacaoDeSettings } from "@/lib/branding/organizacao";
import { requireAuth, resolveActiveOrg } from "@/lib/auth/server";
import { ROLE_RANK } from "@/lib/auth/types";
import { env } from "@/lib/env";
import { configuracaoPorChave } from "@/lib/guia/configurar";
import { normalizarIdioma } from "@/lib/i18n/idiomas";
import { moedaServidaOu } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";
import { fusoUtilizavel } from "@/lib/tempo/fusos";
import { Gear } from "@/lib/ui/icons";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Configurar no Guia" };

interface LinhaDaEmpresa {
  display_name: string;
  legal_name: string;
  cnpj: string | null;
  country: string | null;
  timezone: string;
  locale: string;
  currency: string;
  media_retention_days: number;
  media_retention_enforced: boolean;
  dpo_email: string | null;
  privacy_policy_url: string | null;
  settings: unknown;
}

/**
 * CONFIGURAR DENTRO DO GUIA: abre o formulário OFICIAL da tela do app (o mesmo componente e a mesma
 * gravação), com a capa do Guia e o "Voltar ao Guia". Preencher aqui é preencher na tela oficial.
 * Só gerente ou acima (como o Guia); o que a tela oficial limita a administrador continua assim.
 */
export default async function ConfigurarNoGuiaPage({
  params,
}: {
  params: Promise<{ chave: string }>;
}) {
  const { chave } = await params;
  const config = configuracaoPorChave(chave);
  if (!config) notFound();

  const user = await requireAuth();
  const org = await resolveActiveOrg(user);
  if (!org) redirect("/app");
  const plataforma = user.is_platform_admin && !user.support;
  if (!plataforma && ROLE_RANK[org.role] < ROLE_RANK.manager) redirect("/app");
  const ehAdmin = plataforma || ROLE_RANK[org.role] >= ROLE_RANK.admin;
  const ehGerente = true;

  let conteudo: React.ReactNode = null;

  if (config.exigeAdmin && !ehAdmin) {
    conteudo = (
      <p className="rounded-2xl border bg-card p-4 text-base">
        Só administradores mexem em {config.titulo.toLowerCase()}. Peça a um administrador da
        empresa, ou abra pela tela oficial: {config.oficial}.
      </p>
    );
  } else if (config.chave === "empresa" || config.chave === "marca") {
    const supabase = await createClient();
    const { data } = await supabase
      .from("organizations")
      .select(
        "display_name, legal_name, cnpj, country, timezone, locale, currency, media_retention_days, media_retention_enforced, dpo_email, privacy_policy_url, settings",
      )
      .eq("id", org.orgId)
      .maybeSingle();
    const row = (data ?? null) as LinhaDaEmpresa | null;
    if (!row) {
      conteudo = (
        <p className="rounded-2xl border bg-card p-4 text-base">
          Não foi possível ler os dados da empresa.
        </p>
      );
    } else if (config.chave === "empresa") {
      conteudo = (
        <TenantForm
          initial={{
            display_name: row.display_name,
            legal_name: row.legal_name,
            cnpj: row.cnpj,
            country: row.country ?? "BR",
            timezone: row.timezone,
            locale: normalizarIdioma(row.locale),
            currency: moedaServidaOu(row.currency),
            media_retention_days: row.media_retention_days,
            media_retention_enforced: row.media_retention_enforced,
            dpo_email: row.dpo_email,
            privacy_policy_url: row.privacy_policy_url,
          }}
        />
      );
    } else {
      const gravada = marcaDaOrganizacaoDeSettings(row.settings ?? null);
      const linha = await marcaDaInstalacao();
      conteudo = (
        <FormularioDaMarcaDaOrganizacao
          gravada={{
            app_name: gravada?.app_name ?? null,
            accent_hex: gravada?.accent_hex ?? null,
            logo_path: gravada?.logo_path ?? null,
          }}
          instalacao={{
            app_name: linha?.app_name ?? null,
            logo_url: linha?.logo_url ?? null,
            logo_path: linha?.logo_path ?? null,
            accent_hex: linha?.accent_hex ?? null,
          }}
          ambiente={{
            APP_NAME: env.APP_NAME,
            APP_LOGO_URL: env.APP_LOGO_URL,
            APP_ACCENT_HEX: env.APP_ACCENT_HEX,
          }}
        />
      );
    }
  } else if (config.chave === "agenda") {
    conteudo = (
      <div className="flex flex-col gap-4">
        <ConteudoDaConfiguracaoDaAgenda user={user} activeOrg={org} />
        <a
          href="/app/agenda"
          className="inline-flex min-h-11 w-fit items-center rounded-xl border bg-card px-4 py-2 text-base font-medium"
        >
          Conectar o Google Agenda (na tela da Agenda)
        </a>
      </div>
    );
  } else if (config.chave === "conexoes") {
    const wahaKey = process.env.WAHA_API_KEY;
    const wahaConfigured = Boolean(
      process.env.WAHA_API_BASE_URL && wahaKey && wahaKey !== "dev_plaintext_change_me",
    );
    const admin = createAdminClient();
    const metaAds = await existeConexaoDeLeitura(admin, org.orgId, "meta_ads");
    const [estadoCapi, etapasCapi, regrasCapi, organizacao] = await Promise.all([
      lerEstadoDaConexao(admin, org.orgId),
      lerEtapasAbertas(admin, org.orgId).catch(() => null),
      listarRegrasMeta(admin, org.orgId).catch(() => null),
      admin.from("organizations").select("settings").eq("id", org.orgId).maybeSingle(),
    ]);
    const identidade = identidadeDaMeta(
      (organizacao.data as { settings?: unknown } | null)?.settings,
    );
    conteudo = (
      <ConexoesShell
        wahaConfigured={wahaConfigured}
        metaAds={{ conectada: metaAds.conectada, contaPadrao: metaAds.contaPadrao }}
        capi={{
          estado: estadoCapi,
          etapas: etapasCapi,
          regras: regrasCapi,
          pageId: identidade.pageId,
          whatsappBusinessAccountId: identidade.whatsappBusinessAccountId,
        }}
        idioma={user.idioma}
        graphParceiro={canalGraphParceiroLigado() ? { label: GRAPH_PARTNER_LABEL } : null}
      />
    );
  } else if (config.chave === "equipe") {
    conteudo = (
      <div className="flex flex-col gap-8">
        <TeamMembersClient currentUserId={user.id} canManage={ehAdmin} />
        {ehGerente ? <TeamInvitesClient canManage={ehAdmin} /> : null}
      </div>
    );
  } else if (config.chave === "horarios") {
    conteudo = (
      <AttendantsClient canManage={ehGerente} organizationTimezone={fusoUtilizavel(org.timezone)} />
    );
  } else {
    conteudo = <TemplatesClient canShare={ehGerente} currentUserId={user.id} />;
  }

  return (
    <PaginaDeMarketing
      tom="blue"
      icone={<Gear weight="duotone" aria-hidden />}
      superior="Configurar no Guia"
      titulo={config.titulo}
      descricao={config.descricao}
      voltar={{ href: "/app/guia?aba=guia", rotulo: "Voltar ao Guia" }}
    >
      {conteudo}
      <p className="rounded-2xl border bg-card p-4 text-base text-muted-foreground sm:text-sm">
        Esta é a tela oficial do app ({config.oficial}), aberta aqui dentro do Guia. O que você
        salva vale nas duas.
      </p>
    </PaginaDeMarketing>
  );
}
