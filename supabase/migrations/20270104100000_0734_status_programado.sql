-- manifest: **Status Programado (0734).** As peças ganham o status `programado` (agendada na própria rede, esperando a hora de sair). Só alarga a lista aceita em `conteudo_pecas.status`; não mexe em dado. Idempotente; sem ela só não dá para marcar Programado.

-- 0734 — STATUS PROGRAMADO

alter table public.conteudo_pecas drop constraint if exists conteudo_pecas_status_check;
alter table public.conteudo_pecas add constraint conteudo_pecas_status_check check (status in
  ('ideia', 'rascunho', 'em_revisao', 'ajuste_pedido', 'aprovado', 'programado', 'no_ar', 'pausado', 'validado'));

notify pgrst, 'reload schema';
