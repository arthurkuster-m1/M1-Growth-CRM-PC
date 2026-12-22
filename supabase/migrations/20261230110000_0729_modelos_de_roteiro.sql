-- manifest: **Modelos de roteiro (0729).** `conteudo_modelos_de_roteiro` guarda as estruturas de roteiro que a agência monta (nome, para que serve e o documento do editor). Os cinco modelos prontos (AIDA, PAS e outros) ficam no código, não no banco. RLS: só gerente ou acima lê e escreve; o cliente não vê. Quem atende várias empresas usa os modelos de todas elas, e o servidor confere cada uma. Aditiva e idempotente.

-- 0729 — MODELOS DE ROTEIRO DA AGÊNCIA

create table if not exists public.conteudo_modelos_de_roteiro (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  nome text not null,
  descricao text,
  -- o documento do editor de anotações
  blocos jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint conteudo_modelos_de_roteiro_nome_check check (length(btrim(nome)) between 1 and 120),
  constraint conteudo_modelos_de_roteiro_descricao_check check (length(coalesce(descricao, '')) <= 500),
  constraint conteudo_modelos_de_roteiro_blocos_check
    check (jsonb_typeof(blocos) = 'array' and pg_column_size(blocos) <= 400000)
);
create index if not exists conteudo_modelos_de_roteiro_org_idx
  on public.conteudo_modelos_de_roteiro (organization_id, created_at);

drop trigger if exists trg_conteudo_modelos_de_roteiro_updated_at on public.conteudo_modelos_de_roteiro;
create trigger trg_conteudo_modelos_de_roteiro_updated_at
  before update on public.conteudo_modelos_de_roteiro
  for each row execute function public.fn_set_updated_at();

alter table public.conteudo_modelos_de_roteiro enable row level security;

drop policy if exists conteudo_modelos_de_roteiro_select on public.conteudo_modelos_de_roteiro;
create policy conteudo_modelos_de_roteiro_select on public.conteudo_modelos_de_roteiro
  for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
    )
  );
drop policy if exists conteudo_modelos_de_roteiro_write on public.conteudo_modelos_de_roteiro;
create policy conteudo_modelos_de_roteiro_write on public.conteudo_modelos_de_roteiro
  for all to authenticated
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

revoke all on public.conteudo_modelos_de_roteiro from anon, authenticated;
grant select, insert, update, delete on public.conteudo_modelos_de_roteiro to authenticated;
grant all on public.conteudo_modelos_de_roteiro to service_role;

notify pgrst, 'reload schema';
