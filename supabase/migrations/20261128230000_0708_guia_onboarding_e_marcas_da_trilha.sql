-- manifest: **Guia, Fase 0 e trilha (0708).** `guia_onboarding` (as respostas das perguntas iniciais, uma linha por empresa; `liberado_em` marca quando as obrigatórias foram respondidas e `exigida` liga a trava do app, desligada por padrão) e `guia_trilha_marcas` (o que a agência marcou à mão na trilha: ação ou configuração feita; linha existe = feito). O catálogo da trilha e das perguntas mora em código (lib/guia/). RLS: só gerente ou acima da empresa (e a agência). Sem função nova, sem trigger.

-- 0708 — GUIA: FASE 0 (PERGUNTAS INICIAIS) E MARCAS DA TRILHA (docs/PLANO-TRILHA-FASE-0-E-1-M1.md)
--
-- As perguntas, a trilha e o diagnóstico moram em código (lib/guia/) e são recalculados a cada leitura.
-- O banco guarda só o que o código não sabe: o que o cliente respondeu e o que alguém marcou à mão.

-- ── 1. As respostas das perguntas iniciais (uma linha por empresa) ────────────────────────────
create table if not exists public.guia_onboarding (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  -- Mapa id da pergunta → { valor, naoSei, por }. A forma é validada na API (lib/guia/onboarding.ts).
  respostas jsonb not null default '{}'::jsonb
    check (jsonb_typeof(respostas) = 'object' and pg_column_size(respostas) <= 300000),
  -- Quando as perguntas obrigatórias foram todas respondidas (a API calcula; nulo = ainda não).
  liberado_em timestamptz,
  -- Liga a trava do app (só a Fase 0 aparece até liberar). Desligada por padrão: empresa que já
  -- usa o app não pode ser trancada de fora por uma atualização.
  exigida boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── 2. As marcas à mão na trilha: linha existe = ação (ou configuração) feita ─────────────────
create table if not exists public.guia_trilha_marcas (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  -- Id da ação ("F1.ON.01") ou de uma configuração dela ("F1.ON.01.c2"): ver lib/guia/trilha.ts.
  item_id text not null check (item_id ~ '^F[123]\.[A-Z]{2}\.[0-9]{2}(\.c[0-9]{1,2})?$'),
  marcado_em timestamptz not null default now(),
  marcado_por uuid references auth.users(id) on delete set null,
  primary key (organization_id, item_id)
);

-- ── 3. RLS: gerente ou acima (a agência entra por ser platform admin ou membro) ───────────────
do $$
declare t text;
begin
  foreach t in array array['guia_onboarding', 'guia_trilha_marcas'] loop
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
