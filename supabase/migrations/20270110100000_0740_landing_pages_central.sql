-- manifest: **Landing pages, a central da empresa (0740).** `landing_pages` é a ficha única de cada página (nome, código, link, situação, estrutura, anotações, prompts e dados técnicos), com ou sem campanha. `demand_campaign_landing_pages.landing_page_id` liga a LP da campanha à ficha, e o banco faz isso sozinho pelo LINK (sem `www.`, parâmetros nem barra final): link que já existe é ligado, link novo ganha ficha. `fn_lp_resultados` soma leads, vendas, dinheiro recebido e anúncios de cada página em todas as campanhas. RLS: só gerente ou acima (a agência). Aditiva e idempotente; as LPs já cadastradas nas campanhas ganham ficha aqui, e sem ela as campanhas seguem iguais e só a central não abre.

-- 0740 — LANDING PAGES: A CENTRAL DA EMPRESA

-- O link que identifica a página: a mesma regra de `chaveDoLink` (lib/marketing/landing-pages.ts).
create or replace function public.fn_lp_chave_do_link(p_url text)
returns text language sql immutable set search_path to 'pg_catalog' as $$
  select case
    when btrim(coalesce(p_url, '')) ~* '^https?://' then
      regexp_replace(
        regexp_replace(
          regexp_replace(
            regexp_replace(lower(btrim(p_url)), '^https?://([^/?#@]*@)?(www\.)?', ''),
            '[?#].*$', ''),
          '^([^/:]*):[0-9]+', '\1'),
        '/+$', '')
    else lower(btrim(coalesce(p_url, '')))
  end
$$;
revoke all on function public.fn_lp_chave_do_link(text) from public, anon;
grant execute on function public.fn_lp_chave_do_link(text) to authenticated, service_role;

create table if not exists public.landing_pages (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  -- o código que a agência usa para falar da página ("LP-001"); sem um, o banco dá o próximo
  code text not null default '',
  url text not null default '',
  link_key text not null generated always as (public.fn_lp_chave_do_link(url)) stored,
  status text not null default 'ideia',
  objetivo text not null default '',
  -- as seções da página, na ordem em que aparecem
  estrutura jsonb not null default '[]'::jsonb,
  -- o documento do editor de Anotações
  anotacoes jsonb not null default '[]'::jsonb,
  prompts jsonb not null default '[]'::jsonb,
  -- repositório, projeto, destino dos leads e o que já foi conferido antes de publicar
  tecnico jsonb not null default '{}'::jsonb,
  position numeric not null default extract(epoch from clock_timestamp()),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint landing_pages_name_check check (length(btrim(name)) between 1 and 160),
  constraint landing_pages_status_check
    check (status in ('ideia', 'construcao', 'no_ar', 'pausada', 'encerrada')),
  constraint landing_pages_textos_check
    check (length(code) <= 40 and length(url) <= 1000 and length(objetivo) <= 4000),
  constraint landing_pages_estrutura_check
    check (jsonb_typeof(estrutura) = 'array' and pg_column_size(estrutura) <= 400000),
  constraint landing_pages_anotacoes_check
    check (jsonb_typeof(anotacoes) = 'array' and pg_column_size(anotacoes) <= 2000000),
  constraint landing_pages_prompts_check
    check (jsonb_typeof(prompts) = 'array' and pg_column_size(prompts) <= 2000000),
  constraint landing_pages_tecnico_check
    check (jsonb_typeof(tecnico) = 'object' and pg_column_size(tecnico) <= 40000)
);

create unique index if not exists landing_pages_org_id_uniq
  on public.landing_pages (organization_id, id);
-- um link = uma ficha; um código = uma ficha
create unique index if not exists landing_pages_org_link_uniq
  on public.landing_pages (organization_id, link_key) where link_key <> '';
create unique index if not exists landing_pages_org_code_uniq
  on public.landing_pages (organization_id, lower(code)) where code <> '';

