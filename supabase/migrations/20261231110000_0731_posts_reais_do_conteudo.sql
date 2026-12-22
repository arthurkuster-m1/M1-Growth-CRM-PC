-- manifest: **Posts reais das redes ligados às peças de conteúdo (0731).** `conteudo_contas` guarda a conta do Instagram ou o canal do YouTube da empresa com a chave CIFRADA (sem nenhuma política nem permissão para o navegador: só o servidor lê). `conteudo_posts` guarda cada post publicado, com os números de agora e as fotos de 24 h e de 7 dias, e a peça a que ele está ligado (apagar a peça só desfaz a ligação). `conteudo_resultados` ganha `visualizacoes` e `automatico` (o número veio da rede, não foi digitado). RLS: só gerente ou acima lê os posts; quem grava é o servidor. Aditiva e idempotente.

-- 0731 — POSTS REAIS: CONTAS DAS REDES, POSTS PUBLICADOS E NÚMEROS AUTOMÁTICOS

create table if not exists public.conteudo_contas (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  rede text not null,
  -- o identificador da conta na própria rede
  externo_id text not null,
  nome text not null,
  segredo_cifrado bytea not null,
  ultima_leitura timestamptz,
  -- por que a última leitura não terminou bem; nulo = tudo certo
  erro text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),

  constraint conteudo_contas_uniq unique (organization_id, rede, externo_id),
  constraint conteudo_contas_org_id_uniq unique (organization_id, id),
  constraint conteudo_contas_rede_check check (rede in ('instagram', 'youtube')),
  constraint conteudo_contas_erro_check
    check (erro is null or erro in ('chave', 'permissao', 'limite', 'rede'))
);
create index if not exists conteudo_contas_leitura_idx
  on public.conteudo_contas (ultima_leitura nulls first);

create table if not exists public.conteudo_posts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- nulo: só o link, sem conta conectada (ou a conta foi desconectada)
  conta_id uuid,
  canal text not null,
  -- o que identifica o post no endereço dele
  codigo text not null,
  externo_id text,
  url text not null,
  titulo text not null default '',
  legenda text not null default '',
  formato text,
  publicado_em timestamptz,
  peca_id uuid,
  -- { visualizacoes, alcance, curtidas, comentarios, compartilhamentos, salvamentos }
  numeros jsonb not null default '{}'::jsonb,
  numeros_24h jsonb,
  numeros_7d jsonb,
  lido_em timestamptz,
  created_at timestamptz not null default now(),

  constraint conteudo_posts_uniq unique (organization_id, canal, codigo),
  constraint conteudo_posts_canal_check check (canal in
    ('instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'threads', 'x', 'pinterest', 'blog', 'email')),
  constraint conteudo_posts_formato_check check (formato is null or formato in
    ('video_curto', 'video_longo', 'carrossel', 'imagem', 'texto', 'stories')),
  constraint conteudo_posts_url_check check (url like 'https://%' and length(url) <= 1200),
  constraint conteudo_posts_textos_check check (length(titulo) <= 200 and length(legenda) <= 5000),
  -- a conta, o post e a peça são sempre da mesma empresa
  constraint conteudo_posts_conta_fk foreign key (organization_id, conta_id)
    references public.conteudo_contas (organization_id, id) on delete set null (conta_id),
  constraint conteudo_posts_peca_fk foreign key (organization_id, peca_id)
    references public.conteudo_pecas (organization_id, id) on delete set null (peca_id)
);
create index if not exists conteudo_posts_org_data_idx
  on public.conteudo_posts (organization_id, publicado_em desc);
create index if not exists conteudo_posts_conta_leitura_idx
  on public.conteudo_posts (conta_id, lido_em) where conta_id is not null;
create index if not exists conteudo_posts_peca_idx
  on public.conteudo_posts (organization_id, peca_id) where peca_id is not null;

alter table public.conteudo_resultados
  add column if not exists visualizacoes integer not null default 0,
  add column if not exists automatico boolean not null default false;
alter table public.conteudo_resultados
  drop constraint if exists conteudo_resultados_visualizacoes_check;
alter table public.conteudo_resultados
  add constraint conteudo_resultados_visualizacoes_check check (visualizacoes >= 0);

alter table public.conteudo_contas enable row level security;
alter table public.conteudo_posts enable row level security;

drop policy if exists conteudo_posts_select on public.conteudo_posts;
create policy conteudo_posts_select on public.conteudo_posts for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
    )
  );

-- A chave da rede nunca sai do servidor: sem política e sem permissão nenhuma para o navegador.
revoke all on public.conteudo_contas from anon, authenticated;
revoke all on public.conteudo_posts from anon, authenticated;
grant select on public.conteudo_posts to authenticated;
grant all on public.conteudo_contas to service_role;
grant all on public.conteudo_posts to service_role;

notify pgrst, 'reload schema';
