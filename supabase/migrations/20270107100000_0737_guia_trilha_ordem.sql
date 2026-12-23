-- manifest: **Guia, ordem das tarefas (0737).** `guia_trilha_ordem` guarda, por empresa, a posição que a pessoa deu a cada tarefa da trilha e do Caminho (só de quem foi movido). RLS: gerente ou acima da empresa (e a agência). Aditiva e idempotente; sem ela o Guia abre na ordem do catálogo e só não deixa arrastar.

-- 0737 — GUIA: A ORDEM DAS TAREFAS EM CADA EMPRESA

create table if not exists public.guia_trilha_ordem (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- Id da ação ("F1.ON.01") ou da tarefa do Caminho ("F2.CA.06"): ver lib/guia/.
  acao_id text not null check (acao_id ~ '^F[123]\.[A-Z]{2}\.[0-9]{2}$'),
  -- Posição dentro da área (trilha) ou da semana (Caminho).
  posicao integer not null check (posicao >= 0),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (organization_id, acao_id)
);

alter table public.guia_trilha_ordem enable row level security;

drop policy if exists guia_trilha_ordem_select on public.guia_trilha_ordem;
create policy guia_trilha_ordem_select on public.guia_trilha_ordem for select using (
  ((organization_id in (select public.fn_user_org_ids()))
   and public.fn_role_at_least(organization_id, 'manager'))
  or public.fn_is_platform_admin());

drop policy if exists guia_trilha_ordem_write on public.guia_trilha_ordem;
create policy guia_trilha_ordem_write on public.guia_trilha_ordem
  using (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids()))
        and public.fn_role_at_least(organization_id, 'manager')))
  with check (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids()))
        and public.fn_role_at_least(organization_id, 'manager')));

revoke all on public.guia_trilha_ordem from anon;
grant select, insert, update, delete on public.guia_trilha_ordem to authenticated;

notify pgrst, 'reload schema';
