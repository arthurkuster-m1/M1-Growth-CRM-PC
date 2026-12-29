-- manifest: **Pastas, ordem e categorias (0747).** `crm_pastas`, `crm_categorias` e `crm_itens_organizados` guardam como cada empresa arruma as automações e as listas (pasta, posição, categoria e campanha ligada). Lidas por gerente ou acima; só o servidor escreve. Aditiva e idempotente; sem ela as automações e listas abrem como antes, sem pastas.

-- 0747 — ARRUMAÇÃO DE AUTOMAÇÕES E LISTAS

create table if not exists public.crm_pastas (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  tipo text not null,
  pai_id uuid references public.crm_pastas(id) on delete set null,
  nome text not null,
  posicao numeric not null default extract(epoch from clock_timestamp()),
  created_at timestamptz not null default now(),
  constraint crm_pastas_tipo_check check (tipo in ('automacao', 'lista')),
  constraint crm_pastas_nome_check check (length(btrim(nome)) between 1 and 80)
);
create index if not exists crm_pastas_org_idx on public.crm_pastas (organization_id, tipo);

create table if not exists public.crm_categorias (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  nome text not null,
  created_at timestamptz not null default now(),
  constraint crm_categorias_nome_check check (length(btrim(nome)) between 1 and 40)
);
create unique index if not exists crm_categorias_nome_uniq
  on public.crm_categorias (organization_id, lower(nome));

create table if not exists public.crm_itens_organizados (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  tipo text not null,
  item_id uuid not null,
  pasta_id uuid references public.crm_pastas(id) on delete set null,
  posicao numeric,
  categoria_id uuid references public.crm_categorias(id) on delete set null,
  campanha_id uuid references public.demand_campaigns(id) on delete set null,
  primary key (organization_id, tipo, item_id),
  constraint crm_itens_organizados_tipo_check check (tipo in ('automacao', 'lista'))
);

do $$
declare t text;
begin
  foreach t in array array['crm_pastas', 'crm_categorias', 'crm_itens_organizados'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format(
      'create policy %I on public.%I for select to authenticated using (public.fn_is_platform_admin() or (organization_id in (select public.fn_user_org_ids()) and public.fn_role_at_least(organization_id, ''manager'')))',
      t || '_select', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete on public.%I from authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
