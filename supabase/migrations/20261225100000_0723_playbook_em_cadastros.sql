-- manifest: **Playbook de conteúdo em cadastros (0723).** O Playbook deixa de ser uma página de texto e vira tabelas de campos fixos: `conteudo_linhas` (linhas editoriais), `conteudo_ganchos` (o banco de ganchos reutilizáveis) e `conteudo_playbook` (uma linha por empresa: formatos, grade da semana, metas e se o cliente vê). `conteudo_pecas.gancho_id` diz qual gancho a peça usou. Renomear uma linha editorial renomeia nas peças. As linhas que estavam em `conteudo_config.linhas` passam para `conteudo_linhas`. RLS: gerente ou acima lê e escreve; o cliente só lê linhas e playbook quando `visivel`, e nunca os ganchos. Idempotente; a página antiga do Playbook não é tocada.

-- 0723 — PLAYBOOK DE CONTEÚDO EM CADASTROS: LINHAS EDITORIAIS, GANCHOS, FORMATOS, GRADE E METAS

create table if not exists public.conteudo_linhas (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  nome text not null,
  -- o que a linha prova sobre a marca
  atributo text,
  objetivo text,
  formatos text[] not null default '{}',
  observacao text,
  position numeric not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint conteudo_linhas_org_id_key unique (organization_id, id),
  constraint conteudo_linhas_nome_check check (length(btrim(nome)) between 1 and 120),
  constraint conteudo_linhas_objetivo_check
    check (objetivo is null or objetivo in ('atrair', 'aquecer', 'vender')),
  constraint conteudo_linhas_formatos_check check (formatos <@ array
    ['video_curto', 'video_longo', 'carrossel', 'imagem', 'texto', 'stories']::text[]),
  constraint conteudo_linhas_textos_check
    check (length(coalesce(atributo, '')) <= 500 and length(coalesce(observacao, '')) <= 2000)
);
create unique index if not exists conteudo_linhas_nome_uidx
  on public.conteudo_linhas (organization_id, lower(nome));

create table if not exists public.conteudo_ganchos (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  texto text not null,
  tipo text,
  situacao text not null default 'para_testar',
  linha_id uuid,
  -- o que provou que funciona, nas palavras de quem cadastrou, e o link da prova
  resultado text,
  link text,
  observacao text,
  position numeric not null default 1,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint conteudo_ganchos_org_id_key unique (organization_id, id),
  constraint conteudo_ganchos_texto_check check (length(btrim(texto)) between 1 and 255),
  constraint conteudo_ganchos_tipo_check check (tipo is null or tipo in
    ('pergunta', 'erro', 'numero', 'historia', 'contraste', 'curiosidade', 'prova', 'passo_a_passo')),
  constraint conteudo_ganchos_situacao_check
    check (situacao in ('para_testar', 'venceu', 'aposentado')),
  constraint conteudo_ganchos_textos_check check (
    length(coalesce(resultado, '')) <= 500
    and length(coalesce(link, '')) <= 1000
    and length(coalesce(observacao, '')) <= 2000
  ),
  -- a linha é sempre da mesma empresa; apagar a linha deixa o gancho sem linha
  constraint conteudo_ganchos_linha_fk foreign key (organization_id, linha_id)
    references public.conteudo_linhas (organization_id, id) on delete set null (linha_id)
);
create index if not exists conteudo_ganchos_org_idx
  on public.conteudo_ganchos (organization_id, position);
create index if not exists conteudo_ganchos_linha_idx
  on public.conteudo_ganchos (organization_id, linha_id) where linha_id is not null;

create table if not exists public.conteudo_playbook (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  -- o cliente só vê o Playbook quando a agência liga
  visivel boolean not null default false,
  formatos jsonb not null default '{}'::jsonb,
  grade jsonb not null default '[]'::jsonb,
  metas jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),

  constraint conteudo_playbook_formas_check check (
    jsonb_typeof(formatos) = 'object' and jsonb_typeof(grade) = 'array'
    and jsonb_typeof(metas) = 'object'
  )
);

-- qual gancho do banco a peça usou; apagar o gancho não mexe na peça
alter table public.conteudo_pecas add column if not exists gancho_id uuid;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'conteudo_pecas_gancho_fk'
    and conrelid = 'public.conteudo_pecas'::regclass) then
    alter table public.conteudo_pecas add constraint conteudo_pecas_gancho_fk
      foreign key (organization_id, gancho_id)
      references public.conteudo_ganchos (organization_id, id) on delete set null (gancho_id);
  end if;
