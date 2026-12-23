-- manifest: **Cargo e segunda etapa no banco (0736).** Fecha o acesso direto ao PostgREST: quem está abaixo do cargo pedido não grava nem apaga (antes bastava ser da empresa), fila e telemetria do motor só o servidor escreve, sessão que ainda não provou a segunda etapa não enxerga empresa nenhuma, e os segredos cifrados dos canais deixam de ser legíveis pelo navegador. Só políticas, privilégios e funções; não mexe em dado. Idempotente.

-- 0736 — CARGO E SEGUNDA ETAPA NO BANCO
--
-- POR QUÊ. Toda pessoa logada consegue o próprio token e pode falar com o PostgREST sem passar
-- pelas rotas. As rotas conferem o cargo; as políticas de ~70 tabelas só conferiam "é da empresa".
-- Na agência, quem está abaixo de `manager` é CLIENTE — e o "Somente leitura" apagava contato.
--
-- COMO. Políticas RESTRITIVAS (somam-se às que existem com E), no mesmo desenho das
-- `support_write_*` da 0274. Nenhuma política antiga é reescrita, e a LEITURA não muda onde não
-- está dito. As funções `security definer`, o worker e as rotas com service role não passam por
-- RLS, então nada do servidor é afetado.

-- ── 1. A segunda etapa vale no banco ────────────────────────────────────────
-- Quem TEM o fator cadastrado precisa ter provado o fator NESTA sessão (aal2). Quem não cadastrou
-- continua igual. É a mesma regra de `mfaEmDivida()` do app, agora também para quem o contorna.
do $$
declare v_dono name;
begin
  select pg_get_userbyid(p.proowner) into v_dono
    from pg_proc p where p.oid = 'public.fn_session_mfa_proven()'::regprocedure;
  -- Sem esta permissão TODA leitura falharia. Melhor não aplicar do que derrubar o sistema.
  if not has_table_privilege(v_dono, 'auth.mfa_factors', 'select') then
    raise exception '0736: % não lê auth.mfa_factors; nada foi aplicado', v_dono;
  end if;
end $$;

create or replace function public.fn_user_org_ids() returns setof uuid
language sql stable security definer set search_path to 'public' as $$
 select organization_id from public.user_organizations
  where user_id=auth.uid() and revoked_at is null and public.fn_session_mfa_proven()
 union select (s->>'organization_id')::uuid from (select public.fn_support_context() s) c where s->>'status'='active';
$$;

-- Em plpgsql, e não mais em SQL: estas duas rodam POR LINHA em mais de cem políticas, e função SQL
-- que não pode ser embutida refaz o plano a cada chamada (medido: ~3 ms por linha antes, com a mesma
-- regra). O acompanhamento de suporte só é consultado quando há uma sessão dele aberta.
create or replace function public.fn_user_role_in_org(p_org uuid) returns text
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_uid uuid := auth.uid();
  v_suporte jsonb;
  v_cargo text;
begin
  if v_uid is null then return null; end if;
  if exists (select 1 from public.platform_support_sessions where actor_user_id = v_uid and ended_at is null) then
    v_suporte := public.fn_support_context();
    if v_suporte->>'status' = 'active' and (v_suporte->>'organization_id')::uuid = p_org then
      return case when v_suporte->>'access_mode' = 'full' then 'admin' else 'viewer' end;
    end if;
  end if;
  select role into v_cargo from public.user_organizations
   where user_id = v_uid and organization_id = p_org and revoked_at is null limit 1;
  if v_cargo is null or not public.fn_session_mfa_proven() then return null; end if;
  return v_cargo;
end $$;

create or replace function public.fn_role_at_least(p_org uuid, p_min text) returns boolean
language plpgsql stable security definer set search_path to 'public' as $$
declare
  v_ordem constant text[] := array['viewer','agent','manager','admin'];
begin
  return coalesce(
    array_position(v_ordem, public.fn_user_role_in_org(p_org)) >= array_position(v_ordem, p_min),
    false);
end $$;

create or replace function public.fn_is_platform_admin() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.platform_admins
    where user_id = auth.uid() and revoked_at is null
  ) and public.fn_session_mfa_proven();
