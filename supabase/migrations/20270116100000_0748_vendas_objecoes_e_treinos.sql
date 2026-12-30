-- manifest: **Banco de objeções e treino de vendas (0748).** `vendas_objecoes` guarda as objeções da empresa e os ajustes por cima da base da agência (uma linha por chave); `vendas_treinos` guarda cada resposta dada nos jogos. Quem é da empresa lê o banco; o treino, só a própria pessoa e o gerente. Só o servidor escreve. Aditiva e idempotente; sem ela a área de Vendas abre com a base, sem guardar.

-- 0748 — BANCO DE OBJEÇÕES E TREINO DE VENDAS

create table if not exists public.vendas_objecoes (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  chave text not null,
  tipo text not null,
  objecao text not null,
  significado text not null default '',
  resposta text not null default '',
  pergunta text not null default '',
  evitar text not null default '',
  oferta text,
  aprovada boolean not null default false,
  oculta boolean not null default false,
  criada_por uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id, chave),
  constraint vendas_objecoes_objecao_check check (length(btrim(objecao)) between 1 and 200)
);

create table if not exists public.vendas_treinos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  jogo text not null,
  item text not null,
  tipo text,
  resultado smallint not null,
  created_at timestamptz not null default now(),
  constraint vendas_treinos_jogo_check check (jogo in ('cartoes', 'escolha', 'roteiro', 'situacoes')),
  constraint vendas_treinos_resultado_check check (resultado between 0 and 2)
);
create index if not exists vendas_treinos_pessoa_idx
  on public.vendas_treinos (organization_id, user_id, created_at desc);

alter table public.vendas_objecoes enable row level security;
alter table public.vendas_treinos enable row level security;

drop policy if exists vendas_objecoes_select on public.vendas_objecoes;
create policy vendas_objecoes_select on public.vendas_objecoes
  for select to authenticated using (
    public.fn_is_platform_admin() or organization_id in (select public.fn_user_org_ids())
  );

drop policy if exists vendas_treinos_select on public.vendas_treinos;
create policy vendas_treinos_select on public.vendas_treinos
  for select to authenticated using (
    public.fn_is_platform_admin()
    or (organization_id in (select public.fn_user_org_ids())
        and (user_id = (select auth.uid()) or public.fn_role_at_least(organization_id, 'manager')))
  );

revoke all on public.vendas_objecoes, public.vendas_treinos from anon;
revoke insert, update, delete on public.vendas_objecoes, public.vendas_treinos from authenticated;
grant select on public.vendas_objecoes, public.vendas_treinos to authenticated;
grant select, insert, update, delete on public.vendas_objecoes, public.vendas_treinos to service_role;

notify pgrst, 'reload schema';
