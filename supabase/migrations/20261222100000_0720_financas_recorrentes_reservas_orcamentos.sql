-- manifest: **Finanças: recorrentes, reservas, orçamento por categoria e plano de renda (0720).** Traz do app da Família Kuster o que veio depois da 0700: grupo de categorias com tipo (entradas ou saídas); lançamentos recorrentes (`fin_recurring`, que viram previstos); orçamento por categoria mês a mês e o modo anual/mensal (`fin_orcamento_categoria_mes`, `fin_orcamento_categoria_ano`); reservas de gasto que se consomem sozinhas (`fin_reservas` + `fn_fin_reservas_sincronizar`, recalculadas por comando sem nunca impedir a gravação); plano de renda (`fin_income_plan`); patrimônio mensal com os previstos (nova assinatura, a antiga continua). RLS igual à da 0700: só gerente ou acima. Aditiva e idempotente.

-- 0720 — FINANÇAS: RECORRENTES, RESERVAS, ORÇAMENTO POR CATEGORIA, PLANO DE RENDA

-- ── 1. Grupo de categorias com tipo (entradas ou saídas) ────────────────────────────────────────
do $$
begin
  if not exists (select 1 from information_schema.columns
                  where table_schema = 'public' and table_name = 'fin_category_groups' and column_name = 'tipo') then
    alter table public.fin_category_groups
      add column tipo text not null default 'saida' check (tipo in ('entrada', 'saida'));
    -- só na criação da coluna: grupo que só tem categoria de entrada vira grupo de entrada
    update public.fin_category_groups g set tipo = 'entrada'
     where not g.sistema
       and exists (select 1 from public.fin_categories c where c.group_id = g.id)
       and not exists (select 1 from public.fin_categories c where c.group_id = g.id and c.tipo <> 'entrada');
  end if;
end $$;

