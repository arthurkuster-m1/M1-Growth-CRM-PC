-- manifest: **Configuração do Guia por empresa (0718).** `guia_acoes_da_empresa`: os ajustes que a agência faz na trilha do Guia só para UMA empresa, por cima do padrão da agência (`plataforma_guia_acoes`) — mesma forma da tabela do padrão: ajusta, esconde, reordena ou cria tarefas só para aquela empresa. Quem não foi tocado segue o padrão. Só o super-admin da plataforma lê e grava (o servidor lê com a chave de serviço e entrega o catálogo pronto). Sem função nova, sem trigger.

-- 0718 — CONFIGURAÇÃO DO GUIA: AJUSTES POR EMPRESA (docs/PLANO-TRILHA-FASE-0-E-1-M1.md)

create table if not exists public.guia_acoes_da_empresa (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  id text not null check (id ~ '^F[123]\.[A-Z]{2}\.[0-9]{2}$'),
  custom boolean not null default false,
  oculta boolean not null default false,
  fase smallint check (fase in (1, 2, 3)),
  area text check (area in ('onboarding','produto','marketing','vendas','financeiro','motores','cs','gestao')),
  titulo text check (titulo is null or length(btrim(titulo)) between 1 and 200),
  tipo text check (tipo is null or tipo in ('ciencia', 'arte')),
  quem text check (quem is null or quem in ('agencia', 'cliente', 'ambos')),
  prazo jsonb check (prazo is null or jsonb_typeof(prazo) = 'object'),
  onde text check (onde is null or length(onde) <= 200),
  href text check (href is null or length(href) <= 500),
  dica text check (dica is null or length(dica) <= 1000),
  passo text check (passo is null or length(passo) <= 10),
  motor text check (motor is null or length(motor) <= 20),
  rapida text check (rapida is null or rapida in ('pula', 'revisa')),
  configuracoes jsonb check (
    configuracoes is null
    or (jsonb_typeof(configuracoes) = 'array' and jsonb_array_length(configuracoes) <= 30)
  ),
  ordem numeric not null default extract(epoch from clock_timestamp()),
  posicao numeric check (posicao is null or (posicao >= 0 and posicao <= 100000)),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (organization_id, id),
  constraint guia_acoes_da_empresa_custom_completa check (
    not custom
    or (fase is not null and area is not null and titulo is not null and tipo is not null
        and quem is not null and prazo is not null)
  )
);

alter table public.guia_acoes_da_empresa enable row level security;
drop policy if exists guia_acoes_da_empresa_plataforma on public.guia_acoes_da_empresa;
create policy guia_acoes_da_empresa_plataforma on public.guia_acoes_da_empresa
  using (public.fn_is_platform_admin_full())
  with check (public.fn_is_platform_admin_full());
revoke all on public.guia_acoes_da_empresa from anon;
grant select, insert, update, delete on public.guia_acoes_da_empresa to authenticated;

notify pgrst, 'reload schema';