alter table public.landing_pages enable row level security;
drop policy if exists landing_pages_select on public.landing_pages;
create policy landing_pages_select on public.landing_pages for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (organization_id in (select public.fn_user_org_ids())
        and public.fn_role_at_least(organization_id, 'manager'))
  );
drop policy if exists landing_pages_write on public.landing_pages;
create policy landing_pages_write on public.landing_pages for all to authenticated
  using (
    public.fn_is_platform_admin_full()
    or (organization_id in (select public.fn_user_org_ids())
        and public.fn_role_at_least(organization_id, 'manager'))
  )
  with check (
    public.fn_is_platform_admin_full()
    or (organization_id in (select public.fn_user_org_ids())
        and public.fn_role_at_least(organization_id, 'manager'))
  );
revoke all on public.landing_pages from anon;
grant select, insert, update, delete on public.landing_pages to authenticated, service_role;

-- O suporte em modo somente leitura não escreve nem pelo acesso direto (as três travas da 0274).
drop policy if exists support_write_insert on public.landing_pages;
create policy support_write_insert on public.landing_pages as restrictive for insert to authenticated
  with check (public.fn_support_write_allowed(organization_id));
drop policy if exists support_write_update on public.landing_pages;
create policy support_write_update on public.landing_pages as restrictive for update to authenticated
  using (public.fn_support_write_allowed(organization_id))
  with check (public.fn_support_write_allowed(organization_id));
drop policy if exists support_write_delete on public.landing_pages;
create policy support_write_delete on public.landing_pages as restrictive for delete to authenticated
  using (public.fn_support_write_allowed(organization_id));

drop trigger if exists trg_landing_pages_updated_at on public.landing_pages;
create trigger trg_landing_pages_updated_at before update on public.landing_pages
  for each row execute function public.fn_set_updated_at();

-- Sem código, a página nova recebe o próximo "LP-000" da empresa.
create or replace function public.fn_lp_codigo_automatico()
returns trigger language plpgsql set search_path to 'public', 'pg_temp' as $$
declare v_proximo integer;
begin
  if btrim(new.code) <> '' then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('landing_pages:' || new.organization_id::text, 0));
  select coalesce(max(substring(code from '^[Ll][Pp]-([0-9]{1,6})$')::integer), 0) + 1 into v_proximo
    from public.landing_pages where organization_id = new.organization_id;
  new.code := 'LP-' || lpad(v_proximo::text, greatest(3, length(v_proximo::text)), '0');
  return new;
end;
$$;
revoke all on function public.fn_lp_codigo_automatico() from public, anon, authenticated;
drop trigger if exists trg_landing_pages_codigo on public.landing_pages;
create trigger trg_landing_pages_codigo before insert on public.landing_pages
  for each row execute function public.fn_lp_codigo_automatico();

-- ── A ligação com as campanhas ──────────────────────────────────────────────────────────────────
alter table public.demand_campaign_landing_pages add column if not exists landing_page_id uuid;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'demand_campaign_lps_landing_page_fk') then
    alter table public.demand_campaign_landing_pages
      add constraint demand_campaign_lps_landing_page_fk
      foreign key (organization_id, landing_page_id)
      references public.landing_pages (organization_id, id) on delete set null (landing_page_id);
  end if;
end $$;
create index if not exists demand_campaign_lps_landing_page_idx
  on public.demand_campaign_landing_pages (organization_id, landing_page_id)
  where landing_page_id is not null;

-- O LINK manda: já existe ficha com ele, liga; não existe, a ficha nasce.
create or replace function public.fn_lp_da_campanha_liga()
returns trigger language plpgsql set search_path to 'public', 'pg_temp' as $$
declare
  v_chave text;
  v_ficha uuid;
