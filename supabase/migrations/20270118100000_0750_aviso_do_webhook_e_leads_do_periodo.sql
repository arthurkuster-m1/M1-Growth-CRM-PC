-- manifest: **Aviso de lead por webhook e leads de fora do período (0750).** `webhook_sources.avisar_lead_novo` (ligado por padrão) diz se o lead que chega por este webhook gera a notificação "Novo lead"; só vale enquanto o webhook está ligado a uma campanha. O "Estado atual" da campanha com datas passa a contar também o lead que chegou antes do início ou depois do fim, como o resumo já contava. Lead de formulário que ficou sem landing page numa campanha que só tem uma recebe essa. Idempotente; sem ela todo webhook segue avisando e o "Estado atual" segue contando só dentro das datas.

-- 0750 — AVISO DE LEAD POR WEBHOOK E LEADS DE FORA DO PERÍODO
alter table public.webhook_sources
  add column if not exists avisar_lead_novo boolean not null default true;
comment on column public.webhook_sources.avisar_lead_novo is
  'Lead que chega por este webhook gera a notificação "Novo lead" para a equipe. Só é lido com demand_campaign_id preenchido.';

-- A da 0650; muda só a contagem de leads: a janela corta apenas a campanha contínua (o mês).
create or replace function public.fn_demand_campaigns_estado(
  p_org uuid,
  p_tz text default 'America/Sao_Paulo'
)
returns table (campaign_id uuid, de date, ate date, spend numeric, leads integer)
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  with hoje as (select (now() at time zone p_tz)::date as d),
  janela as (
    select c.id,
           c.pipeline_id,
           c.continuous,
           -- Contínua: o mês vigente. Com datas: o período INTEIRO da campanha, e isso inclui o
           -- gasto lançado antes da data de início (o que foi gasto de verdade conta).
           case when c.continuous
                then date_trunc('month', h.d)::date
                else coalesce(
                       least(c.start_date, (select min(d2.day) from public.demand_campaign_days d2 where d2.campaign_id = c.id)),
                       c.start_date,
                       (select min(d2.day) from public.demand_campaign_days d2 where d2.campaign_id = c.id),
                       date_trunc('month', h.d)::date
                     ) end as de,
           case when c.continuous or c.end_date is null
                then h.d else least(c.end_date, h.d) end as ate
      from public.demand_campaigns c
     cross join hoje h
     where c.organization_id = p_org
  )
  select j.id,
         j.de,
         j.ate,
         coalesce((select sum(d.spend)
                     from public.demand_campaign_days d
                    where d.campaign_id = j.id and d.day between j.de and j.ate), 0),
         coalesce((select count(distinct coalesce(l.contact_id, l.id))::integer
                     from public.crm_leads l
                    where l.organization_id = p_org
                      and (l.pipeline_id = j.pipeline_id or l.demand_campaign_id = j.id)
                      and (not j.continuous
                           or (l.created_at at time zone p_tz)::date between j.de and j.ate)), 0)
    from janela j;
$$;
revoke all on function public.fn_demand_campaigns_estado(uuid, text) from public, anon;
grant execute on function public.fn_demand_campaigns_estado(uuid, text) to authenticated;

-- Lead que entrou pelo webhook da campanha sem dizer a página: se a campanha só tem uma, é ela.
update public.crm_leads l set demand_landing_page_id = u.id
  from public.webhook_sources w, public.demand_campaign_landing_pages u
 where l.demand_landing_page_id is null
   and w.organization_id = l.organization_id
   and w.id::text = l.source_metadata ->> 'webhook_source_id'
   and w.demand_campaign_id = l.demand_campaign_id
   and not l.source_metadata ? 'leadgen_id'
   and u.organization_id = l.organization_id and u.campaign_id = l.demand_campaign_id
   and not exists (select 1 from public.demand_campaign_landing_pages o
                    where o.organization_id = u.organization_id
                      and o.campaign_id = u.campaign_id and o.id <> u.id);

notify pgrst, 'reload schema';