$$;

create or replace function public.fn_is_platform_admin_full() returns boolean
language sql stable security definer set search_path to 'public' as $$
  select exists (
    select 1 from public.platform_admins
    where user_id = auth.uid() and revoked_at is null and scope = 'full'
  ) and public.fn_session_mfa_proven();
$$;

revoke execute on function public.fn_user_org_ids() from public, anon;
revoke execute on function public.fn_user_role_in_org(uuid) from public, anon;
revoke execute on function public.fn_role_at_least(uuid, text) from public, anon;
revoke execute on function public.fn_is_platform_admin() from public, anon;
revoke execute on function public.fn_is_platform_admin_full() from public, anon;
grant execute on function public.fn_user_org_ids() to authenticated, service_role;
grant execute on function public.fn_user_role_in_org(uuid) to authenticated, service_role;
grant execute on function public.fn_role_at_least(uuid, text) to authenticated, service_role;
grant execute on function public.fn_is_platform_admin() to authenticated, service_role;
grant execute on function public.fn_is_platform_admin_full() to authenticated, service_role;

-- Estas funções conferem o cargo e SÓ DEPOIS a segunda etapa. Como o cargo agora já depende dela,
-- quem só esqueceu o código passaria a ler "sem permissão" em vez de "confirme a segunda etapa".
-- A conferência sobe para a primeira linha; o resto do corpo fica como está.
do $$
declare
  v_alvo record;
  v_oid oid;
  v_corpo text;
begin
  for v_alvo in
    select * from (values
      ('fn_meet_action','meet_mfa_required'),
      ('fn_set_channel_routing','routing_mfa_required'),
      ('fn_reserve_channel_connection','connection_mfa_required'),
      ('fn_definir_cliente_pela_agenda','cliente_pela_agenda_mfa_required'),
      ('fn_definir_aviso_de_caso','aviso_de_caso_mfa_required'),
      ('fn_agenda_settings','agenda_mfa_required'),
      ('fn_appointment_change_core','appointment_mfa_required')
    ) as a(funcao, codigo)
  loop
    for v_oid in select p.oid from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = v_alvo.funcao loop
      v_corpo := pg_get_functiondef(v_oid);
      if position('0736: segunda etapa primeiro' in v_corpo) > 0 then continue; end if;
      v_corpo := regexp_replace(v_corpo, E'\nbegin\\M', E'\nbegin\n  -- 0736: segunda etapa primeiro\n'
        || '  if auth.uid() is not null and not public.fn_session_mfa_proven() then raise exception '
        || quote_literal(v_alvo.codigo) || ' using errcode = ''42501''; end if;', 'i');
      if position('0736: segunda etapa primeiro' in v_corpo) = 0 then
        raise exception '0736: não reconheci o corpo de %', v_alvo.funcao;
      end if;
      execute v_corpo;
    end loop;
  end loop;
end $$;

-- ── 2. Códigos de recuperação: só o servidor ────────────────────────────────
-- A própria pessoa podia inserir um código inventado e usá-lo para desligar a segunda etapa.
-- A política antiga fica (sem privilégio ela não abre nada).
revoke all on public.user_recovery_codes from anon, authenticated;
grant all on public.user_recovery_codes to service_role;

-- ── 3. Gravar exige cargo ───────────────────────────────────────────────────
do $$
declare
  v_grupo record;
  v_tab text;
  v_regra text;
