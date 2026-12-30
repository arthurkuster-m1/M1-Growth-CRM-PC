-- manifest: **Distribuição automática de leads por campanha (0752).** `lead_distribuicoes` guarda se a campanha distribui os leads que chegam e como (`igual`: rodízio pelo peso de cada um; `menos_abertos`: quem tem menos negócios abertos), e `lead_distribuicao_membros` guarda quem participa, o peso, a pausa e quantos já recebeu. O gatilho em `crm_leads` dá um responsável ao lead sem dono que entra na campanha, por qualquer porta; quem já tem responsável continua com ele. Desligada por padrão: sem configurar, nada muda. Idempotente.

-- 0752 — DISTRIBUIÇÃO AUTOMÁTICA DE LEADS POR CAMPANHA
create table if not exists public.lead_distribuicoes (
  campaign_id uuid primary key references public.demand_campaigns(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  ativa boolean not null default false,
  modo text not null default 'igual' check (modo in ('igual', 'menos_abertos')),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);
create index if not exists lead_distribuicoes_org_idx
  on public.lead_distribuicoes (organization_id);

create table if not exists public.lead_distribuicao_membros (
  campaign_id uuid not null references public.lead_distribuicoes(campaign_id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  peso smallint not null default 1 check (peso between 1 and 5),
  pausado boolean not null default false,
  -- Quantos recebeu ao todo, e quantos na rodada em curso (zerada quando a equipe ou os pesos mudam).
  recebidos integer not null default 0,
  rodada integer not null default 0,
  ultimo_em timestamptz,
  primary key (campaign_id, user_id)
);
create index if not exists lead_distribuicao_membros_org_idx
  on public.lead_distribuicao_membros (organization_id, user_id);

alter table public.lead_distribuicoes enable row level security;
alter table public.lead_distribuicao_membros enable row level security;
revoke all on public.lead_distribuicoes, public.lead_distribuicao_membros from public, anon, authenticated;
grant select on public.lead_distribuicoes, public.lead_distribuicao_membros to authenticated;
grant all on public.lead_distribuicoes, public.lead_distribuicao_membros to service_role;

drop policy if exists tenant_isolation_lead_distribuicoes_select on public.lead_distribuicoes;
create policy tenant_isolation_lead_distribuicoes_select on public.lead_distribuicoes
  for select to authenticated
  using (organization_id in (select public.fn_user_org_ids()) or public.fn_is_platform_admin());
drop policy if exists tenant_isolation_lead_distribuicao_membros_select on public.lead_distribuicao_membros;
create policy tenant_isolation_lead_distribuicao_membros_select on public.lead_distribuicao_membros
  for select to authenticated
  using (organization_id in (select public.fn_user_org_ids()) or public.fn_is_platform_admin());

-- Grava a configuração inteira de uma vez. Só o servidor chama, já com a empresa conferida.
create or replace function public.fn_salvar_distribuicao_de_leads(
  p_org uuid, p_campaign uuid, p_ativa boolean, p_modo text, p_membros jsonb, p_user uuid
) returns void language plpgsql security definer set search_path = public, pg_temp as $f$
declare
  v_modo text;
  v_antes jsonb;
  v_depois jsonb;
begin
  if not exists (select 1 from public.demand_campaigns
                  where id = p_campaign and organization_id = p_org) then
    raise exception 'Campanha não encontrada.' using errcode = 'PT404';
  end if;
  insert into public.lead_distribuicoes (campaign_id, organization_id) values (p_campaign, p_org)
  on conflict (campaign_id) do nothing;
  select modo into v_modo from public.lead_distribuicoes where campaign_id = p_campaign for update;
  select jsonb_object_agg(user_id, jsonb_build_array(peso, pausado)) into v_antes
    from public.lead_distribuicao_membros where campaign_id = p_campaign;

  delete from public.lead_distribuicao_membros m
   where m.campaign_id = p_campaign
     and not exists (select 1 from jsonb_array_elements(p_membros) x
                      where (x ->> 'user_id')::uuid = m.user_id);
  insert into public.lead_distribuicao_membros (campaign_id, organization_id, user_id, peso, pausado)
  select p_campaign, p_org, uo.user_id, (x ->> 'peso')::smallint, (x ->> 'pausado')::boolean
    from jsonb_array_elements(p_membros) x
    join public.user_organizations uo
      on uo.user_id = (x ->> 'user_id')::uuid and uo.organization_id = p_org
     and uo.revoked_at is null and uo.role <> 'viewer'
  on conflict (campaign_id, user_id) do update set peso = excluded.peso, pausado = excluded.pausado;

  select jsonb_object_agg(user_id, jsonb_build_array(peso, pausado)) into v_depois
    from public.lead_distribuicao_membros where campaign_id = p_campaign;
  -- Mudou a equipe ou o jeito de dividir: a rodada recomeça, e quem entrou agora não leva a fila toda.
  if v_modo is distinct from p_modo or v_antes is distinct from v_depois then
    update public.lead_distribuicao_membros set rodada = 0 where campaign_id = p_campaign;
  end if;
  update public.lead_distribuicoes
     set ativa = p_ativa, modo = p_modo, updated_by = p_user, updated_at = now()
   where campaign_id = p_campaign;
end
$f$;
revoke execute on function public.fn_salvar_distribuicao_de_leads(uuid, uuid, boolean, text, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.fn_salvar_distribuicao_de_leads(uuid, uuid, boolean, text, jsonb, uuid) to service_role;

create or replace function public.fn_lead_reparte_na_campanha()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $f$
declare
  v_modo text;
  v_user uuid;
begin
  if new.demand_campaign_id is null or new.owner_user_id is not null
     or new.owner_agent_id is not null or coalesce(new.status, 'open') <> 'open' then
    return new;
  end if;
  if tg_op = 'UPDATE' and new.demand_campaign_id is not distinct from old.demand_campaign_id then
    return new;
  end if;

  -- Distribuir nunca impede o lead de entrar: qualquer erro aqui o deixa sem responsável.
  begin
    -- A trava faz dois leads que chegam juntos irem para pessoas diferentes.
    select modo into v_modo from public.lead_distribuicoes
     where campaign_id = new.demand_campaign_id
       and organization_id = new.organization_id and ativa
     for update;
    if not found then return new; end if;

    -- Quem já é atendido por alguém da equipe continua com a mesma pessoa.
    if new.contact_id is not null then
      select d.user_id into v_user
        from (
          select c.dono_user_id as user_id, 0 as ordem, c.created_at as em
            from public.contacts c
           where c.id = new.contact_id and c.organization_id = new.organization_id
          union all
          select l.owner_user_id, 1, l.created_at
            from public.crm_leads l
           where l.contact_id = new.contact_id and l.organization_id = new.organization_id
             and l.id <> new.id
        ) d
        join public.user_organizations uo
          on uo.user_id = d.user_id and uo.organization_id = new.organization_id
         and uo.revoked_at is null and uo.role <> 'viewer'
       order by d.ordem, d.em desc
       limit 1;
    end if;

    if v_user is null then
      select m.user_id into v_user
        from public.lead_distribuicao_membros m
        join public.user_organizations uo
          on uo.user_id = m.user_id and uo.organization_id = new.organization_id
         and uo.revoked_at is null and uo.role <> 'viewer'
       where m.campaign_id = new.demand_campaign_id and not m.pausado
       order by case when v_modo = 'menos_abertos'
                     then (select count(*)::numeric from public.crm_leads l
                            where l.organization_id = new.organization_id
                              and l.owner_user_id = m.user_id and l.status = 'open')
                     else (m.rodada + 1)::numeric / m.peso end,
                m.ultimo_em nulls first, m.user_id
       limit 1;
      if v_user is null then return new; end if;
      update public.lead_distribuicao_membros
         set recebidos = recebidos + 1, rodada = rodada + 1, ultimo_em = clock_timestamp()
       where campaign_id = new.demand_campaign_id and user_id = v_user;
      update public.contacts set dono_user_id = v_user
       where id = new.contact_id and organization_id = new.organization_id and dono_user_id is null;
    end if;

    new.owner_user_id := v_user;
    new.owner_kind := 'user';
  exception when others then
    raise warning 'distribuição de leads: %', sqlerrm;
    new.owner_user_id := null;
    new.owner_kind := null;
  end;
  return new;
end
$f$;
revoke execute on function public.fn_lead_reparte_na_campanha() from public, anon, authenticated;

-- O nome importa: roda depois de `trg_lead_herda_campanha_do_funil` e antes de
-- `trg_lead_so_liga_a_propria_empresa`, que confere o responsável.
drop trigger if exists trg_lead_reparte_na_campanha on public.crm_leads;
create trigger trg_lead_reparte_na_campanha
  before insert or update of demand_campaign_id on public.crm_leads
  for each row execute function public.fn_lead_reparte_na_campanha();

notify pgrst, 'reload schema';
