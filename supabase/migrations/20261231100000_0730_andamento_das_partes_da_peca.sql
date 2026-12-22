-- manifest: **Andamento das partes da peça (0730).** `conteudo_pecas.etapas` guarda as marcas de "pronto/feito" do planejamento, do roteiro e da legenda, e `legenda_limite` o máximo de caracteres da legenda daquela peça. Aditiva e idempotente; sem ela as peças abrem, só não salvam essas marcas.

-- 0730 — ANDAMENTO DAS PARTES DA PEÇA E LIMITE DA LEGENDA

alter table public.conteudo_pecas
  add column if not exists etapas jsonb not null default '{}'::jsonb,
  add column if not exists legenda_limite integer;

alter table public.conteudo_pecas drop constraint if exists conteudo_pecas_etapas_check;
alter table public.conteudo_pecas add constraint conteudo_pecas_etapas_check
  check (jsonb_typeof(etapas) = 'object' and pg_column_size(etapas) <= 1000);
alter table public.conteudo_pecas drop constraint if exists conteudo_pecas_legenda_limite_check;
alter table public.conteudo_pecas add constraint conteudo_pecas_legenda_limite_check
  check (legenda_limite is null or legenda_limite between 1 and 10000);

notify pgrst, 'reload schema';