begin
  for v_grupo in
    select * from (values
      -- quem atende grava (viewer não)
      ('agent', array[
        'agent_inbox_items','commission_rules','commissions','contact_field_proposals','contacts',
        'crm_lead_activities','crm_lead_links','crm_lead_reactivations','financial_entries',
        'knowledge_searches','lead_checkpoints','lead_notes','lead_state','loyalty_ledger',
        'messages','sale_items','sales']),
      -- só quem gerencia
      ('manager', array[
        'account_plans','calendar_event_type_attendants','financial_accounts','meta_templates','payment_fee_settings',
        'payment_methods','phone_numbers','recurring_entries']),
      -- motor, filas, telemetria e auditoria: ninguém pelo navegador, só o servidor
      (null, array[
        'ai_agent_runs','ai_invocations','ai_router_decisions','api_audit_log','before_send_traces',
        'channel_knobs','channel_session_health','channel_session_warmup','crm_lead_risk_states',
        'crm_lead_scores','cron_jobs','demanda_conversas','demandas','disclosure_template_pointers',
        'disclosure_template_versions','flywheel_distiller_proposals','flywheel_judge_verdicts',
        'job_queue','judge_alignment_pool','lead_state_transitions','llm_calls','metrics','nuvemshop_products','orders','org_memory_entries','org_memory_pointers',
        'org_memory_versions','outbound_copies','pacing_ledger','playbook_pointers',
        'playbook_versions','promise_table_pointers','promise_table_versions',
        'reentry_knob_pointers','reentry_knob_versions','reentry_template_pointers',
        'reentry_template_versions','send_ledger','skill_activations','skill_pointers',
        'skill_versions','storage_redaction_queue'])
    ) as g(cargo, tabelas)
  loop
    v_regra := case when v_grupo.cargo is null then 'false'
      else format('(public.fn_is_platform_admin_full() or public.fn_role_at_least(organization_id, %L))', v_grupo.cargo) end;
    foreach v_tab in array v_grupo.tabelas loop
      if to_regclass('public.' || quote_ident(v_tab)) is null then continue; end if;
      execute format('drop policy if exists cargo_minimo_insert on public.%I', v_tab);
      execute format('drop policy if exists cargo_minimo_update on public.%I', v_tab);
      execute format('drop policy if exists cargo_minimo_delete on public.%I', v_tab);
      execute format('create policy cargo_minimo_insert on public.%I as restrictive for insert to authenticated with check (%s)', v_tab, v_regra);
      execute format('create policy cargo_minimo_update on public.%I as restrictive for update to authenticated using (%s) with check (%s)', v_tab, v_regra, v_regra);
      -- Dois casos em que a recusa é de um GATILHO, que só fala se a linha chegar até ele: a coluna
      -- de sistema do contato (o cargo é conferido pelo gatilho logo abaixo) e o turno interno de
      -- follow-up (na fila, a alteração é recusada em voz alta e o apagar de quem atende chega ao gatilho).
      if v_tab = 'contacts' then
        execute 'drop policy cargo_minimo_update on public.contacts';
      elsif v_tab = 'job_queue' then
        execute 'alter policy cargo_minimo_update on public.job_queue using (public.fn_role_at_least(organization_id, ''agent'')) with check (false)';
        execute 'create policy cargo_minimo_delete on public.job_queue as restrictive for delete to authenticated using (public.fn_is_platform_admin_full() or public.fn_role_at_least(organization_id, ''agent''))';
        continue;
      end if;
      execute format('create policy cargo_minimo_delete on public.%I as restrictive for delete to authenticated using (%s)', v_tab, v_regra);
    end loop;
  end loop;
end $$;

-- Contato: a edição de quem não atende não acontece (0 linhas, como numa política), e contato nunca
-- muda de empresa. `security invoker` de propósito: só vale para quem fala direto com o banco; dentro
-- das funções do servidor `current_user` é o dono delas. O nome vem depois, na ordem alfabética em que
-- os gatilhos disparam, do que guarda as colunas de sistema: a recusa dele sai primeiro.
create or replace function public.fn_contato_so_quem_atende_altera() returns trigger
language plpgsql set search_path to 'public' as $$
begin
  if current_user <> 'authenticated' then return new; end if;
  if new.organization_id is distinct from old.organization_id then
    raise exception 'contato_nao_muda_de_empresa' using errcode = '42501';
  end if;
  if public.fn_role_at_least(old.organization_id, 'agent') or public.fn_is_platform_admin_full() then
    return new;
  end if;
  return null;
end $$;
revoke execute on function public.fn_contato_so_quem_atende_altera() from public, anon, authenticated;
drop trigger if exists trg_contato_so_quem_atende_altera on public.contacts;
create trigger trg_contato_so_quem_atende_altera before update on public.contacts
  for each row execute function public.fn_contato_so_quem_atende_altera();

