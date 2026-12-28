-- manifest: **Listas de clientes (0743).** `crm_listas` (manual ou por filtro) e `crm_listas_contatos` (quem foi posto à mão), lidas e escritas só por gerente ou acima. `crm_listas_disparos` guarda a última vez de cada automação com cada cliente, para os gatilhos «Cliente sumido» e «Clientes de uma lista» não repetirem; só o servidor escreve. Os dois eventos novos (`contact.inactive`, `contact.in_list`) alcançam a conversa do contato (mandam WhatsApp) e não podem ser emitidos por quem está logado. Aditiva e idempotente; sem ela as listas não abrem e os dois gatilhos não disparam.

-- 0743 — LISTAS DE CLIENTES

create table if not exists public.crm_listas (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  nome text not null,
  tipo text not null default 'manual',
  filtro jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint crm_listas_nome_check check (length(btrim(nome)) between 1 and 120),
  constraint crm_listas_tipo_check check (tipo in ('manual', 'filtro')),
  constraint crm_listas_filtro_check
    check (jsonb_typeof(filtro) = 'object' and pg_column_size(filtro) <= 20000)
);
create unique index if not exists crm_listas_org_id_uniq on public.crm_listas (organization_id, id);

create table if not exists public.crm_listas_contatos (
  lista_id uuid not null,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (lista_id, contact_id),
  -- a lista e o vínculo são sempre da mesma empresa
  constraint crm_listas_contatos_lista_fk foreign key (organization_id, lista_id)
    references public.crm_listas (organization_id, id) on delete cascade
);
create index if not exists crm_listas_contatos_contato_idx
  on public.crm_listas_contatos (organization_id, contact_id);

-- O vínculo só aceita contato da própria empresa.
create or replace function public.fn_crm_lista_contato_da_empresa() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.contacts
                  where id = new.contact_id and organization_id = new.organization_id) then
    raise exception 'O cliente escolhido não é desta empresa.' using errcode = '23514';
  end if;
  return new;
end $$;
revoke execute on function public.fn_crm_lista_contato_da_empresa() from public, anon, authenticated;
drop trigger if exists trg_crm_listas_contatos_empresa on public.crm_listas_contatos;
create trigger trg_crm_listas_contatos_empresa before insert or update on public.crm_listas_contatos
  for each row execute function public.fn_crm_lista_contato_da_empresa();

create table if not exists public.crm_listas_disparos (
  regra_id uuid not null,
  contact_id uuid not null references public.contacts(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  ancora text not null default '',
  disparado_em timestamptz not null default now(),
  primary key (regra_id, contact_id)
);
create index if not exists crm_listas_disparos_org_idx
  on public.crm_listas_disparos (organization_id, regra_id);

alter table public.crm_listas enable row level security;
drop policy if exists crm_listas_select on public.crm_listas;
create policy crm_listas_select on public.crm_listas for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (organization_id in (select public.fn_user_org_ids())
        and public.fn_role_at_least(organization_id, 'manager'))
  );
revoke all on public.crm_listas from anon;
drop policy if exists crm_listas_write on public.crm_listas;
create policy crm_listas_write on public.crm_listas for all to authenticated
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
grant select, insert, update, delete on public.crm_listas to authenticated, service_role;
drop policy if exists support_write_insert on public.crm_listas;
create policy support_write_insert on public.crm_listas as restrictive for insert to authenticated
  with check (public.fn_support_write_allowed(organization_id));
drop policy if exists support_write_update on public.crm_listas;
create policy support_write_update on public.crm_listas as restrictive for update to authenticated
  using (public.fn_support_write_allowed(organization_id))
  with check (public.fn_support_write_allowed(organization_id));
drop policy if exists support_write_delete on public.crm_listas;
create policy support_write_delete on public.crm_listas as restrictive for delete to authenticated
  using (public.fn_support_write_allowed(organization_id));

alter table public.crm_listas_contatos enable row level security;
drop policy if exists crm_listas_contatos_select on public.crm_listas_contatos;
create policy crm_listas_contatos_select on public.crm_listas_contatos for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (organization_id in (select public.fn_user_org_ids())
        and public.fn_role_at_least(organization_id, 'manager'))
  );
revoke all on public.crm_listas_contatos from anon;
drop policy if exists crm_listas_contatos_write on public.crm_listas_contatos;
create policy crm_listas_contatos_write on public.crm_listas_contatos for all to authenticated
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
grant select, insert, update, delete on public.crm_listas_contatos to authenticated, service_role;
drop policy if exists support_write_insert on public.crm_listas_contatos;
create policy support_write_insert on public.crm_listas_contatos as restrictive for insert to authenticated
  with check (public.fn_support_write_allowed(organization_id));
drop policy if exists support_write_update on public.crm_listas_contatos;
create policy support_write_update on public.crm_listas_contatos as restrictive for update to authenticated
  using (public.fn_support_write_allowed(organization_id))
  with check (public.fn_support_write_allowed(organization_id));
