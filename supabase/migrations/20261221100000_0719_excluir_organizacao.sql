-- manifest: **Excluir empresa de vez (0719).** `fn_excluir_organizacao(p_org)`: apaga a organização e tudo que é dela (contatos, conversas, funis, tarefas, campanhas, histórico) numa transação só. Tenta a cascata normal; se algum `on delete restrict` barrar, apaga tabela a tabela (as que têm `organization_id`) em rodadas até não sobrar dependência. Se algo ainda impedir, a transação volta inteira e nada é apagado. Só o `service_role` executa (a rota `DELETE /api/v1/admin/tenants/[id]` confere o super-admin, o MFA e o nome digitado).

create or replace function public.fn_excluir_organizacao(p_org uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  r record;
  rodada int;
  barradas int;
begin
  if not exists (select 1 from public.organizations where id = p_org) then
    return jsonb_build_object('deleted', false, 'motivo', 'not_found');
  end if;

  -- Caminho normal: a cascata das chaves estrangeiras.
  begin
    delete from public.organizations where id = p_org;
    return jsonb_build_object('deleted', true, 'via', 'cascata');
  exception when foreign_key_violation or restrict_violation then
    null; -- um `on delete restrict` barrou: cai no plano B
  end;

  -- Plano B: apaga tabela a tabela, em rodadas, até as dependências se resolverem.
  for rodada in 1..8 loop
    barradas := 0;
    for r in
      select c.table_name
      from information_schema.columns c
      join information_schema.tables t
        on t.table_schema = c.table_schema and t.table_name = c.table_name
      where c.table_schema = 'public'
        and c.column_name = 'organization_id'
        and t.table_type = 'BASE TABLE'
        and c.table_name <> 'organizations'
    loop
      begin
        execute format('delete from public.%I where organization_id = $1', r.table_name) using p_org;
      exception when foreign_key_violation or restrict_violation then
        barradas := barradas + 1;
      end;
    end loop;
    exit when barradas = 0;
  end loop;

  delete from public.organizations where id = p_org; -- se ainda houver dependência, falha e volta tudo
  return jsonb_build_object('deleted', true, 'via', 'tabela_a_tabela');
end;
$$;

revoke execute on function public.fn_excluir_organizacao(uuid) from public, anon, authenticated;
grant execute on function public.fn_excluir_organizacao(uuid) to service_role;

notify pgrst, 'reload schema';
