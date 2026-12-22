-- manifest: **A peça crua é só da agência (0728).** A política de leitura de `conteudo_pecas` deixava qualquer membro da empresa ler a LINHA INTEIRA das peças enviadas; com o próprio login e uma consulta direta, o cliente alcançava as anotações internas do roteiro, o recado para a IA, a origem e a prioridade. Agora só gerente ou acima lê a tabela (e `conteudo_config`, que guarda o recado padrão para a IA). As telas do cliente não mudam: o servidor lê por ele, na empresa já conferida, e entrega a versão limpa. Só troca políticas; não mexe em dado. Idempotente. O app funciona antes e depois de aplicá-la.

-- 0728 — A PEÇA CRUA É SÓ DA AGÊNCIA

drop policy if exists conteudo_pecas_select on public.conteudo_pecas;
create policy conteudo_pecas_select on public.conteudo_pecas for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
    )
  );

drop policy if exists conteudo_config_select on public.conteudo_config;
create policy conteudo_config_select on public.conteudo_config for select to authenticated
  using (
    public.fn_is_platform_admin()
    or (
      organization_id in (select public.fn_user_org_ids())
      and public.fn_role_at_least(organization_id, 'manager')
    )
  );

notify pgrst, 'reload schema';
