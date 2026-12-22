-- manifest: **Finanças: vendas com categoria, produto e funil.** Tabela `fin_product_category` (categoria de receita de cada produto; só gerente+). A entrada automática de cada parcela passa a vir com a categoria do produto, o produto, o funil e a forma de pagamento na anotação, e se divide quando a venda tem mais de um produto. Reprocessa as vendas que já existem, sem sobrescrever categoria ou anotação mudadas à mão.
--
-- 0721 — FINANÇAS: VENDAS COM CATEGORIA, PRODUTO E FUNIL

create table if not exists public.fin_product_category (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  product_id uuid not null references public.marketing_pages(id) on delete cascade,
  category_id uuid not null references public.fin_categories(id) on delete cascade,
  updated_at timestamptz not null default now(),
  primary key (organization_id, product_id)
);

-- O que o sistema pôs sozinho: se o campo ainda for igual, pode atualizar; se a pessoa mudou, não mexe.
alter table public.fin_transactions
  add column if not exists venda_categoria_auto uuid,
  add column if not exists venda_nota_auto text;

create or replace function public.fn_fin_produto_mesma_empresa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.fin_categories
                  where id = new.category_id and organization_id = new.organization_id and tipo = 'entrada') then
    raise exception 'categoria de receita inválida' using errcode = '23514';
  end if;
  if not exists (select 1 from public.marketing_pages
                  where id = new.product_id and organization_id = new.organization_id) then
    raise exception 'produto de outra empresa' using errcode = '23514';
  end if;
  new.updated_at := now();
  return new;
end $$;
revoke execute on function public.fn_fin_produto_mesma_empresa() from public, anon, authenticated;
drop trigger if exists trg_fin_product_category_empresa on public.fin_product_category;
create trigger trg_fin_product_category_empresa before insert or update on public.fin_product_category
  for each row execute function public.fn_fin_produto_mesma_empresa();

alter table public.fin_product_category enable row level security;
drop policy if exists fin_product_category_select on public.fin_product_category;
create policy fin_product_category_select on public.fin_product_category for select using (
  ((organization_id in (select public.fn_user_org_ids())) and public.fn_role_at_least(organization_id, 'manager'))
  or public.fn_is_platform_admin());
drop policy if exists fin_product_category_write on public.fin_product_category;
create policy fin_product_category_write on public.fin_product_category
  using (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids())) and public.fn_role_at_least(organization_id, 'manager')))
  with check (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids())) and public.fn_role_at_least(organization_id, 'manager')));
revoke all on public.fin_product_category from anon;
grant select, insert, update, delete on public.fin_product_category to authenticated;

