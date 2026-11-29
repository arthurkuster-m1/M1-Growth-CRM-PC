-- manifest: **Guia, Raio-X do cliente (0711).** `guia_raio_x_campos`: o texto que a agência escreveu à mão num campo do Raio-X (os 13 dados brutos do cliente que vão no Dossiê e em todos os prompts). Linha existe = campo editado à mão; o texto automático é calculado das respostas da Fase 0 em código (lib/guia/raio-x.ts) e nunca é sobrescrito por uma edição. RLS: só gerente ou acima da empresa (e a agência). Sem função nova, sem trigger.

-- 0711 — GUIA: RAIO-X DO CLIENTE EDITADO À MÃO (docs/PLANO-TRILHA-FASE-0-E-1-M1.md)
--
-- O Raio-X é gerado das respostas das perguntas iniciais. O banco guarda só o que alguém corrigiu à
-- mão; apagar a linha devolve o campo ao texto automático.

create table if not exists public.guia_raio_x_campos (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  campo text not null check (campo in (
    'nicho', 'produto', 'oferta', 'ticket', 'faturamento', 'meta', 'icp', 'dor',
    'objecoes', 'concorrentes', 'gargalo', 'estrutura', 'verba'
  )),
  texto text not null check (length(btrim(texto)) > 0 and length(texto) <= 4000),
  editado_por uuid references auth.users(id) on delete set null,
  editado_em timestamptz not null default now(),
  primary key (organization_id, campo)
);

-- RLS: gerente ou acima (a agência entra por ser platform admin ou membro)
alter table public.guia_raio_x_campos enable row level security;
drop policy if exists guia_raio_x_campos_select on public.guia_raio_x_campos;
create policy guia_raio_x_campos_select on public.guia_raio_x_campos for select using (
  ((organization_id in (select public.fn_user_org_ids()))
   and public.fn_role_at_least(organization_id, 'manager'))
  or public.fn_is_platform_admin());
drop policy if exists guia_raio_x_campos_write on public.guia_raio_x_campos;
create policy guia_raio_x_campos_write on public.guia_raio_x_campos
  using (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids()))
        and public.fn_role_at_least(organization_id, 'manager')))
  with check (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids()))
        and public.fn_role_at_least(organization_id, 'manager')));
revoke all on public.guia_raio_x_campos from anon;
grant select, insert, update, delete on public.guia_raio_x_campos to authenticated;

notify pgrst, 'reload schema';
