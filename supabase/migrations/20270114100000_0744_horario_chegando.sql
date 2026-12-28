-- manifest: **Horário chegando (0744).** Evento `appointment.upcoming`, emitido só pelo servidor (relógio de 10 minutos), para o anti no-show virar automação: tantas horas antes, para quem não confirmou. `crm_horarios_disparos` impede avisar duas vezes o mesmo compromisso na mesma automação. Aditiva e idempotente; sem ela o gatilho «Horário chegando» não dispara.

-- 0744 — HORÁRIO CHEGANDO

create table if not exists public.crm_horarios_disparos (
  regra_id uuid not null,
  appointment_id uuid not null references public.calendar_appointments(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- o horário avisado: remarcou, avisa de novo
  starts_at timestamptz not null,
  disparado_em timestamptz not null default now(),
  primary key (regra_id, appointment_id)
);
create index if not exists crm_horarios_disparos_org_idx
  on public.crm_horarios_disparos (organization_id, regra_id);
alter table public.crm_horarios_disparos enable row level security;
revoke all on public.crm_horarios_disparos from anon, authenticated;
grant select, insert, update, delete on public.crm_horarios_disparos to service_role;

create or replace function public.fn_service_event_contact(p_org uuid,p_event_type text,p_entity_kind text,p_entity_id uuid)
returns table(contact_id uuid,suportado boolean) language plpgsql stable security definer set search_path=public as $$
begin
 if p_event_type in ('lead.created','lead.stage_changed','lead.tag_added') and p_entity_kind='crm_lead' then
   return query select (select l.contact_id from public.crm_leads l where l.organization_id=p_org and l.id=p_entity_id),true;
 elsif p_event_type in ('contact.tag_added','contact.birthday','contact.inactive','contact.in_list') and p_entity_kind='contact' then
   return query select (select c.id from public.contacts c where c.organization_id=p_org and c.id=p_entity_id),true;
 elsif p_event_type in ('appointment.created','appointment.confirmed','appointment.rescheduled','appointment.cancelled','appointment.completed','appointment.no_show','appointment.upcoming') and p_entity_kind='calendar_appointment' then
   return query select (select a.contact_id from public.calendar_appointments a where a.organization_id=p_org and a.id=p_entity_id),true;
 else
   return query select null::uuid,false;
 end if;
end $$;
revoke execute on function public.fn_service_event_contact(uuid,text,text,uuid) from public, anon, authenticated;
grant execute on function public.fn_service_event_contact(uuid,text,text,uuid) to service_role;

create or replace function public.fn_eventos_de_clientes_so_do_servidor() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and new.event_type in ('contact.inactive','contact.in_list','appointment.upcoming') then
    raise exception 'reserved_message_received' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.fn_eventos_de_clientes_so_do_servidor() from public, anon, authenticated;

notify pgrst, 'reload schema';
