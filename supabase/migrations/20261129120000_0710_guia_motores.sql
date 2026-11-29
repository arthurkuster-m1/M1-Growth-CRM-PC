-- manifest: **Guia, motores de aquisição (0710).** `guia_motores`: os motores que a empresa ligou (tráfego pago, orgânico, prospecção, busca, blog, influenciadores, afiliados etc.), cada um com responsável, meta, verba de teste e janela de medição. Linha existe = motor ligado. O catálogo dos motores e a recomendação moram em código (lib/guia/). RLS: só gerente ou acima da empresa (e a agência). Sem função nova, sem trigger.

-- 0710 — GUIA: OS MOTORES DE AQUISIÇÃO LIGADOS (docs/PLANO-TRILHA-FASE-0-E-1-M1.md)
--
-- A lista de motores e a recomendação moram em código (lib/guia/trilha.ts e lib/guia/motores.ts).
-- O banco guarda só o que a agência decidiu: que motor está ligado, com quem e com que meta.
-- Regra da casa: motor ligado precisa de responsável e de meta (a API exige o responsável; a meta é
-- obrigatória aqui). Se a pessoa for removida da equipe o vínculo fica vazio e o motor continua ligado.

create table if not exists public.guia_motores (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  motor_id text not null check (motor_id in (
    'pago', 'organico', 'fria', 'quente', 'busca', 'blog', 'influenciadores', 'afiliados',
    'parcerias', 'email', 'video', 'eventos', 'comunidade', 'marketplaces', 'reativacao'
  )),
  responsavel_id uuid references auth.users(id) on delete set null,
  meta text not null check (length(btrim(meta)) > 0 and length(meta) <= 300),
  -- Quanto o motor pode gastar enquanto está em teste, antes de provar o custo por cliente.
  verba_teste_cents bigint check (verba_teste_cents is null or verba_teste_cents >= 0),
  -- Quantos dias o motor roda antes de ser julgado (padrão 30; a testar na prática).
  janela_dias integer not null default 30 check (janela_dias between 7 and 180),
  ligado_em timestamptz not null default now(),
  ligado_por uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (organization_id, motor_id)
);

-- RLS: gerente ou acima (a agência entra por ser platform admin ou membro)
alter table public.guia_motores enable row level security;
drop policy if exists guia_motores_select on public.guia_motores;
create policy guia_motores_select on public.guia_motores for select using (
  ((organization_id in (select public.fn_user_org_ids()))
   and public.fn_role_at_least(organization_id, 'manager'))
  or public.fn_is_platform_admin());
drop policy if exists guia_motores_write on public.guia_motores;
create policy guia_motores_write on public.guia_motores
  using (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids()))
        and public.fn_role_at_least(organization_id, 'manager')))
  with check (public.fn_is_platform_admin_full()
    or ((organization_id in (select public.fn_user_org_ids()))
        and public.fn_role_at_least(organization_id, 'manager')));
revoke all on public.guia_motores from anon;
grant select, insert, update, delete on public.guia_motores to authenticated;

notify pgrst, 'reload schema';