-- Uma entrada por parcela; com mais de um produto, uma por produto (valor proporcional, soma exata).
create or replace function public.fn_fin_sincronizar_parcela(p_parcela uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  p record; l record; r record;
  v_base text := 'venda:' || p_parcela::text;
  v_refs text[] := '{}';
  v_ref text; v_conta uuid; v_padrao uuid; v_cat uuid; v_status text; v_data date; v_nota text;
  v_forma text; v_n integer; v_valor bigint;
begin
  select * into p from public.crm_sale_payments where id = p_parcela;
  if not found then
    delete from public.fin_transactions
     where origem = 'venda' and (ref_externa = v_base or ref_externa like v_base || ':%');
    return;
  end if;

  -- Empresa sendo apagada, ou que ainda não abriu as Finanças: nada a fazer.
  if not exists (select 1 from public.organizations where id = p.organization_id)
     or not exists (select 1 from public.fin_accounts where organization_id = p.organization_id) then
    return;
  end if;
  if p.amount_cents is null or p.amount_cents <= 0 then
    delete from public.fin_transactions
     where organization_id = p.organization_id and origem = 'venda'
       and (ref_externa = v_base or ref_externa like v_base || ':%');
    return;
  end if;

  select ld.status as status, ld.payment_method as forma, pl.name as funil,
         coalesce(nullif(btrim(c.display_name), ''), nullif(btrim(c.name), ''), nullif(btrim(c.phone_number), ''), 'Cliente') as cliente
    into l
    from public.crm_leads ld
    left join public.contacts c on c.id = ld.contact_id
    left join public.crm_pipelines pl on pl.id = ld.pipeline_id
   where ld.id = p.lead_id and ld.organization_id = p.organization_id;
  if not found then return; end if;

  v_forma := case
    when coalesce(l.forma, '') = '' then null
    when l.forma = 'pix' then 'PIX'
    when l.forma = 'cartao_credito' then 'Cartão de crédito'
    when l.forma = 'cartao_debito' then 'Cartão de débito'
    when l.forma = 'boleto' then 'Boleto'
    when l.forma = 'transferencia' then 'Transferência'
    when l.forma = 'dinheiro' then 'Dinheiro'
    else coalesce(
      (select s.name from public.payment_fee_settings s
        where s.organization_id = p.organization_id and s.forma = l.forma),
      replace(l.forma, 'outra:', '')) end;

  v_status := case
    when p.status = 'recebida' then 'pago'
    when p.status = 'prevista' and coalesce(l.status, 'open') <> 'lost' then 'pendente'
    else 'cancelado' end;
  v_data := case when p.status = 'recebida' then coalesce(p.paid_on, p.due_on) else p.due_on end;

  select conta_vendas_id into v_conta from public.fin_orcamento_config where organization_id = p.organization_id;
  if v_conta is not null and not exists (
       select 1 from public.fin_accounts where id = v_conta and organization_id = p.organization_id and tipo <> 'cartao') then
    v_conta := null;
  end if;
  if v_conta is null then
    select id into v_conta from public.fin_accounts
     where organization_id = p.organization_id and tipo = 'corrente' and ativa
     order by ordem, created_at limit 1;
  end if;
  if v_conta is null then return; end if;

  select id into v_padrao from public.fin_categories
   where organization_id = p.organization_id and tipo = 'entrada' and nome = 'Vendas' limit 1;
  select count(*) into v_n from public.crm_sale_payments where lead_id = p.lead_id and status <> 'cancelada';

  for r in
    with itens as (
      select product_id, min(product_name) as nome, sum(amount_cents) as valor, min(position) as pos
        from public.crm_sale_items
       where lead_id = p.lead_id and organization_id = p.organization_id
       group by product_id
      union all
      select null::uuid, null::text, 0, 0
       where not exists (select 1 from public.crm_sale_items
                          where lead_id = p.lead_id and organization_id = p.organization_id)
    ), pesos as (
      select product_id, nome, pos,
             case when sum(valor) over () = 0 then 1 else valor end as peso
        from itens
    )
    select product_id, nome, peso, count(*) over () as qtd,
           sum(peso) over () as total,
           sum(peso) over (order by pos, product_id) as acumulado
      from pesos order by pos, product_id
  loop
    v_valor := trunc(p.amount_cents::numeric * r.acumulado / r.total)::bigint
             - trunc(p.amount_cents::numeric * (r.acumulado - r.peso) / r.total)::bigint;
    continue when v_valor <= 0;
    v_ref := case when r.qtd > 1 then v_base || ':' || r.product_id::text else v_base end;
    v_refs := v_refs || v_ref;
    v_cat := coalesce(
      (select m.category_id from public.fin_product_category m
        where m.organization_id = p.organization_id and m.product_id = r.product_id),
      v_padrao);
    v_nota := 'Venda — ' || l.cliente
      || coalesce(' · ' || r.nome, '') || coalesce(' · ' || l.funil, '') || coalesce(' · ' || v_forma, '')
      || case when v_n > 1 then ' · parcela ' || p.number::text || '/' || v_n::text else '' end;

    insert into public.fin_transactions as t
      (organization_id, data, valor_cents, tipo, status, category_id, account_id, nota, origem, ref_externa,
       venda_categoria_auto, venda_nota_auto)
    values
      (p.organization_id, v_data, v_valor, 'entrada', v_status, v_cat, v_conta, v_nota, 'venda', v_ref,
       v_cat, v_nota)
    on conflict (organization_id, ref_externa) where ref_externa is not null
    do update set
      valor_cents = excluded.valor_cents, data = excluded.data, status = excluded.status,
      category_id = case
        when t.category_id is null or t.category_id = coalesce(t.venda_categoria_auto, v_padrao)
        then excluded.category_id else t.category_id end,
      nota = case
        when t.nota is null or t.nota = t.venda_nota_auto or (t.venda_nota_auto is null and t.nota like 'Venda — %')
        then excluded.nota else t.nota end,
      venda_categoria_auto = excluded.venda_categoria_auto,
      venda_nota_auto = excluded.venda_nota_auto;
  end loop;

  -- Sobras (produto tirado da venda, ou a venda passou de um para vários produtos).
  delete from public.fin_transactions
   where organization_id = p.organization_id and origem = 'venda'
     and (ref_externa = v_base or ref_externa like v_base || ':%')
     and not (ref_externa = any (v_refs));
end $$;
revoke execute on function public.fn_fin_sincronizar_parcela(uuid) from public, anon, authenticated;
grant execute on function public.fn_fin_sincronizar_parcela(uuid) to service_role;

create or replace function public.fn_fin_sincronizar_venda(p_lead uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select id from public.crm_sale_payments where lead_id = p_lead order by number loop
    perform public.fn_fin_sincronizar_parcela(r.id);
  end loop;
end $$;
revoke execute on function public.fn_fin_sincronizar_venda(uuid) from public, anon, authenticated;
grant execute on function public.fn_fin_sincronizar_venda(uuid) to service_role;

create or replace function public.fn_fin_trg_parcela() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    delete from public.fin_transactions
     where organization_id = old.organization_id and origem = 'venda'
       and (ref_externa = 'venda:' || old.id::text or ref_externa like 'venda:' || old.id::text || ':%');
    return null;
  end if;
  perform public.fn_fin_sincronizar_parcela(new.id);
  return null;
end $$;
revoke execute on function public.fn_fin_trg_parcela() from public, anon, authenticated;

-- Produto, valor, funil, forma de pagamento ou situação mudaram: as entradas acompanham.
create or replace function public.fn_fin_trg_item_da_venda() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op <> 'INSERT' then perform public.fn_fin_sincronizar_venda(old.lead_id); end if;
  if tg_op <> 'DELETE' and (tg_op = 'INSERT' or new.lead_id is distinct from old.lead_id
       or new.product_id is distinct from old.product_id or new.amount_cents is distinct from old.amount_cents
       or new.product_name is distinct from old.product_name or new.position is distinct from old.position) then
    perform public.fn_fin_sincronizar_venda(new.lead_id);
  end if;
  return null;
end $$;
revoke execute on function public.fn_fin_trg_item_da_venda() from public, anon, authenticated;
drop trigger if exists trg_fin_sync_item on public.crm_sale_items;
create trigger trg_fin_sync_item after insert or update or delete on public.crm_sale_items
  for each row execute function public.fn_fin_trg_item_da_venda();

create or replace function public.fn_fin_trg_lead_status() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status or new.pipeline_id is distinct from old.pipeline_id
     or new.payment_method is distinct from old.payment_method then
    perform public.fn_fin_sincronizar_venda(new.id);
  end if;
  return null;
end $$;
revoke execute on function public.fn_fin_trg_lead_status() from public, anon, authenticated;
drop trigger if exists trg_fin_sync_lead_status on public.crm_leads;
create trigger trg_fin_sync_lead_status after update of status, pipeline_id, payment_method on public.crm_leads
  for each row execute function public.fn_fin_trg_lead_status();

create or replace function public.fn_fin_trg_categoria_do_produto() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_org uuid := case when tg_op = 'DELETE' then old.organization_id else new.organization_id end;
  v_produto uuid := case when tg_op = 'DELETE' then old.product_id else new.product_id end;
begin
  for r in select distinct lead_id from public.crm_sale_items
            where organization_id = v_org and product_id = v_produto loop
    perform public.fn_fin_sincronizar_venda(r.lead_id);
  end loop;
  return null;
end $$;
revoke execute on function public.fn_fin_trg_categoria_do_produto() from public, anon, authenticated;
drop trigger if exists trg_fin_product_category_sync on public.fin_product_category;
create trigger trg_fin_product_category_sync after insert or update or delete on public.fin_product_category
  for each row execute function public.fn_fin_trg_categoria_do_produto();

-- As vendas que já existem ganham produto, funil e forma na anotação (idempotente).
do $$
declare r record;
begin
  for r in select distinct organization_id from public.fin_accounts loop
    perform public.fn_fin_importar_vendas(r.organization_id);
  end loop;
end $$;

notify pgrst, 'reload schema';
