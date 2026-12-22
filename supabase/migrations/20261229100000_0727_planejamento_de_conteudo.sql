-- manifest: **Planejamento de conteúdo por período (0727).** `conteudo_planos` guarda o que cada dia da semana pede (formato, linha editorial e redes), um plano por data de início: cada um vale até a véspera do próximo, então mudar o plano não altera o passado. A grade da semana que estava em `conteudo_playbook.grade` vira o primeiro plano da empresa. Quem atende uma solicitação é a peça daquele dia e formato: não há ligação gravada. RLS: só gerente ou acima (a agência) lê e escreve; o cliente não vê o planejamento. Aditiva e idempotente.

-- 0727 — PLANEJAMENTO DE CONTEÚDO: O QUE CADA DIA DA SEMANA PEDE, POR PERÍODO

create table if not exists public.conteudo_planos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- vale deste dia até a véspera do próximo plano da empresa
  inicio date not null,
  nome text,
  -- [{ id, dia (0 = domingo … 6 = sábado), formato, linha_id, canais }]
  itens jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint conteudo_planos_org_inicio_key unique (organization_id, inicio),
  constraint conteudo_planos_nome_check check (nome is null or length(btrim(nome)) between 1 and 80),
  constraint conteudo_planos_itens_check
    check (jsonb_typeof(itens) = 'array' and pg_column_size(itens) <= 60000)
);

drop trigger if exists trg_conteudo_planos_updated_at on public.conteudo_planos;
create trigger trg_conteudo_planos_updated_at before update on public.conteudo_planos
  for each row execute function public.fn_set_updated_at();

-- A grade do Playbook (1 = segunda … 7 = domingo) vira o primeiro plano. Ela esvazia na mesma
-- instrução, só em quem recebeu o plano: aplicar de novo não traz de volta o que a pessoa mudou.
with antigas as (
  select organization_id, grade from public.conteudo_playbook where jsonb_array_length(grade) > 0
), levadas as (
  insert into public.conteudo_planos (organization_id, inicio, itens)
  select a.organization_id, (now() at time zone 'America/Sao_Paulo')::date,
      (select jsonb_agg(g.item || jsonb_build_object('dia', (g.item->>'dia')::int % 7) order by g.ordem)
        from jsonb_array_elements(a.grade) with ordinality as g(item, ordem))
    from antigas a
    where not exists (
      select 1 from public.conteudo_planos p where p.organization_id = a.organization_id
    )
  on conflict (organization_id, inicio) do nothing
  returning organization_id
)
update public.conteudo_playbook c set grade = '[]'::jsonb
  from levadas l where l.organization_id = c.organization_id;

alter table public.conteudo_planos enable row level security;

drop policy if exists conteudo_planos_select on public.conteudo_planos;
create policy conteudo_planos_select on public.conteudo_planos for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
    )
  );
drop policy if exists conteudo_planos_write on public.conteudo_planos;
create policy conteudo_planos_write on public.conteudo_planos for all to authenticated
  using (
    public.fn_is_platform_admin_full()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
    )
  )
  with check (
    public.fn_is_platform_admin_full()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
    )
  );

revoke all on public.conteudo_planos from anon, authenticated;
grant select, insert, update, delete on public.conteudo_planos to authenticated;
grant all on public.conteudo_planos to service_role;

notify pgrst, 'reload schema';
