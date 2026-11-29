-- manifest: **Guia, estudos com IA (0713).** `guia_estudos` (o texto de cada estudo da estratégia do cliente — funil, persona, concorrência, cronograma inicial —, o modo escolhido: manual, com prompt ou com IA, e, quando a IA escreveu, a etiqueta "gerado por IA em tal data" com provedor e modelo; sempre rascunho) e `guia_estudos_ia_uso` (um registro por chamada de IA, com tokens e custo, para saber o gasto de cada cliente). A IA grava pelo servidor com a chave da agência (migration 0712); o gerente só lê o uso. Sem função nova, sem trigger.

-- 0713 — GUIA: ESTUDOS PREENCHIDOS COM IA (docs/PLANO-TRILHA-FASE-0-E-1-M1.md)

create table if not exists public.guia_estudos (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  estudo text not null check (estudo in ('funil', 'persona', 'concorrencia', 'cronograma')),
  modo text not null default 'manual' check (modo in ('manual', 'prompt', 'ia')),
  texto text not null default '' check (length(texto) <= 20000),
  -- Quando o texto veio da IA: a etiqueta. Editar à mão depois zera `gerado_por_ia`.
  gerado_por_ia boolean not null default false,
  gerado_em timestamptz,
  provider text,
  modelo text,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (organization_id, estudo)
);

create table if not exists public.guia_estudos_ia_uso (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  estudo text not null,
  chave_id uuid references public.plataforma_ia_chaves(id) on delete set null,
  provider text not null,
  modelo text not null,
  tokens_entrada integer not null default 0 check (tokens_entrada >= 0),
  tokens_saida integer not null default 0 check (tokens_saida >= 0),
  -- Em centavos, fracionado; 0 quando o catálogo não tem o preço do modelo.
  custo_cents numeric(14, 4) not null default 0 check (custo_cents >= 0),
  criado_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists guia_estudos_ia_uso_org_idx
  on public.guia_estudos_ia_uso (organization_id, created_at desc);

alter table public.guia_estudos enable row level security;
drop policy if exists guia_estudos_select on public.guia_estudos;
create policy guia_estudos_select on public.guia_estudos for select using (
  ((organization_id in (select public.fn_user_org_ids()))
   and public.fn_role_at_least(organization_id, 'manager'))
  or public.fn_is_platform_admin());
drop policy if exists guia_estudos_write on public.guia_estudos;
create policy guia_estudos_write on public.guia_estudos
  using (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids()))
        and public.fn_role_at_least(organization_id, 'manager')))
  with check (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids()))
        and public.fn_role_at_least(organization_id, 'manager')));
revoke all on public.guia_estudos from anon;
grant select, insert, update, delete on public.guia_estudos to authenticated;

alter table public.guia_estudos_ia_uso enable row level security;
drop policy if exists guia_estudos_ia_uso_select on public.guia_estudos_ia_uso;
create policy guia_estudos_ia_uso_select on public.guia_estudos_ia_uso for select using (
  ((organization_id in (select public.fn_user_org_ids()))
   and public.fn_role_at_least(organization_id, 'manager'))
  or public.fn_is_platform_admin());
revoke all on public.guia_estudos_ia_uso from anon;
grant select on public.guia_estudos_ia_uso to authenticated;

notify pgrst, 'reload schema';
