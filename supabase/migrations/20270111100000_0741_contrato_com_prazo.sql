-- manifest: **Contrato com prazo (0741).** `crm_leads.recurrence_months` guarda quantos meses dura o contrato de uma venda recorrente (vazio = sem prazo). A venda gera todas as parcelas do contrato de uma vez e a rotina diária nunca passa desse número.

-- 0741 — VENDA RECORRENTE COM PRAZO: "fechei um contrato de 6 meses"

alter table public.crm_leads
  add column if not exists recurrence_months smallint;

alter table public.crm_leads drop constraint if exists crm_leads_recurrence_months_check;
alter table public.crm_leads add constraint crm_leads_recurrence_months_check
  check (recurrence_months between 1 and 120);

comment on column public.crm_leads.recurrence_months is
  'Venda recorrente: total de parcelas mensais do contrato. Nulo = sem prazo (o sistema mantém recurrence_ahead previstas à frente).';

notify pgrst, 'reload schema';
