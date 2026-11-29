-- manifest: **Configuração do Guia (0716).** `plataforma_guia_acoes`: as edições que a agência faz no catálogo do Guia (a trilha de tarefas), valendo para todas as empresas da instalação. Uma linha ajusta uma tarefa do catálogo em código (título, quem faz, prazo, onde, link, dica, subtarefas), a esconde (`oculta`) ou é uma tarefa nova da agência (`custom`). Campos vazios (null) mantêm o valor do catálogo. Só o super-admin da plataforma lê e grava (o servidor lê com a chave de serviço e entrega o catálogo pronto ao Guia). Sem função nova, sem trigger.

-- 0716 — CONFIGURAÇÃO DO GUIA: TAREFAS EDITÁVEIS (docs/PLANO-TRILHA-FASE-0-E-1-M1.md)
--
-- O id da tarefa segue o formato das marcas e tarefas geradas (F1.ON.03): as tarefas novas usam os
-- números de 50 a 99 de cada área, que o catálogo em código não ocupa.

create table if not exists public.plataforma_guia_acoes (
  id text primary key check (id ~ '^F[123]\.[A-Z]{2}\.[0-9]{2}$'),
  -- Tarefa criada pela agência (todos os campos abaixo preenchidos) ou ajuste de uma do catálogo.
  custom boolean not null default false,
  -- Escondida do Guia (a "exclusão" de uma tarefa do catálogo; a nova se apaga de vez).
  oculta boolean not null default false,
  fase smallint check (fase in (1, 2, 3)),
  area text check (area in ('onboarding','produto','marketing','vendas','financeiro','motores','cs','gestao')),
  titulo text check (titulo is null or length(btrim(titulo)) between 1 and 200),
  tipo text check (tipo is null or tipo in ('ciencia', 'arte')),
  quem text check (quem is null or quem in ('agencia', 'cliente', 'ambos')),
  -- {"dias":[1,3]} | {"recorrencia":"semanal"} | {"sobDemanda":true}
  prazo jsonb check (prazo is null or jsonb_typeof(prazo) = 'object'),
  onde text check (onde is null or length(onde) <= 200),
  href text check (href is null or length(href) <= 500),
  dica text check (dica is null or length(dica) <= 1000),
  -- Passo do Guia que o app lê para marcar a tarefa como feita ('' = nenhum).
  passo text check (passo is null or length(passo) <= 10),
  motor text check (motor is null or length(motor) <= 20),
  rapida text check (rapida is null or rapida in ('pula', 'revisa')),
  -- Lista completa das subtarefas: [{"id":"F1.ON.03.c1","texto":"…","href":"…","passo":"P10"}]
  configuracoes jsonb check (
    configuracoes is null
    or (jsonb_typeof(configuracoes) = 'array' and jsonb_array_length(configuracoes) <= 30)
  ),
  ordem numeric not null default extract(epoch from clock_timestamp()),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint plataforma_guia_acoes_custom_completa check (
    not custom
    or (fase is not null and area is not null and titulo is not null and tipo is not null
        and quem is not null and prazo is not null)
  )
);

alter table public.plataforma_guia_acoes enable row level security;
drop policy if exists plataforma_guia_acoes_plataforma on public.plataforma_guia_acoes;
create policy plataforma_guia_acoes_plataforma on public.plataforma_guia_acoes
  using (public.fn_is_platform_admin_full())
  with check (public.fn_is_platform_admin_full());
revoke all on public.plataforma_guia_acoes from anon;
grant select, insert, update, delete on public.plataforma_guia_acoes to authenticated;

notify pgrst, 'reload schema';
