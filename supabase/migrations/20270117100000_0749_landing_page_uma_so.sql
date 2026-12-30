-- manifest: **A landing page da campanha e a de Meu site são a mesma (0749).** Nome, link e situação passam a mudar juntos: `demand_campaign_landing_pages` ↔ `landing_pages`, por gatilhos. Toda LP de campanha tem ficha desde que nasce, mesmo sem link (antes a ficha só surgia com o link, e guardava o nome daquele instante, "Nova landing page"). As que já estavam diferentes são acertadas aqui. Aditiva e idempotente; sem ela as duas telas seguem abrindo, só que cada uma com o seu nome.

-- 0749 — A LANDING PAGE É UMA SÓ

-- O nome com que o botão "Nova landing page" cria a página: nunca vale mais que um nome escrito.
create or replace function public.fn_lp_nome_de_fabrica(p_nome text)
returns boolean language sql immutable set search_path to 'pg_catalog' as $$
  select lower(btrim(coalesce(p_nome, ''))) in ('', 'nova landing page')
$$;
revoke all on function public.fn_lp_nome_de_fabrica(text) from public, anon;
grant execute on function public.fn_lp_nome_de_fabrica(text) to authenticated, service_role;

-- A situação da ficha nas três da campanha. Ideia e construção não têm par: a campanha fica como está.
create or replace function public.fn_lp_situacao_na_campanha(p_status text)
returns text language sql immutable set search_path to 'pg_catalog' as $$
  select case p_status when 'no_ar' then 'ativo' when 'pausada' then 'pausado' when 'encerrada' then 'encerrado' end
$$;
revoke all on function public.fn_lp_situacao_na_campanha(text) from public, anon;
grant execute on function public.fn_lp_situacao_na_campanha(text) to authenticated, service_role;

-- ── Da campanha para a ficha ────────────────────────────────────────────────────────────────────
-- A da 0740, e mais: a página sem link também ganha ficha, e quem entra numa ficha que já existe usa o
-- nome e a situação dela.
create or replace function public.fn_lp_da_campanha_liga()
returns trigger language plpgsql set search_path to 'public', 'pg_temp' as $$
declare
  v_chave text;
  v_ficha uuid;
  v_antes uuid := new.landing_page_id;
  v_nome text;
  v_status text;
begin
  -- Escolheu uma ficha pronta sem repetir o link: o link é o da ficha.
  if new.landing_page_id is not null and btrim(new.url) = '' then
    select coalesce(nullif(p.url, ''), new.url) into new.url from public.landing_pages p
     where p.organization_id = new.organization_id and p.id = new.landing_page_id;
    new.url := coalesce(new.url, '');
  end if;
  v_chave := public.fn_lp_chave_do_link(new.url);

  if v_chave = '' then
    v_ficha := new.landing_page_id;
  else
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
  end if;

  if v_ficha is null then
    insert into public.landing_pages (organization_id, name, url, status, created_by)
    values (new.organization_id, new.name, new.url,
      case when v_chave = '' then 'ideia'
           when new.status = 'pausado' then 'pausada'
           when new.status = 'encerrado' then 'encerrada'
           else 'no_ar' end,
      new.created_by)
    on conflict (organization_id, link_key) where link_key <> '' do nothing
    returning id into v_ficha;
    if v_ficha is null then
      select p.id into v_ficha from public.landing_pages p
       where p.organization_id = new.organization_id and p.link_key = v_chave;
    end if;
  elsif tg_op = 'INSERT' or v_ficha is distinct from v_antes then
    -- Entrou numa página que já existia: vale o nome dela, a não ser que ainda seja o de fábrica.
    select p.name, public.fn_lp_situacao_na_campanha(p.status) into v_nome, v_status
      from public.landing_pages p
     where p.organization_id = new.organization_id and p.id = v_ficha;
    if not public.fn_lp_nome_de_fabrica(v_nome) then new.name := v_nome; end if;
    new.status := coalesce(v_status, new.status);
  end if;
  new.landing_page_id := v_ficha;
  return new;
end;
$$;
revoke all on function public.fn_lp_da_campanha_liga() from public, anon, authenticated;

-- A ficha que nasceu na campanha e nunca foi usada: sem link, sem planejamento, sem webhook, em nenhuma
-- campanha. Some junto com a LP que a criou, em vez de sobrar em Meu site.
create or replace function public.fn_lp_tira_ficha_em_branco(p_org uuid, p_ficha uuid)
returns void language sql set search_path to 'public', 'pg_temp' as $$
  delete from public.landing_pages p
   where p.organization_id = p_org and p.id = p_ficha
     and p.url = '' and p.status = 'ideia' and p.objetivo = ''
     and p.estrutura = '[]'::jsonb and p.anotacoes = '[]'::jsonb
     and p.prompts = '[]'::jsonb and p.tecnico = '{}'::jsonb
     and not exists (select 1 from public.demand_campaign_landing_pages c
                      where c.organization_id = p_org and c.landing_page_id = p.id)
$$;
revoke all on function public.fn_lp_tira_ficha_em_branco(uuid, uuid) from public, anon;
grant execute on function public.fn_lp_tira_ficha_em_branco(uuid, uuid) to authenticated, service_role;