begin
  -- Escolheu uma ficha pronta sem repetir o link: o link é o da ficha.
  if new.landing_page_id is not null and btrim(new.url) = '' then
    select coalesce(nullif(p.url, ''), new.url) into new.url from public.landing_pages p
     where p.organization_id = new.organization_id and p.id = new.landing_page_id;
    new.url := coalesce(new.url, '');
  end if;
  v_chave := public.fn_lp_chave_do_link(new.url);
  if v_chave = '' then return new; end if;

  select p.id into v_ficha from public.landing_pages p
   where p.organization_id = new.organization_id and p.link_key = v_chave;
  if v_ficha is null and new.landing_page_id is not null then
    -- O link mudou: se a ficha é só desta campanha (ou ainda não tinha link), ela acompanha.
    select p.id into v_ficha from public.landing_pages p
     where p.organization_id = new.organization_id and p.id = new.landing_page_id
       and (p.url = '' or not exists (
         select 1 from public.demand_campaign_landing_pages o
          where o.organization_id = new.organization_id and o.landing_page_id = p.id and o.id <> new.id));
  end if;
  if v_ficha is null then
    insert into public.landing_pages (organization_id, name, url, status, created_by)
    values (new.organization_id, new.name, new.url,
      case new.status when 'pausado' then 'pausada' when 'encerrado' then 'encerrada' else 'no_ar' end,
      new.created_by)
    on conflict (organization_id, link_key) where link_key <> '' do nothing
    returning id into v_ficha;
    if v_ficha is null then
      select p.id into v_ficha from public.landing_pages p
       where p.organization_id = new.organization_id and p.link_key = v_chave;
    end if;
  end if;
  new.landing_page_id := v_ficha;
  return new;
end;
$$;
revoke all on function public.fn_lp_da_campanha_liga() from public, anon, authenticated;
-- "of url" de propósito: apagar a ficha ou a empresa mexe só em `landing_page_id` e não religa nada.
drop trigger if exists trg_demand_campaign_lps_liga on public.demand_campaign_landing_pages;
create trigger trg_demand_campaign_lps_liga
  before insert or update of url on public.demand_campaign_landing_pages
  for each row execute function public.fn_lp_da_campanha_liga();

-- O link novo da campanha chega à ficha que ficou com ela.
create or replace function public.fn_lp_da_campanha_leva_o_link()
returns trigger language plpgsql set search_path to 'public', 'pg_temp' as $$
begin
  update public.landing_pages p set url = new.url
   where p.organization_id = new.organization_id and p.id = new.landing_page_id
     and p.link_key <> public.fn_lp_chave_do_link(new.url);
  return null;
end;
$$;
revoke all on function public.fn_lp_da_campanha_leva_o_link() from public, anon, authenticated;
drop trigger if exists trg_demand_campaign_lps_leva_o_link on public.demand_campaign_landing_pages;
create trigger trg_demand_campaign_lps_leva_o_link
  after insert or update of url on public.demand_campaign_landing_pages
  for each row when (new.landing_page_id is not null and new.url <> '')
  execute function public.fn_lp_da_campanha_leva_o_link();

-- E o link novo da ficha chega às campanhas que usam a página: é por ele que o lead é reconhecido.
create or replace function public.fn_lp_leva_o_link_as_campanhas()
returns trigger language plpgsql set search_path to 'public', 'pg_temp' as $$
begin
  if new.link_key = '' then return null; end if;
  if tg_op = 'UPDATE' and new.link_key <> old.link_key then
    update public.demand_campaign_landing_pages c set url = new.url
     where c.organization_id = new.organization_id and c.landing_page_id = new.id
       and public.fn_lp_chave_do_link(c.url) in ('', old.link_key);
  end if;
  -- Página que perdeu a ficha (apagada) volta a ter uma quando o mesmo link é cadastrado.
  update public.demand_campaign_landing_pages c set landing_page_id = new.id
   where c.organization_id = new.organization_id and c.landing_page_id is null
     and c.url <> '' and public.fn_lp_chave_do_link(c.url) = new.link_key;
  return null;
end;
$$;
revoke all on function public.fn_lp_leva_o_link_as_campanhas() from public, anon, authenticated;
drop trigger if exists trg_landing_pages_leva_o_link on public.landing_pages;
create trigger trg_landing_pages_leva_o_link
  after insert or update of url on public.landing_pages
  for each row execute function public.fn_lp_leva_o_link_as_campanhas();

