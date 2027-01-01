-- manifest: **Cronograma ligado ao Guia e às Tarefas (0754).** `marketing_cronograma_itens.guia_acao_id` diz de qual ação do Guia a linha veio e `task_id` qual é a tarefa dela em Tarefas (a mesma, sem cópia: apagar a tarefa só solta a linha). `marketing_cronograma_metas.guia_meta` liga a meta a um número do Guia (faturamento, vendas, contatos, investimento, custo por contato); `alvo_manual` = a pessoa trocou o valor do Guia à mão; `oculta` = tirou a meta da tela. Não muda nenhuma linha que já existe. Idempotente.

-- 0754 — CRONOGRAMA LIGADO AO GUIA E ÀS TAREFAS
alter table public.marketing_cronograma_itens
  add column if not exists guia_acao_id text,
  add column if not exists task_id uuid references public.crm_tasks(id) on delete set null;

alter table public.marketing_cronograma_itens
  drop constraint if exists marketing_cronograma_itens_guia_acao_check;
alter table public.marketing_cronograma_itens
  add constraint marketing_cronograma_itens_guia_acao_check
  check (guia_acao_id is null or guia_acao_id ~ '^F[123]\.[A-Z]{2}\.[0-9]{2}$');

-- Uma ação do Guia aparece uma vez só no cronograma de cada empresa.
create unique index if not exists marketing_cronograma_itens_guia_idx
  on public.marketing_cronograma_itens (organization_id, guia_acao_id)
  where guia_acao_id is not null;
create index if not exists marketing_cronograma_itens_task_idx
  on public.marketing_cronograma_itens (task_id) where task_id is not null;

alter table public.marketing_cronograma_metas
  add column if not exists guia_meta text,
  add column if not exists alvo_manual boolean not null default false,
  add column if not exists oculta boolean not null default false;

alter table public.marketing_cronograma_metas
  drop constraint if exists marketing_cronograma_metas_guia_check;
alter table public.marketing_cronograma_metas
  add constraint marketing_cronograma_metas_guia_check
  check (guia_meta is null
    or guia_meta in ('faturamento', 'vendas', 'leads', 'investido', 'cpl'));

create unique index if not exists marketing_cronograma_metas_guia_idx
  on public.marketing_cronograma_metas (organization_id, guia_meta)
  where guia_meta is not null;

comment on column public.marketing_cronograma_itens.guia_acao_id is
  'A ação do Guia de onde a linha veio (F1.ON.01, F2.CA.06). Nula = criada à mão.';
comment on column public.marketing_cronograma_itens.task_id is
  'A tarefa desta linha em Tarefas: título, situação e datas são lidos dela. A leitura sempre filtra a empresa.';
comment on column public.marketing_cronograma_metas.guia_meta is
  'O número do Guia que dá o alvo desta meta. Nula = criada à mão.';

notify pgrst, 'reload schema';