create or replace function public.fn_lp_da_campanha_leva_os_dados()
returns trigger language plpgsql set search_path to 'public', 'pg_temp' as $$
begin
  if tg_op = 'DELETE' then
    if old.landing_page_id is not null then
      perform public.fn_lp_tira_ficha_em_branco(old.organization_id, old.landing_page_id);
    end if;
    return null;
  end if;
  if tg_op = 'UPDATE' and old.landing_page_id is not null
     and new.landing_page_id is distinct from old.landing_page_id then
    perform public.fn_lp_tira_ficha_em_branco(old.organization_id, old.landing_page_id);
  end if;
  if new.landing_page_id is null then return null; end if;

  if tg_op = 'INSERT' or new.name is distinct from old.name then
    update public.landing_pages p set name = new.name
     where p.organization_id = new.organization_id and p.id = new.landing_page_id and p.name <> new.name;
  end if;
  if tg_op = 'UPDATE' then
    -- Página dividida: parar numa campanha não a tira do ar nas outras.
    if new.status is distinct from old.status then
      update public.landing_pages p
         set status = case new.status when 'pausado' then 'pausada' when 'encerrado' then 'encerrada' else 'no_ar' end
       where p.organization_id = new.organization_id and p.id = new.landing_page_id
         and public.fn_lp_situacao_na_campanha(p.status) is distinct from new.status
         and not exists (select 1 from public.demand_campaign_landing_pages o
                          where o.organization_id = new.organization_id
                            and o.landing_page_id = p.id and o.id <> new.id);
    end if;
    -- Ganhou o link na campanha: deixou de ser só uma ideia.
    if old.url = '' and new.url <> '' and new.status = 'ativo' then
      update public.landing_pages p set status = 'no_ar'
       where p.organization_id = new.organization_id and p.id = new.landing_page_id and p.status = 'ideia';
    end if;
  end if;
  return null;
end;
$$;
revoke all on function public.fn_lp_da_campanha_leva_os_dados() from public, anon, authenticated;

-- ── Da ficha para as campanhas ──────────────────────────────────────────────────────────────────
create or replace function public.fn_lp_leva_os_dados_as_campanhas()
returns trigger language plpgsql set search_path to 'public', 'pg_temp' as $$
begin
  if new.name is distinct from old.name then
    update public.demand_campaign_landing_pages c set name = new.name
     where c.organization_id = new.organization_id and c.landing_page_id = new.id and c.name <> new.name;
  end if;
  if new.status is distinct from old.status
     and public.fn_lp_situacao_na_campanha(new.status) is not null then
    -- Só acompanha quem estava igual à ficha: a campanha que já encerrou a página não a religa.
    update public.demand_campaign_landing_pages c
       set status = public.fn_lp_situacao_na_campanha(new.status)
     where c.organization_id = new.organization_id and c.landing_page_id = new.id
       and c.status <> public.fn_lp_situacao_na_campanha(new.status)
       and (new.status = 'encerrada'
            or c.status = coalesce(public.fn_lp_situacao_na_campanha(old.status), 'ativo'));
  end if;
  return null;
end;
$$;
revoke all on function public.fn_lp_leva_os_dados_as_campanhas() from public, anon, authenticated;

-- ── Acerta o que já existe (antes dos gatilhos novos; na segunda vez não acha nada) ─────────────
-- LP de campanha sem link e sem ficha: ganha a dela.
do $$
declare
  r record;
  v_id uuid;
begin
  for r in select c.id, c.organization_id, c.name, c.created_by, c.created_at
             from public.demand_campaign_landing_pages c
            where c.landing_page_id is null and public.fn_lp_chave_do_link(c.url) = ''
            order by c.created_at
  loop
    insert into public.landing_pages (organization_id, name, created_by, created_at)
    values (r.organization_id, r.name, r.created_by, r.created_at) returning id into v_id;
    update public.demand_campaign_landing_pages set landing_page_id = v_id where id = r.id;
  end loop;
end $$;
-- Vale o nome da campanha quando a ficha nasceu dela ou ainda tem o nome de fábrica; a página que veio de
-- Meu site mantém o seu.
update public.landing_pages p set name = c.name
  from (
    select distinct on (u.landing_page_id) u.organization_id, u.landing_page_id, u.name, u.created_at
      from public.demand_campaign_landing_pages u
     where u.landing_page_id is not null and not public.fn_lp_nome_de_fabrica(u.name)
     order by u.landing_page_id, (u.status = 'ativo') desc, u.updated_at desc
  ) c
 where p.organization_id = c.organization_id and p.id = c.landing_page_id and p.name <> c.name
   and (public.fn_lp_nome_de_fabrica(p.name) or p.created_at >= c.created_at);
update public.demand_campaign_landing_pages c set name = p.name
  from public.landing_pages p
 where p.organization_id = c.organization_id and p.id = c.landing_page_id and p.name <> c.name;

drop trigger if exists trg_demand_campaign_lps_leva_os_dados on public.demand_campaign_landing_pages;
create trigger trg_demand_campaign_lps_leva_os_dados
  after insert or update or delete on public.demand_campaign_landing_pages
  for each row execute function public.fn_lp_da_campanha_leva_os_dados();
drop trigger if exists trg_landing_pages_leva_os_dados on public.landing_pages;
create trigger trg_landing_pages_leva_os_dados
  after update of name, status on public.landing_pages
  for each row execute function public.fn_lp_leva_os_dados_as_campanhas();

notify pgrst, 'reload schema';
