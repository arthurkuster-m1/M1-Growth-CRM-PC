-- manifest: **IA da agência e estudos, ajustes (0714).** `plataforma_ia_chaves.modelo` (o modelo que a chave usa; vazio = o padrão do provedor), `guia_estudos_ia_uso.com_pesquisa` (a chamada usou a pesquisa na web) e o novo estudo `mercado` (complemento de mercado e nicho, "sugerido pela IA") aceito em `guia_estudos.estudo`. Só colunas e uma restrição; sem função nova, sem trigger.

-- 0714 — MODELO POR CHAVE, PESQUISA NA WEB E COMPLEMENTO DE MERCADO

alter table public.plataforma_ia_chaves
  add column if not exists modelo text check (modelo is null or (length(btrim(modelo)) > 0 and length(modelo) <= 100));

alter table public.guia_estudos_ia_uso
  add column if not exists com_pesquisa boolean not null default false;

alter table public.guia_estudos drop constraint if exists guia_estudos_estudo_check;
alter table public.guia_estudos add constraint guia_estudos_estudo_check
  check (estudo in ('funil', 'persona', 'concorrencia', 'cronograma', 'mercado'));

notify pgrst, 'reload schema';
