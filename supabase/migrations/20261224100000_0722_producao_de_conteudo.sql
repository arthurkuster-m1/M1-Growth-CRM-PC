-- manifest: **Produção de conteúdo: peças, aprovação, resultados e configurações (0722).** `conteudo_pecas` guarda a ideia e a peça na MESMA linha (o status leva de "ideia" a "validado"), com formato, redes, linha editorial, origem, prioridade, data prevista, texto em blocos, criativos e a ordem manual; `conteudo_pecas_historico` guarda cada envio (com a cópia do que o cliente viu), aprovação e pedido de ajuste. RLS: gerente ou acima lê e escreve tudo; os demais só leem o que já foi enviado (nunca ideia, rascunho nem o texto em ajuste). Aprovar e pedir ajuste passam pela rota do servidor. `conteudo_resultados` guarda os números de cada peça por rede (24 h e 7 dias) e `conteudo_config` as redes e as linhas editoriais que a empresa usa. Aditiva e idempotente.

-- 0722 — PRODUÇÃO DE CONTEÚDO: PEÇAS, APROVAÇÃO, RESULTADOS E CONFIGURAÇÕES

create table if not exists public.conteudo_pecas (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  titulo text not null,
  status text not null default 'ideia',
  formato text,
  -- em quais redes a peça sai (uma ou mais)
  canais text[] not null default '{}',
  -- texto livre: as sugestões vêm da tabela de linhas editoriais do Playbook
  linha_editorial text,
  origem text,
  prioridade text,
  data_prevista date,
  -- o roteiro ou a legenda, no mesmo formato de blocos das páginas de Marketing
  blocos jsonb not null default '[]'::jsonb,
  -- imagens (nome no bucket marketing-images) e vídeos (link)
  criativos jsonb not null default '[]'::jsonb,
  -- sobe a cada envio para revisão: a aprovação vale para UMA versão
  versao integer not null default 0,
  enviado_em timestamptz,
  aprovado_em timestamptz,
  aprovado_por uuid references auth.users(id) on delete set null,
  -- a agência aprovou em nome do cliente
  aprovado_pela_agencia boolean not null default false,
  position numeric not null default extract(epoch from clock_timestamp()),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint conteudo_pecas_titulo_check check (length(btrim(titulo)) between 1 and 255),
  constraint conteudo_pecas_status_check check (status in
    ('ideia', 'rascunho', 'em_revisao', 'ajuste_pedido', 'aprovado', 'no_ar', 'pausado', 'validado')),
  constraint conteudo_pecas_formato_check check (formato is null or formato in
    ('video_curto', 'video_longo', 'carrossel', 'imagem', 'texto', 'stories')),
  constraint conteudo_pecas_canais_check check (canais <@ array
    ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'threads', 'x', 'pinterest', 'blog', 'email']::text[]),
  constraint conteudo_pecas_linha_check check (linha_editorial is null or length(linha_editorial) <= 120),
  constraint conteudo_pecas_origem_check check (origem is null or origem in
    ('radar', 'gancho_vencedor', 'cliente', 'agencia')),
  constraint conteudo_pecas_prioridade_check check (prioridade is null or prioridade in
    ('alta', 'media', 'baixa')),
  constraint conteudo_pecas_blocos_check
    check (jsonb_typeof(blocos) = 'array' and pg_column_size(blocos) <= 400000),
  constraint conteudo_pecas_criativos_check
    check (jsonb_typeof(criativos) = 'array' and pg_column_size(criativos) <= 40000)
);

create unique index if not exists conteudo_pecas_org_id_uniq
  on public.conteudo_pecas (organization_id, id);
create index if not exists conteudo_pecas_org_position_idx
  on public.conteudo_pecas (organization_id, position);
create index if not exists conteudo_pecas_org_data_idx
  on public.conteudo_pecas (organization_id, data_prevista) where data_prevista is not null;

create table if not exists public.conteudo_pecas_historico (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  peca_id uuid not null,
  tipo text not null,
  versao integer not null,
  comentario text,
  -- só no envio: a cópia do que o cliente recebeu (título, formato, redes, blocos e criativos)
  copia jsonb,
  pela_agencia boolean not null default false,
  autor_id uuid references auth.users(id) on delete set null,
  autor_nome text not null default '',
  created_at timestamptz not null default now(),

  constraint conteudo_pecas_historico_tipo_check check (tipo in ('envio', 'aprovacao', 'ajuste')),
  constraint conteudo_pecas_historico_comentario_check
    check (comentario is null or length(comentario) <= 4000),
  constraint conteudo_pecas_historico_ajuste_check
    check (tipo <> 'ajuste' or length(btrim(coalesce(comentario, ''))) > 0),
  constraint conteudo_pecas_historico_copia_check check ((tipo = 'envio') = (copia is not null)),
  -- a peça e o histórico são sempre da mesma empresa
  constraint conteudo_pecas_historico_peca_fk foreign key (organization_id, peca_id)
    references public.conteudo_pecas (organization_id, id) on delete cascade
);

create index if not exists conteudo_pecas_historico_peca_idx
  on public.conteudo_pecas_historico (organization_id, peca_id, created_at desc);

