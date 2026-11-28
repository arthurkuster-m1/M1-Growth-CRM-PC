-- manifest: **Guia, tarefas da trilha (0709).** `guia_trilha_tarefas` (qual tarefa de Tarefas nasceu de qual ação da trilha: uma por ação, para gerar a fase sem duplicar) e `guia_trilha_fases` (a data em que cada fase da empresa começou, base dos prazos). O catálogo da trilha mora em código (lib/guia/). RLS: só gerente ou acima da empresa (e a agência). Sem função nova, sem trigger.

-- 0709 — GUIA: TAREFAS GERADAS PELA TRILHA E INÍCIO DAS FASES (docs/PLANO-TRILHA-FASE-0-E-1-M1.md)
--
-- A trilha e as contas dos prazos moram em código (lib/guia/). O banco guarda só o vínculo entre a
-- ação e a tarefa que ela gerou, e quando cada fase começou.

-- ── 1. Uma tarefa por ação da trilha ──────────────────────────────────────────────────────────
create table if not exists public.guia_trilha_tarefas (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- Id da ação ("F1.ON.01"): ver lib/guia/trilha.ts.
  acao_id text not null check (acao_id ~ '^F[123]\.[A-Z]{2}\.[0-9]{2}$'),
  -- Se a tarefa for apagada o vínculo fica sem tarefa e a ação pode gerar outra.
  task_id uuid references public.crm_tasks(id) on delete set null,
  criada_em timestamptz not null default now(),
  criada_por uuid references auth.users(id) on delete set null,
  primary key (organization_id, acao_id)
);

-- ── 2. O dia em que cada fase começou ─────────────────────────────────────────────────────────
create table if not exists public.guia_trilha_fases (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  fase smallint not null check (fase in (1, 2, 3)),
  iniciada_em date not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (organization_id, fase)
);

-- ── 3. RLS: gerente ou acima (a agência entra por ser platform admin ou membro) ───────────────
do $$
declare t text;
begin
  foreach t in array array['guia_trilha_tarefas', 'guia_trilha_fases'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_select', t);
    execute format($p$create policy %I on public.%I for select using (
      ((organization_id in (select public.fn_user_org_ids()))
       and public.fn_role_at_least(organization_id, 'manager'))
      or public.fn_is_platform_admin())$p$, t || '_select', t);
    execute format('drop policy if exists %I on public.%I', t || '_write', t);
    execute format($p$create policy %I on public.%I
      using (public.fn_is_platform_admin_full()
        or ((organization_id in (select public.fn_user_org_ids()))
            and public.fn_role_at_least(organization_id, 'manager')))
      with check (public.fn_is_platform_admin_full()
        or ((organization_id in (select public.fn_user_org_ids()))
            and public.fn_role_at_least(organization_id, 'manager')))$p$, t || '_write', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