-- ── 2. Recorrentes: configura uma vez e o CRM cria os previstos de cada mês ──────────────────────
create table if not exists public.fin_recurring (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  descricao text not null check (length(btrim(descricao)) > 0),
  valor_cents bigint not null check (valor_cents > 0),
  tipo text not null check (tipo in ('entrada', 'saida')),
  category_id uuid references public.fin_categories(id) on delete restrict,
  account_id uuid references public.fin_accounts(id) on delete restrict,
  dia_do_mes smallint not null check (dia_do_mes between 1 and 31),
  ativo boolean not null default true,
  inicio_mes date not null check (extract(day from inicio_mes) = 1),
  -- último mês (dia 1) já criado: só se criam os meses depois dele
  gerado_ate date check (gerado_ate is null or extract(day from gerado_ate) = 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists fin_recurring_org_idx on public.fin_recurring (organization_id, descricao);

-- ── 3. Orçamento por categoria: mês a mês, e como o ano foi definido ─────────────────────────────
create table if not exists public.fin_orcamento_categoria_mes (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  category_id uuid not null references public.fin_categories(id) on delete cascade,
  mes date not null check (extract(day from mes) = 1),
  valor_cents bigint not null check (valor_cents > 0),
  primary key (category_id, mes)
);
create index if not exists fin_orcamento_categoria_mes_org_idx
  on public.fin_orcamento_categoria_mes (organization_id, mes);

-- "anual" = total fixo dividido pelos meses (ajustar um mês redistribui nos outros);
-- "mensal" = valor por mês. `fixos` = meses (1 a 12) ajustados à mão no modo anual.
create table if not exists public.fin_orcamento_categoria_ano (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  category_id uuid not null references public.fin_categories(id) on delete cascade,
  ano integer not null check (ano between 2000 and 2100),
  modo text not null check (modo in ('anual', 'mensal')),
  total_cents bigint not null default 0 check (total_cents >= 0),
  fixos integer[] not null default '{}',
  primary key (category_id, ano)
);
create index if not exists fin_orcamento_categoria_ano_org_idx
  on public.fin_orcamento_categoria_ano (organization_id, ano);

-- ── 4. Reservas de gasto: um previsto por mês que se consome conforme os gastos reais ────────────
create table if not exists public.fin_reservas (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  nome text not null check (length(btrim(nome)) > 0),
  valor_cents bigint not null check (valor_cents > 0),
  -- onde o previsto aparece no mês
  category_id uuid references public.fin_categories(id) on delete cascade,
  -- só gastos desta conta abatem (vazio = qualquer conta)
  account_id uuid references public.fin_accounts(id) on delete cascade,
  -- só gastos destas categorias abatem (vazio = qualquer categoria)
  categorias_abatem uuid[] not null default '{}',
  ativa boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists fin_reservas_org_idx on public.fin_reservas (organization_id);

-- ── 5. Plano de renda: linhas de renda provável para chegar na meta do mês ───────────────────────
create table if not exists public.fin_income_plan (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  nome text not null check (length(btrim(nome)) > 0),
  valor_cents bigint not null check (valor_cents >= 0),
  status text not null default 'manter' check (status in ('manter', 'adicionar')),
  ordem integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists fin_income_plan_org_idx on public.fin_income_plan (organization_id, ordem);

-- ── 6. O lançamento sabe de onde nasceu (recorrente ou reserva) ──────────────────────────────────
alter table public.fin_transactions
  add column if not exists recurring_id uuid references public.fin_recurring(id) on delete set null,
  add column if not exists recurring_mes date,
  add column if not exists reserva_id uuid references public.fin_reservas(id) on delete cascade,
  add column if not exists reserva_mes date;
-- dois aparelhos nunca criam o mesmo mês duas vezes
create unique index if not exists fin_transactions_recurring_uk
  on public.fin_transactions (recurring_id, recurring_mes);
create unique index if not exists fin_transactions_reserva_uk
  on public.fin_transactions (reserva_id, reserva_mes) where reserva_id is not null;

-- ── 7. Coerência de empresa: categoria, conta, recorrente e reserva são da mesma empresa ─────────
create or replace function public.fn_fin_mesma_empresa() returns trigger
language plpgsql set search_path = '' as $$
declare j jsonb := to_jsonb(new);
begin
  if j ->> 'category_id' is not null and not exists (
    select 1 from public.fin_categories where id = (j ->> 'category_id')::uuid and organization_id = new.organization_id) then
    raise exception 'finanças: a categoria não é desta empresa' using errcode = '23514';
  end if;
  if j ->> 'account_id' is not null and not exists (
    select 1 from public.fin_accounts where id = (j ->> 'account_id')::uuid and organization_id = new.organization_id) then
    raise exception 'finanças: a conta não é desta empresa' using errcode = '23514';
  end if;
  if j ->> 'recurring_id' is not null and not exists (
    select 1 from public.fin_recurring where id = (j ->> 'recurring_id')::uuid and organization_id = new.organization_id) then
    raise exception 'finanças: o recorrente não é desta empresa' using errcode = '23514';
  end if;
  if j ->> 'reserva_id' is not null and not exists (
    select 1 from public.fin_reservas where id = (j ->> 'reserva_id')::uuid and organization_id = new.organization_id) then
    raise exception 'finanças: a reserva não é desta empresa' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.fn_fin_mesma_empresa() from public, anon, authenticated;

do $$
declare t text;
begin
  foreach t in array array['fin_recurring', 'fin_reservas', 'fin_orcamento_categoria_mes', 'fin_orcamento_categoria_ano'] loop
    execute format('drop trigger if exists %I on public.%I', 'trg_' || t || '_empresa', t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function public.fn_fin_mesma_empresa()',
                   'trg_' || t || '_empresa', t);
  end loop;
  foreach t in array array['fin_recurring', 'fin_reservas'] loop
    execute format('drop trigger if exists %I on public.%I', 'trg_' || t || '_updated_at', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.fn_set_updated_at()',
                   'trg_' || t || '_updated_at', t);
  end loop;
end $$;
drop trigger if exists trg_fin_transactions_vinculo on public.fin_transactions;
create trigger trg_fin_transactions_vinculo
  before insert or update of recurring_id, reserva_id on public.fin_transactions
  for each row when (new.recurring_id is not null or new.reserva_id is not null)
  execute function public.fn_fin_mesma_empresa();

-- ── 8. RLS: só gerente ou acima (e a plataforma), como na 0700 ───────────────────────────────────
do $$
declare t text;
begin
  foreach t in array array[
    'fin_recurring', 'fin_orcamento_categoria_mes', 'fin_orcamento_categoria_ano', 'fin_reservas', 'fin_income_plan'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format($p$create policy %I on public.%I for select using (
      ((organization_id in (select public.fn_user_org_ids()))
       and public.fn_role_at_least(organization_id, 'manager'))
      or public.fn_is_platform_admin())$p$, t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format($p$create policy %I on public.%I
      using (public.fn_is_platform_admin_full()
        or ((organization_id in (select public.fn_user_org_ids()))
            and public.fn_role_at_least(organization_id, 'manager')))
      with check (public.fn_is_platform_admin_full()
        or ((organization_id in (select public.fn_user_org_ids()))
            and public.fn_role_at_least(organization_id, 'manager')))$p$, t || '_write', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ── 9. As reservas se recalculam (mês atual + 12) ────────────────────────────────────────────────
-- previsto do mês = reserva − gasto real que casa com a conta e/ou as categorias que abatem.
-- O que sobrou de mês que acabou some. Cancelar o previsto pula aquele mês; pago fica como está.
create or replace function public.fn_fin_reservas_sincronizar(p_org uuid) returns void
language plpgsql security invoker set search_path = public as $$
declare
  r record; x record; resta bigint; ex record; cartao boolean; nota_previsto text;
  mes_ini date := date_trunc('month', (now() at time zone 'America/Sao_Paulo'))::date;
begin
  -- as gravações feitas aqui dentro não disparam uma nova rodada
  if coalesce(current_setting('fin.reservas_sync', true), '') = '1' then return; end if;
  perform set_config('fin.reservas_sync', '1', true);

  delete from public.fin_transactions
   where organization_id = p_org and reserva_id is not null and status = 'pendente' and reserva_mes < mes_ini;
  delete from public.fin_transactions t using public.fin_reservas rr
   where t.organization_id = p_org and t.reserva_id = rr.id and not rr.ativa and t.status = 'pendente';

  for r in select * from public.fin_reservas where organization_id = p_org and ativa loop
    cartao := exists (select 1 from public.fin_accounts where id = r.account_id and tipo = 'cartao');
    nota_previsto := r.nome || ' · reserva';
    for x in
      select m.mes, coalesce(g.gasto, 0) as gasto
        from (select (mes_ini + (n * interval '1 month'))::date as mes from generate_series(0, 12) n) m
        left join (
          -- gasto de cartão conta no mês da fatura; o das outras contas, no mês da data
          select date_trunc('month', case when a.tipo = 'cartao' and t.fatura_mes is not null then t.fatura_mes else t.data end)::date as mes,
                 sum(t.valor_cents) as gasto
            from public.fin_transactions t
            left join public.fin_accounts a on a.id = t.account_id
           where t.organization_id = p_org and t.reserva_id is null and t.tipo = 'saida' and t.status in ('pago', 'pendente')
             and (t.data >= mes_ini or t.fatura_mes >= mes_ini)
             and (cardinality(r.categorias_abatem) = 0 or t.category_id = any(r.categorias_abatem))
             and (r.account_id is null or t.account_id = r.account_id)
           group by 1
        ) g on g.mes = m.mes
    loop
      resta := greatest(r.valor_cents - x.gasto, 0);
      select id, status into ex from public.fin_transactions where reserva_id = r.id and reserva_mes = x.mes;
      if not found then
        if resta > 0 then
          insert into public.fin_transactions
            (organization_id, data, valor_cents, tipo, status, nota, category_id, account_id, fatura_mes, reserva_id, reserva_mes)
          values (p_org, (x.mes + interval '1 month - 1 day')::date, resta, 'saida', 'pendente', nota_previsto,
                  r.category_id, r.account_id, case when cartao then x.mes end, r.id, x.mes);
        end if;
      elsif ex.status = 'pendente' then
        if resta = 0 then
          delete from public.fin_transactions where id = ex.id;
        else
          update public.fin_transactions
             set valor_cents = resta, nota = nota_previsto, category_id = r.category_id, account_id = r.account_id,
                 fatura_mes = case when cartao then x.mes end
           where id = ex.id
             and (valor_cents <> resta or nota is distinct from nota_previsto
                  or category_id is distinct from r.category_id or account_id is distinct from r.account_id
                  or fatura_mes is distinct from (case when cartao then x.mes end));
        end if;
      end if;
    end loop;
  end loop;
  perform set_config('fin.reservas_sync', '0', true);
end $$;
revoke execute on function public.fn_fin_reservas_sincronizar(uuid) from public, anon;
grant execute on function public.fn_fin_reservas_sincronizar(uuid) to authenticated, service_role;

-- A cada gravação de lançamentos (uma vez por comando), só as empresas daquele comando que têm reserva
-- ativa. Qualquer falha aqui é engolida: a reserva nunca impede um lançamento de ser gravado.
create or replace function public.fn_fin_reservas_ao_gravar() returns trigger
language plpgsql security invoker set search_path = public as $$
declare o uuid;
begin
  if pg_trigger_depth() > 1 then return null; end if;
  begin
    for o in select distinct l.organization_id from linhas l
              where exists (select 1 from public.fin_reservas r where r.organization_id = l.organization_id and r.ativa) loop
      perform public.fn_fin_reservas_sincronizar(o);
    end loop;
  exception when others then
    raise warning 'fn_fin_reservas_ao_gravar: %', sqlerrm;
  end;
  return null;
end $$;
revoke execute on function public.fn_fin_reservas_ao_gravar() from public, anon, authenticated;

drop trigger if exists trg_fin_transactions_reservas_ins on public.fin_transactions;
create trigger trg_fin_transactions_reservas_ins after insert on public.fin_transactions
  referencing new table as linhas for each statement execute function public.fn_fin_reservas_ao_gravar();
drop trigger if exists trg_fin_transactions_reservas_upd on public.fin_transactions;
create trigger trg_fin_transactions_reservas_upd after update on public.fin_transactions
  referencing new table as linhas for each statement execute function public.fn_fin_reservas_ao_gravar();
drop trigger if exists trg_fin_transactions_reservas_del on public.fin_transactions;
create trigger trg_fin_transactions_reservas_del after delete on public.fin_transactions
  referencing old table as linhas for each statement execute function public.fn_fin_reservas_ao_gravar();

-- ── 10. Patrimônio no fim de cada mês, somando (ou não) os previstos ─────────────────────────────
-- Assinatura NOVA, sem valores padrão: a de três argumentos (0700) continua valendo e as duas nunca se confundem.
create or replace function public.fin_patrimonio_mensal(p_org uuid, p_ate date, p_meses integer, p_previstos boolean)
returns table (mes date, contas_cents bigint, cartoes_cents bigint)
language sql stable security invoker set search_path = public as $$
  select m.mes,
         coalesce(sum(s.saldo_cents) filter (where a.tipo <> 'cartao'), 0)::bigint,
         coalesce(sum(s.saldo_cents) filter (where a.tipo = 'cartao'), 0)::bigint
    from (select (date_trunc('month', p_ate)::date - (g * interval '1 month'))::date as mes
            from generate_series(0, greatest(p_meses, 1) - 1) g) m
   cross join lateral public.fin_saldos_na_data(p_org, (m.mes + interval '1 month')::date, p_previstos) s
    join public.fin_accounts a on a.id = s.account_id
   group by m.mes
   order by m.mes;
$$;
revoke execute on function public.fin_patrimonio_mensal(uuid, date, integer, boolean) from public, anon;
grant execute on function public.fin_patrimonio_mensal(uuid, date, integer, boolean) to authenticated, service_role;

-- ── 11. A semente passa a criar "Receitas" como grupo de entradas ───────────────────────────────
create or replace function public.fn_fin_semear(p_org uuid) returns void
language plpgsql security definer set search_path = public as $$
declare g_receitas uuid; g_marketing uuid; g_operacao uuid; g_pessoas uuid; g_impostos uuid; g_sistema uuid;
begin
  if not exists (select 1 from public.organizations where id = p_org) then
    raise exception 'fn_fin_semear: empresa inexistente' using errcode = '22023';
  end if;

  insert into public.fin_accounts (organization_id, nome, tipo, ordem)
  select p_org, 'Conta principal', 'corrente', 10
   where not exists (select 1 from public.fin_accounts where organization_id = p_org);

  insert into public.fin_category_groups (organization_id, nome, ordem, sistema, tipo) values
    (p_org, 'Receitas', 10, false, 'entrada'), (p_org, 'Marketing', 20, false, 'saida'), (p_org, 'Operação', 30, false, 'saida'),
    (p_org, 'Pessoas', 40, false, 'saida'), (p_org, 'Impostos e taxas', 50, false, 'saida'), (p_org, 'Sistema', 1000, true, 'saida')
  on conflict (organization_id, lower(btrim(nome))) do nothing;

  select id into g_receitas from public.fin_category_groups where organization_id = p_org and lower(nome) = 'receitas';
  select id into g_marketing from public.fin_category_groups where organization_id = p_org and lower(nome) = 'marketing';
  select id into g_operacao from public.fin_category_groups where organization_id = p_org and lower(nome) = 'operação';
  select id into g_pessoas from public.fin_category_groups where organization_id = p_org and lower(nome) = 'pessoas';
  select id into g_impostos from public.fin_category_groups where organization_id = p_org and lower(nome) = 'impostos e taxas';
  select id into g_sistema from public.fin_category_groups where organization_id = p_org and lower(nome) = 'sistema';

  insert into public.fin_categories (organization_id, nome, group_id, tipo, ordem, cor, sistema) values
    (p_org, 'Vendas', g_receitas, 'entrada', 10, 6, true),
    (p_org, 'Outras receitas', g_receitas, 'entrada', 20, 7, false),
    (p_org, 'Tráfego pago', g_marketing, 'saida', 10, 1, false),
    (p_org, 'Ferramentas e software', g_operacao, 'saida', 20, 2, false),
    (p_org, 'Aluguel e contas', g_operacao, 'saida', 30, 3, false),
    (p_org, 'Salários e pró-labore', g_pessoas, 'saida', 40, 4, false),
    (p_org, 'Comissões', g_pessoas, 'saida', 50, 5, false),
    (p_org, 'Impostos', g_impostos, 'saida', 60, 8, false),
    (p_org, 'Taxas de pagamento', g_impostos, 'saida', 70, 9, false),
    (p_org, 'Rendimentos', g_sistema, 'entrada', 900, null, true),
    (p_org, 'Ajuste de saldo', g_sistema, 'entrada', 910, null, true),
    (p_org, 'Ajuste de saldo', g_sistema, 'saida', 920, null, true)
  on conflict (organization_id, tipo, nome) do nothing;

  insert into public.fin_orcamento_config (organization_id) values (p_org)
  on conflict (organization_id) do nothing;

  perform public.fn_fin_importar_vendas(p_org);
end $$;
revoke execute on function public.fn_fin_semear(uuid) from public, anon, authenticated;
grant execute on function public.fn_fin_semear(uuid) to service_role;

notify pgrst, 'reload schema';
