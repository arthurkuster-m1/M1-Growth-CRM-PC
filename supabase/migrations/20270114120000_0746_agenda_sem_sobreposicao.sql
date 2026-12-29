-- manifest: **Agenda sem dois clientes no mesmo horário (0746).** Gatilho `trg_agenda_sem_sobreposicao` em `calendar_appointments`: com trava por profissional (`pg_advisory_xact_lock`), no plano Essencial, recusa (23P01) compromisso em aberto que cruze outro do mesmo profissional. Fecha a corrida entre a checagem do app e a gravação. O que vem do Google não é recusado, e nenhuma linha existente é alterada.
-- ============================================================================
-- 0746 — AGENDA SEM DOIS CLIENTES NO MESMO HORÁRIO
--
-- Até aqui a sobreposição era conferida só por LEITURA, no app: duas pessoas marcando ao mesmo tempo
-- passavam as duas na conferência. O índice da 0182 só pega o mesmo instante exato de início.
-- Vale só para empresa no plano ESSENCIAL (0745): no Completo o encaixe segue como a 0182 decidiu.
--
-- Por que gatilho com trava, e não `exclude using gist`: a constraint exige `btree_gist` e recusaria
-- ser criada onde já existe sobreposição antiga (inclusive a que veio do Google). O gatilho olha só o
-- que está sendo gravado agora.
--
-- Passa sem conferir: o que o Google manda (a agenda de lá é um fato, não um pedido) e o que não muda
-- horário, profissional nem ocupação (anotar, registrar presença de algo que já passou).
-- ============================================================================
create or replace function public.fn_agenda_sem_sobreposicao()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.owner_user_id is null or new.status not in ('pending', 'confirmed') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.source = 'google_sync' then return new; end if;
  else
    if new.starts_at = old.starts_at
       and new.ends_at = old.ends_at
       and new.owner_user_id is not distinct from old.owner_user_id
       and old.status in ('pending', 'confirmed', 'completed') then
      return new;
    end if;
    -- Mudança trazida pela sincronização do Google: só ela troca a projeção de base.
    if new.google_base_projection is distinct from old.google_base_projection then
      return new;
    end if;
  end if;

  -- Só no plano Essencial. No Completo o encaixe por cima continua possível (decisão da 0182).
  if not exists (
    select 1 from public.organizations o
     where o.id = new.organization_id and o.plano = 'essencial'
  ) then
    return new;
  end if;

  -- Uma gravação por vez na agenda desta pessoa. A consulta abaixo, sendo outro comando, já enxerga o
  -- que a gravação anterior confirmou.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      'agenda:' || new.organization_id::text || ':' || new.owner_user_id::text, 0));

  if exists (
    select 1
      from public.calendar_appointments a
     where a.organization_id = new.organization_id
       and a.owner_user_id = new.owner_user_id
       and a.id <> new.id
       and a.status in ('pending', 'confirmed', 'completed')
       and a.starts_at < new.ends_at
       and a.ends_at > new.starts_at
  ) then
    raise exception 'agenda_horario_ocupado' using errcode = '23P01';
  end if;
  return new;
end $$;

revoke execute on function public.fn_agenda_sem_sobreposicao() from public, anon, authenticated;

drop trigger if exists trg_agenda_sem_sobreposicao on public.calendar_appointments;
create trigger trg_agenda_sem_sobreposicao
  before insert or update of starts_at, ends_at, owner_user_id, status
  on public.calendar_appointments
  for each row execute function public.fn_agenda_sem_sobreposicao();

notify pgrst, 'reload schema';
