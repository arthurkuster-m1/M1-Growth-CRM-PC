-- manifest: **Agendamento ligado à campanha (0753).** `calendar_event_types.demand_campaign_id` liga um tipo de agendamento a uma campanha, e `calendar_appointments.demand_campaign_id` guarda a campanha de cada compromisso. O gatilho em `calendar_appointments` carimba a campanha do tipo quando o compromisso nasce ou troca de tipo, por qualquer porta (tela, landing page, IA, integração). Religar o tipo a outra campanha muda só os compromissos que ainda não aconteceram: o passado fica com a campanha da época. Apagar a campanha solta os dois lados. Sem ligar nada, nada muda. Idempotente.

-- 0753 — AGENDAMENTO LIGADO À CAMPANHA
alter table public.calendar_event_types
  add column if not exists demand_campaign_id uuid
  references public.demand_campaigns(id) on delete set null;
alter table public.calendar_appointments
  add column if not exists demand_campaign_id uuid
  references public.demand_campaigns(id) on delete set null;

create index if not exists calendar_event_types_campanha_idx
  on public.calendar_event_types (demand_campaign_id) where demand_campaign_id is not null;
create index if not exists calendar_appointments_campanha_idx
  on public.calendar_appointments (demand_campaign_id, created_at)
  where demand_campaign_id is not null;

-- O compromisso leva a campanha do tipo dele. O `join` por empresa é a trava: um tipo que aponte para
-- a campanha de outra empresa não carimba nada.
create or replace function public.fn_agendamento_herda_campanha()
returns trigger language plpgsql security definer set search_path = public as $f$
begin
  if tg_op = 'UPDATE' and new.event_type_id is not distinct from old.event_type_id then
    return new;
  end if;
  -- O tipo foi apagado: o compromisso guarda a campanha que tinha.
  if new.event_type_id is null then
    if tg_op = 'INSERT' then new.demand_campaign_id := null; end if;
    return new;
  end if;
  new.demand_campaign_id := (
    select c.id
      from public.calendar_event_types t
      join public.demand_campaigns c
        on c.id = t.demand_campaign_id and c.organization_id = t.organization_id
     where t.id = new.event_type_id and t.organization_id = new.organization_id
  );
  return new;
end
$f$;
revoke execute on function public.fn_agendamento_herda_campanha() from public, anon, authenticated;

drop trigger if exists trg_agendamento_herda_campanha on public.calendar_appointments;
create trigger trg_agendamento_herda_campanha
  before insert or update of event_type_id on public.calendar_appointments
  for each row execute function public.fn_agendamento_herda_campanha();

-- Ligar (ou desligar) o tipo vale para os próximos e para os que ainda vão acontecer.
create or replace function public.fn_tipo_muda_de_campanha()
returns trigger language plpgsql security definer set search_path = public as $f$
begin
  if new.demand_campaign_id is not distinct from old.demand_campaign_id then return new; end if;
  -- A campanha foi apagada: a chave estrangeira do compromisso já cuida dele.
  if new.demand_campaign_id is null
     and not exists (select 1 from public.demand_campaigns where id = old.demand_campaign_id) then
    return new;
  end if;
  update public.calendar_appointments a
     set demand_campaign_id = (
           select c.id from public.demand_campaigns c
            where c.id = new.demand_campaign_id and c.organization_id = new.organization_id)
   where a.organization_id = new.organization_id
     and a.event_type_id = new.id
     and a.starts_at >= now();
  return new;
end
$f$;
revoke execute on function public.fn_tipo_muda_de_campanha() from public, anon, authenticated;

drop trigger if exists trg_tipo_muda_de_campanha on public.calendar_event_types;
create trigger trg_tipo_muda_de_campanha
  after update of demand_campaign_id on public.calendar_event_types
  for each row execute function public.fn_tipo_muda_de_campanha();

notify pgrst, 'reload schema';