-- os números da peça em cada rede, nas primeiras 24 horas e em 7 dias
create table if not exists public.conteudo_resultados (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  peca_id uuid not null,
  canal text not null,
  janela text not null,
  alcance integer not null default 0,
  curtidas integer not null default 0,
  comentarios integer not null default 0,
  compartilhamentos integer not null default 0,
  salvamentos integer not null default 0,
  updated_at timestamptz not null default now(),

  primary key (peca_id, canal, janela),
  constraint conteudo_resultados_canal_check check (canal in
    ('instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'threads', 'x', 'pinterest', 'blog', 'email')),
  constraint conteudo_resultados_janela_check check (janela in ('24h', '7d')),
  constraint conteudo_resultados_numeros_check
    check (least(alcance, curtidas, comentarios, compartilhamentos, salvamentos) >= 0),
  constraint conteudo_resultados_peca_fk foreign key (organization_id, peca_id)
    references public.conteudo_pecas (organization_id, id) on delete cascade
);
create index if not exists conteudo_resultados_org_idx
  on public.conteudo_resultados (organization_id, peca_id);

-- o que a empresa usa: as redes e as linhas editoriais (vazio = todas as redes)
create table if not exists public.conteudo_config (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  canais text[] not null default '{}',
  linhas text[] not null default '{}',
  updated_at timestamptz not null default now(),

  constraint conteudo_config_canais_check check (canais <@ array
    ['instagram', 'facebook', 'tiktok', 'youtube', 'linkedin', 'threads', 'x', 'pinterest', 'blog', 'email']::text[]),
  constraint conteudo_config_linhas_check
    check (cardinality(linhas) <= 40 and length(array_to_string(linhas, '')) <= 4800)
);

drop trigger if exists trg_conteudo_resultados_updated_at on public.conteudo_resultados;
create trigger trg_conteudo_resultados_updated_at before update on public.conteudo_resultados
  for each row execute function public.fn_set_updated_at();
drop trigger if exists trg_conteudo_config_updated_at on public.conteudo_config;
create trigger trg_conteudo_config_updated_at before update on public.conteudo_config
  for each row execute function public.fn_set_updated_at();
drop trigger if exists trg_conteudo_pecas_updated_at on public.conteudo_pecas;
create trigger trg_conteudo_pecas_updated_at before update on public.conteudo_pecas
  for each row execute function public.fn_set_updated_at();

alter table public.conteudo_pecas enable row level security;
alter table public.conteudo_pecas_historico enable row level security;
alter table public.conteudo_resultados enable row level security;
alter table public.conteudo_config enable row level security;

-- Gerente ou acima (a agência) lê tudo; os demais, só o que já foi enviado. "Ajuste pedido" fica de
-- fora: a peça está sendo mexida, e o cliente vê a versão enviada, que está no histórico.
drop policy if exists conteudo_pecas_select on public.conteudo_pecas;
create policy conteudo_pecas_select on public.conteudo_pecas for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and (
        status in ('em_revisao', 'aprovado', 'no_ar', 'pausado', 'validado')
        or public.fn_role_at_least(organization_id, 'manager')
      )
    )
  );

drop policy if exists conteudo_pecas_write on public.conteudo_pecas;
create policy conteudo_pecas_write on public.conteudo_pecas for all to authenticated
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

-- O histórico só guarda o que o cliente recebeu ou escreveu. Ninguém o altera: só se acrescenta.
drop policy if exists conteudo_pecas_historico_select on public.conteudo_pecas_historico;
create policy conteudo_pecas_historico_select on public.conteudo_pecas_historico
  for select to authenticated
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );

-- Resultados e configurações: a empresa lê, a agência escreve.
drop policy if exists conteudo_resultados_select on public.conteudo_resultados;
create policy conteudo_resultados_select on public.conteudo_resultados for select to authenticated
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );
drop policy if exists conteudo_resultados_write on public.conteudo_resultados;
create policy conteudo_resultados_write on public.conteudo_resultados for all to authenticated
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

drop policy if exists conteudo_config_select on public.conteudo_config;
create policy conteudo_config_select on public.conteudo_config for select to authenticated
  using (
    organization_id in (select public.fn_user_org_ids())
    or public.fn_is_platform_admin()
  );
drop policy if exists conteudo_config_write on public.conteudo_config;
create policy conteudo_config_write on public.conteudo_config for all to authenticated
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

revoke all on public.conteudo_pecas from anon, authenticated;
revoke all on public.conteudo_pecas_historico from anon, authenticated;
grant select, insert, update, delete on public.conteudo_pecas to authenticated;
grant select on public.conteudo_pecas_historico to authenticated;
grant all on public.conteudo_pecas to service_role;
grant all on public.conteudo_pecas_historico to service_role;
revoke all on public.conteudo_resultados from anon, authenticated;
revoke all on public.conteudo_config from anon, authenticated;
grant select, insert, update, delete on public.conteudo_resultados to authenticated;
grant select, insert, update, delete on public.conteudo_config to authenticated;
grant all on public.conteudo_resultados to service_role;
grant all on public.conteudo_config to service_role;

notify pgrst, 'reload schema';