drop policy if exists support_write_delete on public.crm_listas_contatos;
create policy support_write_delete on public.crm_listas_contatos as restrictive for delete to authenticated
  using (public.fn_support_write_allowed(organization_id));

alter table public.crm_listas_disparos enable row level security;
drop policy if exists crm_listas_disparos_select on public.crm_listas_disparos;
create policy crm_listas_disparos_select on public.crm_listas_disparos for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (organization_id in (select public.fn_user_org_ids())
        and public.fn_role_at_least(organization_id, 'manager'))
  );
revoke all on public.crm_listas_disparos from anon;
revoke insert, update, delete on public.crm_listas_disparos from authenticated;
grant select on public.crm_listas_disparos to authenticated;
grant select, insert, update, delete on public.crm_listas_disparos to service_role;

drop trigger if exists trg_crm_listas_updated_at on public.crm_listas;
create trigger trg_crm_listas_updated_at before update on public.crm_listas
  for each row execute function public.fn_set_updated_at();

-- Os dois eventos novos alcançam a conversa do contato (a mesma tabela da 0551, com dois tipos a mais).
create or replace function public.fn_service_event_contact(p_org uuid,p_event_type text,p_entity_kind text,p_entity_id uuid)
returns table(contact_id uuid,suportado boolean) language plpgsql stable security definer set search_path=public as $$
begin
 if p_event_type in ('lead.created','lead.stage_changed','lead.tag_added') and p_entity_kind='crm_lead' then
   return query select (select l.contact_id from public.crm_leads l where l.organization_id=p_org and l.id=p_entity_id),true;
 elsif p_event_type in ('contact.tag_added','contact.birthday','contact.inactive','contact.in_list') and p_entity_kind='contact' then
   return query select (select c.id from public.contacts c where c.organization_id=p_org and c.id=p_entity_id),true;
 elsif p_event_type in ('appointment.created','appointment.confirmed','appointment.rescheduled','appointment.cancelled','appointment.completed','appointment.no_show') and p_entity_kind='calendar_appointment' then
   return query select (select a.contact_id from public.calendar_appointments a where a.organization_id=p_org and a.id=p_entity_id),true;
 else
   return query select null::uuid,false;
 end if;
end $$;
revoke all on function public.fn_service_event_contact(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.fn_service_event_contact(uuid,text,text,uuid) to service_role;

-- Só o relógio do servidor emite os dois: forjados por login, seriam envio em nome de ninguém.
create or replace function public.fn_eventos_de_clientes_so_do_servidor() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and new.event_type in ('contact.inactive','contact.in_list') then
    raise exception 'reserved_message_received' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.fn_eventos_de_clientes_so_do_servidor() from public, anon, authenticated;
drop trigger if exists trg_event_log_clientes_so_do_servidor on public.event_log;
create trigger trg_event_log_clientes_so_do_servidor before insert on public.event_log
  for each row execute function public.fn_eventos_de_clientes_so_do_servidor();

-- Cada lead da campanha: quando entrou, quando recebeu a 1ª mensagem e quando respondeu.
create or replace function public.fn_campanha_abordagem(p_org uuid, p_campanha uuid)
returns table(contact_id uuid, lead_id uuid, entrou_em timestamptz, abordado_em timestamptz, respondeu_em timestamptz)
language sql stable security definer set search_path = public as $$
  with leads as (
    select distinct on (l.contact_id) l.contact_id, l.id as lead_id, l.created_at as entrou_em
      from public.crm_leads l
     where l.organization_id = p_org and l.contact_id is not null
       -- O lead reaproveitado mantém a origem antiga: vale também estar no funil da campanha.
       and (l.demand_campaign_id = p_campanha or l.pipeline_id = (
         select c.pipeline_id from public.demand_campaigns c
          where c.id = p_campanha and c.organization_id = p_org))
     order by l.contact_id, l.created_at
  ), saidas as (
    select l.*, (
      select min(m.sent_at) from public.messages m
       where m.organization_id = p_org and m.contact_id = l.contact_id and m.direction = 'outbound'
         and m.status in ('sent', 'delivered', 'read') and m.sent_at >= l.entrou_em
    ) as abordado_em
      from leads l
  )
  select s.contact_id, s.lead_id, s.entrou_em, s.abordado_em, (
      select min(m.sent_at) from public.messages m
       where m.organization_id = p_org and m.contact_id = s.contact_id and m.direction = 'inbound'
         and m.sent_at > s.abordado_em
    )
    from saidas s
$$;
revoke execute on function public.fn_campanha_abordagem(uuid, uuid) from public, anon, authenticated;
grant execute on function public.fn_campanha_abordagem(uuid, uuid) to service_role;
create index if not exists messages_org_contato_idx
  on public.messages (organization_id, contact_id, direction, sent_at);

notify pgrst, 'reload schema';
