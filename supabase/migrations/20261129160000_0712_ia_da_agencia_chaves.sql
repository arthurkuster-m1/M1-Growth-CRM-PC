-- manifest: **IA da agência (0712).** `plataforma_ia_chaves` (as chaves de IA da agência, cifradas AES-GCM como as credenciais por empresa: provedor, nome, últimos 4 dígitos, ativa ou não e teto mensal) e `plataforma_ia_chaves_clientes` (qual chave cada empresa-cliente usa para os trabalhos de IA da agência: uma por cliente). Só o super-admin da plataforma lê ou grava; a chave nunca sai do servidor. RLS fechada para empresas. Sem função nova, sem trigger.

-- 0712 — IA DA AGÊNCIA: CHAVES E ATRIBUIÇÃO POR CLIENTE (docs/PLANO-TRILHA-FASE-0-E-1-M1.md)
--
-- A agência tem uma ou mais chaves de IA (Claude, GPT, Gemini, OpenRouter). Cada cliente usa UMA delas
-- para os estudos que a IA preenche. O custo é registrado na empresa-cliente. As chaves moram aqui,
-- no nível da instalação, e nunca na empresa: o cliente não lê nem usa a chave da agência.

create table if not exists public.plataforma_ia_chaves (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('anthropic', 'openai', 'google', 'openrouter')),
  label text not null check (length(btrim(label)) > 0 and length(label) <= 60),
  -- A chave, cifrada com a mesma cifra das credenciais por empresa (lib/crypto/aes_gcm.ts).
  api_key_encrypted bytea not null,
  api_key_iv bytea not null,
  api_key_tag bytea not null,
  api_key_last4 text not null check (length(api_key_last4) between 1 and 8),
  is_active boolean not null default true,
  -- Quando a chave foi provada junto ao provedor.
  validated_at timestamptz,
  -- Teto de gasto por mês, em centavos de real; nulo = sem teto.
  teto_mensal_cents bigint check (teto_mensal_cents is null or teto_mensal_cents >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint plataforma_ia_chaves_label_unico unique (label)
);

create table if not exists public.plataforma_ia_chaves_clientes (
  -- Um cliente usa uma chave só.
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  chave_id uuid not null references public.plataforma_ia_chaves(id) on delete cascade,
  atribuida_por uuid references auth.users(id) on delete set null,
  atribuida_em timestamptz not null default now()
);

create index if not exists plataforma_ia_chaves_clientes_chave_idx
  on public.plataforma_ia_chaves_clientes (chave_id);

-- RLS: só o super-admin da plataforma (escrita plena). Empresa nenhuma enxerga estas tabelas.
do $$
declare t text;
begin
  foreach t in array array['plataforma_ia_chaves', 'plataforma_ia_chaves_clientes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_plataforma', t);
    execute format($p$create policy %I on public.%I
      using (public.fn_is_platform_admin_full())
      with check (public.fn_is_platform_admin_full())$p$, t || '_plataforma', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
