-- manifest: **Cliente no lançamento (0742).** `fin_transactions.contact_id` liga uma entrada das Finanças a um cliente do CRM (vazio = entrada sem cliente, como um bônus ou uma devolução). Nas entradas que vêm das vendas o banco preenche sozinho com o cliente da venda; as que já existiam são ligadas aqui.

-- 0742 — O LANÇAMENTO SABE DE QUEM É

alter table public.fin_transactions
  add column if not exists contact_id uuid references public.contacts(id) on delete set null;

create index if not exists fin_transactions_contato_idx
  on public.fin_transactions (organization_id, contact_id) where contact_id is not null;

comment on column public.fin_transactions.contact_id is
  'O cliente do lançamento (opcional). Entrada vinda de venda: sempre o cliente da venda, posto pelo banco.';

-- Venda: o cliente é o da venda (acompanha se ele mudar). Manual: só um contato da mesma empresa.
create or replace function public.fn_fin_contato_do_lancamento() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.origem = 'venda' and new.ref_externa ~ '^venda:[0-9a-f-]{36}'
     and (tg_op = 'INSERT' or new.contact_id is not distinct from old.contact_id) then
    select l.contact_id into new.contact_id
      from public.crm_sale_payments p
      join public.crm_leads l on l.id = p.lead_id and l.organization_id = p.organization_id
     where p.id = substring(new.ref_externa from 7 for 36)::uuid
       and p.organization_id = new.organization_id;
    return new;
  end if;
  if new.contact_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.contact_id is not distinct from old.contact_id then return new; end if;
  if not exists (select 1 from public.contacts
                  where id = new.contact_id and organization_id = new.organization_id) then
    raise exception 'O cliente escolhido não é desta empresa.' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.fn_fin_contato_do_lancamento() from public, anon, authenticated;

drop trigger if exists trg_fin_transactions_contato on public.fin_transactions;
create trigger trg_fin_transactions_contato before insert or update on public.fin_transactions
  for each row execute function public.fn_fin_contato_do_lancamento();

-- As entradas de venda que já existem: tocar a linha basta, o gatilho acima acha o cliente.
update public.fin_transactions set contact_id = contact_id
 where origem = 'venda' and contact_id is null;

notify pgrst, 'reload schema';
