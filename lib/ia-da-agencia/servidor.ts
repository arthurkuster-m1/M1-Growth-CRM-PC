/**
 * IA DA AGÊNCIA — leituras e gravações das chaves (servidor, service role). Só chamado por rotas e
 * páginas de platform admin. A chave é cifrada (AES-GCM) e NUNCA volta: a leitura devolve só os
 * últimos 4 dígitos. Quem decifra para usar é o trabalho de IA (`chaveDoCliente`), no servidor.
 */
import { decryptKey, byteaToBuffer, bufToBytea, encryptKey } from "@/lib/crypto/aes_gcm";
import { validateProviderKey } from "@/lib/ai/provider-validators";
import { lerTodas } from "@/lib/financas/servidor";
import { createAdminClient } from "@/lib/supabase/admin";

import { inicioDoMes } from "./uso";
import type { ChaveDaAgencia, ClienteComChave, ProvedorDaAgencia } from "./tipos";

type Admin = ReturnType<typeof createAdminClient>;

const COLUNAS =
  "id, provider, label, api_key_last4, is_active, validated_at, teto_mensal_cents, modelo, created_at";

interface LinhaDaChave {
  id: string;
  provider: ProvedorDaAgencia;
  label: string;
  api_key_last4: string;
  is_active: boolean;
  validated_at: string | null;
  teto_mensal_cents: number | null;
  modelo: string | null;
  created_at: string;
}

export async function listarChaves(admin: Admin = createAdminClient()): Promise<ChaveDaAgencia[]> {
  const [chaves, vinculos] = await Promise.all([
    admin.from("plataforma_ia_chaves").select(COLUNAS).order("created_at"),
    admin.from("plataforma_ia_chaves_clientes").select("chave_id"),
  ]);
  if (chaves.error) throw new Error(chaves.error.message);
  const contagem = new Map<string, number>();
  for (const v of (vinculos.data ?? []) as { chave_id: string }[]) {
    contagem.set(v.chave_id, (contagem.get(v.chave_id) ?? 0) + 1);
  }
  return ((chaves.data ?? []) as LinhaDaChave[]).map((c) => ({
    id: c.id,
    provider: c.provider,
    label: c.label,
    ultimos4: c.api_key_last4,
    ativa: c.is_active,
    validadaEm: c.validated_at,
    tetoMensalCents: c.teto_mensal_cents,
    modelo: c.modelo,
    criadaEm: c.created_at,
    clientes: contagem.get(c.id) ?? 0,
  }));
}

/** Todas as empresas-cliente com a chave que cada uma usa (ou nulo). */
export async function listarClientes(
  admin: Admin = createAdminClient(),
): Promise<ClienteComChave[]> {
  const [orgs, vinculos, uso] = await Promise.all([
    admin.from("organizations").select("id, display_name").order("display_name"),
    admin.from("plataforma_ia_chaves_clientes").select("organization_id, chave_id"),
    lerTodas<{ organization_id: string; custo_cents: number | string }>((de, ate) =>
      admin
        .from("guia_estudos_ia_uso")
        .select("organization_id, custo_cents")
        .gte("created_at", inicioDoMes())
        .order("id")
        .range(de, ate),
    ),
  ]);
  const gasto = new Map<string, number>();
  for (const u of uso.data) {
    gasto.set(u.organization_id, (gasto.get(u.organization_id) ?? 0) + Number(u.custo_cents));
  }
  if (orgs.error) throw new Error(orgs.error.message);
  const mapa = new Map(
    ((vinculos.data ?? []) as { organization_id: string; chave_id: string }[]).map((v) => [
      v.organization_id,
      v.chave_id,
    ]),
  );
  return ((orgs.data ?? []) as { id: string; display_name: string }[]).map((o) => ({
    organizationId: o.id,
    nome: o.display_name,
    chaveId: mapa.get(o.id) ?? null,
    custoMesCents: gasto.get(o.id) ?? 0,
  }));
}

export type ResultadoDeCriar =
  | { ok: true; id: string }
  | {
      ok: false;
      motivo: "chave_recusada" | "nome_em_uso" | "cifragem" | "banco";
      detalhe?: string;
    };

/** Valida a chave junto ao provedor, cifra e grava. A chave em texto some daqui. */
export async function criarChave(
  pedido: {
    provider: ProvedorDaAgencia;
    label: string;
    apiKey: string;
    tetoMensalCents?: number | null;
    modelo?: string | null;
    userId: string;
  },
  admin: Admin = createAdminClient(),
): Promise<ResultadoDeCriar> {
  const prova = await validateProviderKey(pedido.provider, pedido.apiKey);
  if (!prova.ok) return { ok: false, motivo: "chave_recusada", detalhe: prova.error };
  let cifrada: ReturnType<typeof encryptKey>;
  try {
    cifrada = encryptKey(pedido.apiKey);
  } catch {
    return { ok: false, motivo: "cifragem" };
  }
  const { data, error } = await admin
    .from("plataforma_ia_chaves")
    .insert({
      provider: pedido.provider,
      label: pedido.label,
      api_key_encrypted: bufToBytea(cifrada.ciphertext),
      api_key_iv: bufToBytea(cifrada.iv),
      api_key_tag: bufToBytea(cifrada.tag),
      api_key_last4: cifrada.last4,
      validated_at: new Date().toISOString(),
      teto_mensal_cents: pedido.tetoMensalCents ?? null,
      modelo: pedido.modelo ?? null,
      created_by: pedido.userId,
    })
    .select("id")
    .single();
  if (error || !data) {
    if (error?.code === "23505") return { ok: false, motivo: "nome_em_uso" };
    return { ok: false, motivo: "banco", detalhe: error?.message };
  }
  return { ok: true, id: (data as { id: string }).id };
}

/**
 * A chave de TEXTO que o cliente usa, para o trabalho de IA — só no servidor. Nulo quando o cliente
 * não tem chave, ou a chave está desligada: IA da agência nunca roda "por engano" sem chave ativa.
 */
export async function chaveDoCliente(
  organizationId: string,
  admin: Admin = createAdminClient(),
): Promise<{
  chaveId: string;
  provider: ProvedorDaAgencia;
  apiKey: string;
  modelo: string | null;
} | null> {
  const { data: v } = await admin
    .from("plataforma_ia_chaves_clientes")
    .select("chave_id")
    .eq("organization_id", organizationId)
    .maybeSingle();
  const chaveId = (v as { chave_id: string } | null)?.chave_id;
  if (!chaveId) return null;
  const { data: c } = await admin
    .from("plataforma_ia_chaves")
    .select("id, provider, api_key_encrypted, api_key_iv, api_key_tag, is_active, modelo")
    .eq("id", chaveId)
    .maybeSingle();
  const l = c as {
    id: string;
    provider: ProvedorDaAgencia;
    api_key_encrypted: unknown;
    api_key_iv: unknown;
    api_key_tag: unknown;
    is_active: boolean;
    modelo: string | null;
  } | null;
  if (!l || !l.is_active) return null;
  const apiKey = decryptKey({
    ciphertext: byteaToBuffer(l.api_key_encrypted),
    iv: byteaToBuffer(l.api_key_iv),
    tag: byteaToBuffer(l.api_key_tag),
  });
  return { chaveId: l.id, provider: l.provider, apiKey, modelo: l.modelo };
}