-- ── 4. Leitura só de quem gerencia: integrações, registros crus e bastidores ─
-- A regra é por CONJUNTO (as empresas em que a pessoa gerencia, uma conta por consulta): são tabelas
-- grandes, e perguntar o cargo linha a linha custaria segundos.
do $$
declare v_tab text;
begin
  foreach v_tab in array array[
    'tenant_integrations','webhook_events_log','webhook_sources','event_log','llm_calls',
    'ai_invocations','send_ledger','pacing_ledger','outbound_copies',
    'storage_redaction_queue','flywheel_distiller_proposals','flywheel_judge_verdicts',
    'judge_alignment_pool','nuvemshop_products']
  loop
    if to_regclass('public.' || quote_ident(v_tab)) is null then continue; end if;
    execute format('drop policy if exists cargo_minimo_select on public.%I', v_tab);
    execute format('create policy cargo_minimo_select on public.%I as restrictive for select to authenticated using ((select public.fn_is_platform_admin()) or organization_id in (select o from public.fn_user_org_ids() o where public.fn_role_at_least(o, ''manager'')))', v_tab);
  end loop;
end $$;

-- ── 5. Segredos cifrados fora do alcance do navegador ───────────────────────
-- O privilégio de SELECT passa a ser por COLUNA: todas, menos as listadas.
-- ⚠️ Coluna NOVA nestas tabelas nasce ILEGÍVEL para a pessoa logada. A migration que a criar
-- precisa dar `grant select (coluna) on public.<tabela> to authenticated`.
do $$
declare
  v_alvo record;
  v_colunas text;
begin
  for v_alvo in
    select * from (values
      ('channel_sessions', array['webhook_path_token','webhook_secret_encrypted','meta_token_encrypted','datafy_token_encrypted','zernio_token_encrypted']),
      ('external_db_connections', array['password_encrypted','password_iv','password_tag']),
      ('voip_trunk_settings', array['password_encrypted','password_iv','password_tag']),
      ('calendar_connections', array['oauth_access_token_encrypted','oauth_refresh_token_encrypted'])
    ) as a(tabela, segredos)
  loop
    if to_regclass('public.' || quote_ident(v_alvo.tabela)) is null then continue; end if;
    select string_agg(quote_ident(attname), ', ' order by attnum) into v_colunas
      from pg_attribute
     where attrelid = ('public.' || quote_ident(v_alvo.tabela))::regclass
       and attnum > 0 and not attisdropped and not (attname = any (v_alvo.segredos));
    execute format('revoke select on public.%I from anon, authenticated', v_alvo.tabela);
    execute format('grant select (%s) on public.%I to authenticated', v_colunas, v_alvo.tabela);
  end loop;
end $$;

-- ── 6. Arquivos: política da IA só quem gerencia; exportação LGPD só admin ───
do $$
begin
  drop policy if exists tenant_write_ai_policy on storage.objects;
  drop policy if exists tenant_delete_ai_policy on storage.objects;
  drop policy if exists tenant_read_lgpd_exports on storage.objects;
  create policy tenant_write_ai_policy on storage.objects for insert to authenticated
    with check (bucket_id = 'ai-policy' and public.fn_role_at_least((split_part(name, '/', 1))::uuid, 'manager'));
  create policy tenant_delete_ai_policy on storage.objects for delete to authenticated
    using (bucket_id = 'ai-policy' and public.fn_role_at_least((split_part(name, '/', 1))::uuid, 'manager'));
  create policy tenant_read_lgpd_exports on storage.objects for select to authenticated
    using (bucket_id = 'lgpd-exports' and public.fn_role_at_least((split_part(name, '/', 1))::uuid, 'admin'));
exception when insufficient_privilege then
  -- `storage.objects` pertence ao Storage; onde o `postgres` não manda nela, o resto não pode cair.
  raise warning '0736: sem permissão em storage.objects; as políticas de arquivo ficaram como estavam';
end $$;

notify pgrst, 'reload schema';
