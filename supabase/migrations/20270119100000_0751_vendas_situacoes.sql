-- manifest: **Situações de treino da empresa (0751).** `vendas_situacoes` guarda as situações que a IA cria a partir de uma oferta (cena, três decisões e desfecho, em `conteudo`). Nascem sem aprovação: só o gerente as vê até aprovar. Só o servidor escreve. Aditiva e idempotente; sem ela o Treino segue com as situações da agência.

-- 0751 — SITUAÇÕES DE TREINO DA EMPRESA

create table if not exists public.vendas_situacoes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  oferta text,
  conteudo jsonb not null,
  aprovada boolean not null default false,
  criada_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists vendas_situacoes_org_idx
  on public.vendas_situacoes (organization_id, created_at desc);

alter table public.vendas_situacoes enable row level security;

drop policy if exists vendas_situacoes_select on public.vendas_situacoes;
create policy vendas_situacoes_select on public.vendas_situacoes
  for select to authenticated using (
    public.fn_is_platform_admin()
    or (organization_id in (select public.fn_user_org_ids())
        and (aprovada or public.fn_role_at_least(organization_id, 'manager')))
  );

revoke all on public.vendas_situacoes from anon;
revoke insert, update, delete on public.vendas_situacoes from authenticated;
grant select on public.vendas_situacoes to authenticated;
grant select, insert, update, delete on public.vendas_situacoes to service_role;

notify pgrst, 'reload schema';
