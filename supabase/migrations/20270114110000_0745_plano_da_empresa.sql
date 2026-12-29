-- manifest: organizations.plano (essencial|completo, nasce completo): o que a empresa contratou. Só muda quais telas e APIs abrem; nenhum dado é apagado ao trocar.
--
-- Quem escreve: só o administrador da plataforma (a policy de UPDATE de `organizations` já é só
-- dele) e o servidor, pela rota PATCH /api/v1/admin/tenants/[id]. A empresa não troca o próprio plano.
alter table public.organizations
  add column if not exists plano text not null default 'completo';

alter table public.organizations drop constraint if exists organizations_plano_check;
alter table public.organizations add constraint organizations_plano_check
  check (plano in ('essencial', 'completo'));

comment on column public.organizations.plano is
  'O plano contratado: essencial (Início, Agenda, Clientes, Kanban e Meu site) ou completo (tudo). As regras moram em lib/plano/planos.ts. Trocar não apaga nada.';

-- O plano da empresa que a SESSÃO está usando, para o porteiro das páginas (proxy.ts). A escolha da
-- empresa segue lib/auth/server.ts: o acompanhamento da agência vence; depois a empresa pedida (só
-- se a pessoa for dela); sem isso, a primeira que opera.
create or replace function public.fn_plano_da_sessao(p_org uuid)
returns text language sql stable security definer set search_path = public as $f$
  select o.plano
    from public.organizations o
   where o.id = coalesce(
     (select (s ->> 'organization_id')::uuid
        from (select public.fn_support_context() as s) c
       where s ->> 'status' = 'active'),
     (select uo.organization_id
        from public.user_organizations uo
        join public.organizations x on x.id = uo.organization_id
       where uo.user_id = auth.uid() and uo.revoked_at is null
       order by (uo.organization_id is not distinct from p_org) desc,
                (x.status = 'active') desc,
                uo.accepted_at asc nulls first,
                uo.organization_id
       limit 1)
   );
$f$;
revoke all on function public.fn_plano_da_sessao(uuid) from public, anon;
grant execute on function public.fn_plano_da_sessao(uuid) to authenticated, service_role;

notify pgrst, 'reload schema';