end $$;
create index if not exists conteudo_pecas_gancho_idx
  on public.conteudo_pecas (organization_id, gancho_id) where gancho_id is not null;

-- As peças guardam o NOME da linha: renomear a linha renomeia nelas, na mesma transação.
create or replace function public.fn_conteudo_linha_renomeada() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  update public.conteudo_pecas set linha_editorial = new.nome
    where organization_id = new.organization_id and linha_editorial = old.nome;
  return new;
end $$;
revoke execute on function public.fn_conteudo_linha_renomeada() from public, anon;

drop trigger if exists trg_conteudo_linhas_renomeada on public.conteudo_linhas;
create trigger trg_conteudo_linhas_renomeada after update of nome on public.conteudo_linhas
  for each row when (old.nome is distinct from new.nome)
  execute function public.fn_conteudo_linha_renomeada();
drop trigger if exists trg_conteudo_linhas_updated_at on public.conteudo_linhas;
create trigger trg_conteudo_linhas_updated_at before update on public.conteudo_linhas
  for each row execute function public.fn_set_updated_at();
drop trigger if exists trg_conteudo_ganchos_updated_at on public.conteudo_ganchos;
create trigger trg_conteudo_ganchos_updated_at before update on public.conteudo_ganchos
  for each row execute function public.fn_set_updated_at();
drop trigger if exists trg_conteudo_playbook_updated_at on public.conteudo_playbook;
create trigger trg_conteudo_playbook_updated_at before update on public.conteudo_playbook
  for each row execute function public.fn_set_updated_at();

-- As linhas das Configurações mudam de casa. A lista antiga esvazia na mesma instrução: aplicar de
-- novo não traz de volta uma linha que a pessoa apagou depois.
with antigas as (
  select organization_id, linhas from public.conteudo_config where cardinality(linhas) > 0
), levadas as (
  insert into public.conteudo_linhas (organization_id, nome, position)
  select distinct on (a.organization_id, lower(btrim(l.nome))) a.organization_id, btrim(l.nome), l.ordem
    from antigas a, unnest(a.linhas) with ordinality as l(nome, ordem)
    where length(btrim(l.nome)) between 1 and 120
    order by a.organization_id, lower(btrim(l.nome)), l.ordem
  on conflict (organization_id, lower(nome)) do nothing
)
update public.conteudo_config c set linhas = '{}'
  from antigas a where a.organization_id = c.organization_id;

alter table public.conteudo_linhas enable row level security;
alter table public.conteudo_ganchos enable row level security;
alter table public.conteudo_playbook enable row level security;

drop policy if exists conteudo_playbook_select on public.conteudo_playbook;
create policy conteudo_playbook_select on public.conteudo_playbook for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and (visivel or public.fn_role_at_least(organization_id, 'manager'))
    )
  );
drop policy if exists conteudo_playbook_write on public.conteudo_playbook;
create policy conteudo_playbook_write on public.conteudo_playbook for all to authenticated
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

drop policy if exists conteudo_linhas_select on public.conteudo_linhas;
create policy conteudo_linhas_select on public.conteudo_linhas for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and (
        public.fn_role_at_least(organization_id, 'manager')
        or exists (
          select 1 from public.conteudo_playbook p
          where p.organization_id = conteudo_linhas.organization_id and p.visivel
        )
      )
    )
  );
drop policy if exists conteudo_linhas_write on public.conteudo_linhas;
create policy conteudo_linhas_write on public.conteudo_linhas for all to authenticated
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

-- O banco de ganchos é da agência: o cliente nunca o lê.
drop policy if exists conteudo_ganchos_select on public.conteudo_ganchos;
create policy conteudo_ganchos_select on public.conteudo_ganchos for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
    )
  );
drop policy if exists conteudo_ganchos_write on public.conteudo_ganchos;
create policy conteudo_ganchos_write on public.conteudo_ganchos for all to authenticated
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

revoke all on public.conteudo_linhas from anon, authenticated;
revoke all on public.conteudo_ganchos from anon, authenticated;
revoke all on public.conteudo_playbook from anon, authenticated;
grant select, insert, update, delete on public.conteudo_linhas to authenticated;
grant select, insert, update, delete on public.conteudo_ganchos to authenticated;
grant select, insert, update, delete on public.conteudo_playbook to authenticated;
grant all on public.conteudo_linhas to service_role;
grant all on public.conteudo_ganchos to service_role;
grant all on public.conteudo_playbook to service_role;

notify pgrst, 'reload schema';