-- As LPs que já estão nas campanhas ganham ficha (a mais antiga de cada link dá o nome).
insert into public.landing_pages (organization_id, name, url, status, created_by, created_at)
select u.organization_id, u.name, u.url,
       case u.status when 'pausado' then 'pausada' when 'encerrado' then 'encerrada' else 'no_ar' end,
       u.created_by, u.created_at
  from (
    select distinct on (c.organization_id, public.fn_lp_chave_do_link(c.url)) c.*
      from public.demand_campaign_landing_pages c
     where c.landing_page_id is null and btrim(c.url) <> ''
     order by c.organization_id, public.fn_lp_chave_do_link(c.url), (c.status = 'ativo') desc, c.created_at
  ) u
 order by u.organization_id, u.created_at
on conflict (organization_id, link_key) where link_key <> '' do nothing;
update public.demand_campaign_landing_pages c set landing_page_id = p.id
  from public.landing_pages p
 where c.landing_page_id is null and btrim(c.url) <> ''
   and p.organization_id = c.organization_id and p.link_key = public.fn_lp_chave_do_link(c.url);

-- ── Os resultados de cada página ────────────────────────────────────────────────────────────────
-- Uma linha por campanha e uma com `campaign_id` nulo (o total, sem contar a mesma pessoa duas
-- vezes). Mesmas regras das telas de campanha: lead = pessoa, da campanha dona do funil; venda =
-- oportunidade com dinheiro já recebido; anúncio = criativo cujo destino é o link da página.
-- Investido nulo = não há número de anúncio para o período.
create or replace function public.fn_lp_resultados(
  p_org uuid, p_de date default null, p_ate date default null, p_lp uuid default null
) returns table(
  landing_page_id uuid, campaign_id uuid, leads integer, mql integer, desqualificados integer,
  vendas integer, recebido_cents bigint, investido numeric, impressoes bigint, cliques bigint,
  visitas bigint
)
language sql stable set search_path to 'public', 'pg_temp' as $$
  with fuso as (
    select coalesce(nullif(o.timezone, ''), 'America/Sao_Paulo') as tz
      from public.organizations o where o.id = p_org
  ),
  usos as (
    select u.id, u.campaign_id, u.landing_page_id
      from public.demand_campaign_landing_pages u
     where u.organization_id = p_org and u.landing_page_id is not null
       and (p_lp is null or u.landing_page_id = p_lp)
  ),
  oportunidades as (
    select u.landing_page_id as lp, u.campaign_id as campanha, l.id,
           coalesce(l.contact_id, l.id) as pessoa,
           (l.created_at at time zone (select tz from fuso))::date as dia,
           (e.tipo = 'qualificada' or coalesce(ct.is_mql, false)) as mql,
           e.tipo = 'desqualificado' as desqualificado
      from usos u
      join public.crm_leads l on l.organization_id = p_org and l.demand_landing_page_id = u.id
      left join public.crm_stages e on e.id = l.stage_id
      left join public.contacts ct on ct.id = l.contact_id
     where public.fn_campanha_da_oportunidade(p_org, l.pipeline_id, l.demand_campaign_id) = u.campaign_id
       and (l.demand_campaign_id is null or l.demand_campaign_id = u.campaign_id)
  ),
  pessoas as (
    select o.lp, o.campanha, count(distinct o.pessoa)::integer as leads,
           count(distinct o.pessoa) filter (where o.mql)::integer as mql,
           count(distinct o.pessoa) filter (where o.desqualificado)::integer as desqualificados
      from oportunidades o
     where (p_de is null or o.dia >= p_de) and (p_ate is null or o.dia <= p_ate)
     group by grouping sets ((o.lp, o.campanha), (o.lp))
  ),
  dinheiro as (
    select o.lp, o.campanha, count(distinct o.id)::integer as vendas,
           sum(p.amount_cents)::bigint as recebido
      from oportunidades o
      join public.crm_sale_payments p on p.organization_id = p_org and p.lead_id = o.id
     where p.status = 'recebida' and p.amount_cents > 0
       and (p_de is null or p.paid_on >= p_de) and (p_ate is null or p.paid_on <= p_ate)
     group by grouping sets ((o.lp, o.campanha), (o.lp))
  ),
  anuncios as (
    select g.id as lp, c.campaign_id as campanha, c.id, nullif(c.ad_id, '') as ad_id,
           c.spend, c.impressions, c.link_clicks, c.lp_views
      from public.landing_pages g
      join public.demand_campaign_creatives c
        on c.organization_id = p_org and btrim(coalesce(c.link_url, '')) <> ''
       and public.fn_lp_chave_do_link(c.link_url) = g.link_key
     where g.organization_id = p_org and g.link_key <> '' and (p_lp is null or g.id = p_lp)
  ),
  diario as (
    select d.ad_id,
           sum(d.spend) filter (where dentro) as spend,
           sum(d.impressions) filter (where dentro) as impressions,
           sum(d.link_clicks) filter (where dentro) as link_clicks,
           sum(d.lp_views) filter (where dentro) as lp_views
      from (
        select i.*, ((p_de is null or i.day >= p_de) and (p_ate is null or i.day <= p_ate)) as dentro
          from public.ad_insights_daily i
         where i.organization_id = p_org and i.platform = 'meta_ads'
           and i.ad_id in (select a.ad_id from anuncios a where a.ad_id is not null)
      ) d
     group by d.ad_id
  ),
  entregas as (
    -- o mesmo anúncio cadastrado em duas campanhas não conta duas vezes no total
    select a.lp, a.campanha, coalesce(a.ad_id, a.id::text) as anuncio,
           row_number() over (partition by a.lp, coalesce(a.ad_id, a.id::text) order by a.id) as vez,
           case when d.ad_id is not null then coalesce(d.spend, 0)
                when p_de is null and p_ate is null then a.spend end as spend,
           case when d.ad_id is not null then coalesce(d.impressions, 0)
                when p_de is null and p_ate is null then a.impressions end as impressions,
           case when d.ad_id is not null then coalesce(d.link_clicks, 0)
                when p_de is null and p_ate is null then a.link_clicks end as link_clicks,
           case when d.ad_id is not null then coalesce(d.lp_views, 0)
                when p_de is null and p_ate is null then a.lp_views end as lp_views
      from anuncios a left join diario d on d.ad_id = a.ad_id
  ),
  midia as (
    select x.lp, x.campanha, sum(x.spend) as spend, sum(x.impressions) as impressions,
           sum(x.link_clicks) as link_clicks, sum(x.lp_views) as lp_views
      from (
        select lp, campanha, spend, impressions, link_clicks, lp_views from entregas
        union all
        select lp, null::uuid, spend, impressions, link_clicks, lp_views from entregas where vez = 1
      ) x
     group by x.lp, x.campanha
  ),
  chaves as (
    select lp, campanha from pessoas union select lp, campanha from dinheiro
    union select lp, campanha from midia
  )
  select k.lp, k.campanha, coalesce(p.leads, 0), coalesce(p.mql, 0), coalesce(p.desqualificados, 0),
         coalesce(d.vendas, 0), coalesce(d.recebido, 0)::bigint,
         m.spend::numeric, m.impressions::bigint, m.link_clicks::bigint, m.lp_views::bigint
    from chaves k
    left join pessoas p on p.lp = k.lp and p.campanha is not distinct from k.campanha
    left join dinheiro d on d.lp = k.lp and d.campanha is not distinct from k.campanha
    left join midia m on m.lp = k.lp and m.campanha is not distinct from k.campanha
$$;
-- Lê a base dos anúncios, que é do servidor: a rota confere o acesso e chama com a chave de serviço.
revoke all on function public.fn_lp_resultados(uuid, date, date, uuid) from public, anon, authenticated;
grant execute on function public.fn_lp_resultados(uuid, date, date, uuid) to service_role;

comment on table public.landing_pages is
  'As landing pages da empresa: a ficha de cada uma, com ou sem campanha. Lida e escrita por gerente ou acima. O link identifica a página e liga as LPs das campanhas.';

notify pgrst, 'reload schema';
