-- manifest: **Guia, rascunho do cronograma (0715).** `guia_cronograma_rascunho`: as barras que o Guia propõe para o cronograma de marketing (ação, semana de início e fim, fase), guardadas À PARTE do cronograma real. O cliente não vê nada daqui: só quando a agência aprova é que as barras viram itens de `marketing_cronograma_itens`. RLS: só gerente ou acima da empresa (e a agência). Sem função nova, sem trigger.

-- 0715 — GUIA: RASCUNHO DO CRONOGRAMA (docs/PLANO-TRILHA-FASE-0-E-1-M1.md)

create table if not exists public.guia_cronograma_rascunho (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- O id da ação da trilha (F1.ON.03…): uma barra por ação.
  acao_id text not null check (length(acao_id) between 1 and 20),
  acao text not null check (length(btrim(acao)) between 1 and 200),
  semana_inicio smallint not null check (semana_inicio >= 1),
  semana_fim smallint not null,
  fase text not null default '' check (length(fase) <= 80),
  notas text not null default '' check (length(notas) <= 500),
  ordem numeric not null default 0,
  criado_por uuid references auth.users(id) on delete set null,
  criado_em timestamptz not null default now(),
  primary key (organization_id, acao_id),
  constraint guia_cronograma_rascunho_semanas_check
    check (semana_fim >= semana_inicio and semana_fim <= 520)
);

alter table public.guia_cronograma_rascunho enable row level security;
drop policy if exists guia_cronograma_rascunho_select on public.guia_cronograma_rascunho;
create policy guia_cronograma_rascunho_select on public.guia_cronograma_rascunho for select using (
  ((organization_id in (select public.fn_user_org_ids()))
   and public.fn_role_at_least(organization_id, 'manager'))
  or public.fn_is_platform_admin());
drop policy if exists guia_cronograma_rascunho_write on public.guia_cronograma_rascunho;
create policy guia_cronograma_rascunho_write on public.guia_cronograma_rascunho
  using (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids()))
        and public.fn_role_at_least(organization_id, 'manager')))
  with check (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids()))
        and public.fn_role_at_least(organization_id, 'manager')));
revoke all on public.guia_cronograma_rascunho from anon;
grant select, insert, update, delete on public.guia_cronograma_rascunho to authenticated;

notify pgrst, 'reload schema';
