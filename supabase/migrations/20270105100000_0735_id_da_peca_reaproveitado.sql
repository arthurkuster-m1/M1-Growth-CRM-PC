-- manifest: **ID da peça reaproveitado (0735).** O `numero` da peça passa a ser o menor livre na empresa: o de uma peça excluída volta a ser usado. As peças que existem não mudam. O contador `conteudo_numeracao` deixa de ser usado (fica, sem efeito). Idempotente.

-- 0735 — ID DA PEÇA: O MENOR NÚMERO LIVRE

create or replace function public.fn_conteudo_peca_numero()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    -- enquanto a peça existe, o ID não muda: só entra em quem ainda não tem
    new.numero := coalesce(old.numero, new.numero);
    return new;
  end if;
  -- uma criação por vez em cada empresa, para duas não pegarem o mesmo número
  perform pg_advisory_xact_lock(hashtextextended('conteudo_numero:' || new.organization_id::text, 0));
  select min(c.n) into new.numero
  from (
    select 1 as n
    union all
    select p.numero + 1 from public.conteudo_pecas p
    where p.organization_id = new.organization_id and p.numero is not null
  ) c
  where not exists (
    select 1 from public.conteudo_pecas x
    where x.organization_id = new.organization_id and x.numero = c.n
  );
  return new;
end;
$$;
revoke execute on function public.fn_conteudo_peca_numero() from public, anon, authenticated;

notify pgrst, 'reload schema';
