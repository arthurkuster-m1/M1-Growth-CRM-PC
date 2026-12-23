-- manifest: **Automações, todas as execuções (0738).** `automacao_rodadas` guarda cada vez que o gatilho de uma automação foi avaliado: a rotina que rodou e não achou ninguém, o acontecimento que a condição barrou, o botão Executar e o teste de um passo. Só ids e contagens, sem dado pessoal; a chave única por automação impede a mesma rotina de rodar duas vezes. O retrato do lead que o histórico guarda em cada passo é apagado quando o contato é anonimizado ou excluído. Aditiva e idempotente; sem ela as automações por acontecimento funcionam, e só a rotina e o registro do que não começou ficam parados.

-- 0738 — AUTOMAÇÕES: TODAS AS EXECUÇÕES

-- ── 1. As rodadas ───────────────────────────────────────────────────────────────────────────────
create table if not exists public.automacao_rodadas (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  pointer_id uuid not null references public.followup_flow_pointers(id) on delete cascade,
  origem text not null check (origem in ('gatilho', 'manual', 'rotina', 'teste')),
  -- «dia:2026-12-23T09:00», «evento:<id>»: a mesma rodada não acontece duas vezes. Nula = não se repete.
  chave text,
  disparado_por uuid references auth.users(id) on delete set null,
  contact_id uuid references public.contacts(id) on delete cascade,
  -- O desenho que o botão «Executar» rodou sem ligar: não conta como «versão anterior» da automação.
  versao_id uuid references public.followup_flow_versions(id) on delete set null,
  encontrados integer not null default 0 check (encontrados >= 0),
  iniciados integer not null default 0 check (iniciados >= 0),
  -- Por que não começou: condicao, sem_conversa, sem_agente, ja_andando, ninguem, falhou.
  motivo text,
  -- Só ids e contagens ({"alvos":[{"lead_id":…}]}): os nomes são juntados na leitura.
  dados jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create unique index if not exists automacao_rodadas_chave_unica
  on public.automacao_rodadas (pointer_id, chave) where chave is not null;
create index if not exists automacao_rodadas_lista_idx
  on public.automacao_rodadas (organization_id, created_at desc);
create index if not exists automacao_rodadas_do_fluxo_idx
  on public.automacao_rodadas (pointer_id, created_at desc);
create index if not exists automacao_rodadas_vazias_idx
  on public.automacao_rodadas (created_at) where iniciados = 0;

alter table public.automacao_rodadas enable row level security;

drop policy if exists automacao_rodadas_select on public.automacao_rodadas;
create policy automacao_rodadas_select on public.automacao_rodadas for select using (
  ((organization_id in (select public.fn_user_org_ids()))
   and public.fn_role_at_least(organization_id, 'manager'))
  or public.fn_is_platform_admin());

-- Quem escreve é o servidor (service role): pela sessão ninguém forja nem apaga histórico.
revoke all on public.automacao_rodadas from anon, authenticated;
grant select on public.automacao_rodadas to authenticated;

-- ── 2. O retrato do lead no histórico sai junto com a pessoa ────────────────────────────────────
-- A guarda da trilha recusa escrita feita com sessão de usuário. A limpeza abaixo roda DENTRO de um gatilho de
-- `contacts`, e tirar dado pessoal nunca forja passo: só esse caso passa. Definição vigente (0488/0490) + 1 linha.
create or replace function public.fn_followup_generation_write()
returns trigger language plpgsql security definer set search_path=public as $$
begin
 if tg_op='DELETE' and pg_trigger_depth()>1 then return old; end if;
 if tg_table_name='followup_enrollment_events' and tg_op='UPDATE' and pg_trigger_depth()>1
  and (to_jsonb(new)-'payload')=(to_jsonb(old)-'payload') then return new; end if;
 if tg_table_name='job_queue' then
  if auth.uid() is not null and ((tg_op<>'DELETE' and new.kind='followup_turn') or (tg_op<>'INSERT' and old.kind='followup_turn')) then
   raise exception 'followup_job_internal' using errcode='42501';
  end if;
  if tg_op='UPDATE' and old.kind='followup_turn' then
   if new.organization_id<>old.organization_id or new.contact_id is distinct from old.contact_id or new.kind<>old.kind
    or new.payload->'followup_enrollment_id' is distinct from old.payload->'followup_enrollment_id'
    or new.payload->'node_id' is distinct from old.payload->'node_id'
    or new.payload->'source_step_key' is distinct from old.payload->'source_step_key'
   then raise exception 'followup_job_origin_immutable' using errcode='42501'; end if;
  end if;
 elsif auth.uid() is not null and (
   (tg_op<>'DELETE' and (new.idempotency_key ~ ':[0-9]+$' or new.event_type='turn_discarded'))
   or (tg_op<>'INSERT' and (old.idempotency_key ~ ':[0-9]+$' or old.event_type='turn_discarded'))) then
  raise exception 'followup_step_internal' using errcode='42501';
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end; $$;
revoke all on function public.fn_followup_generation_write() from public, anon, authenticated;

create or replace function public.fn_automacao_apaga_dados_do_contato()
returns trigger language plpgsql security definer set search_path to 'public', 'pg_temp' as $$
begin
  update public.followup_enrollment_events ev
     set payload = (ev.payload - 'dados' - 'resposta')
       || case when jsonb_typeof(ev.payload->'detail') = 'object'
            then jsonb_build_object('detail', (ev.payload->'detail') - 'texto' - 'para' - 'texto_gerado')
            else '{}'::jsonb end
   where ev.organization_id = old.organization_id
     and ev.payload ?| array['dados', 'resposta', 'detail']
     and ev.enrollment_id in (
       select e.id from public.followup_enrollments e
        where e.organization_id = old.organization_id
          and (e.contact_id = old.id
            or (e.subject_kind = 'contact' and e.subject_id = old.id)
            or (e.subject_kind = 'lead' and e.subject_id in (
                 select l.id from public.crm_leads l
                  where l.organization_id = old.organization_id and l.contact_id = old.id))
            or (e.subject_kind = 'appointment' and e.subject_id in (
                 select a.id from public.calendar_appointments a
                  where a.organization_id = old.organization_id and a.contact_id = old.id))));
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function public.fn_automacao_apaga_dados_do_contato() from public;
revoke execute on function public.fn_automacao_apaga_dados_do_contato() from anon, authenticated;

drop trigger if exists trg_contacts_anonimizado_limpa_automacoes on public.contacts;
create trigger trg_contacts_anonimizado_limpa_automacoes
  after update of is_anonymized on public.contacts
  for each row
  when (new.is_anonymized = true and coalesce(old.is_anonymized, false) = false)
  execute function public.fn_automacao_apaga_dados_do_contato();

-- ANTES de excluir: depois, o negócio já perdeu o vínculo que diz de quem era.
drop trigger if exists trg_contacts_excluido_limpa_automacoes on public.contacts;
create trigger trg_contacts_excluido_limpa_automacoes
  before delete on public.contacts
  for each row
  execute function public.fn_automacao_apaga_dados_do_contato();

notify pgrst, 'reload schema';
