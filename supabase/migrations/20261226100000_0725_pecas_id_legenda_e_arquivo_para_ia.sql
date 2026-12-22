-- manifest: **Peças de conteúdo: ID, legenda separada e arquivo para a IA (0725).** `conteudo_pecas` ganha `numero` (sequencial por empresa, dado pelo banco, nunca muda nem se repete; a tela mostra com a sigla do formato, ex.: VC-0014), `legenda` (separada do roteiro), `producao` (como a peça vai ser feita) e `instrucoes` (o recado para a IA, interno). `conteudo_config` ganha `instrucoes_padrao`, que valem para todas as peças. O contador mora em `conteudo_numeracao`, sem acesso de fora. Aditiva e idempotente.

-- 0725 — PEÇAS: ID, LEGENDA E ARQUIVO PARA A IA

alter table public.conteudo_pecas
  add column if not exists numero integer,
  add column if not exists legenda text,
  add column if not exists producao text,
  add column if not exists instrucoes text;
alter table public.conteudo_config
  add column if not exists instrucoes_padrao text;

alter table public.conteudo_pecas drop constraint if exists conteudo_pecas_legenda_check;
alter table public.conteudo_pecas add constraint conteudo_pecas_legenda_check
  check (legenda is null or length(legenda) <= 10000);
alter table public.conteudo_pecas drop constraint if exists conteudo_pecas_producao_check;
alter table public.conteudo_pecas add constraint conteudo_pecas_producao_check
  check (producao is null or producao in ('gravado', 'animacao', 'video_3d', 'video_ia', 'arte'));
alter table public.conteudo_pecas drop constraint if exists conteudo_pecas_instrucoes_check;
alter table public.conteudo_pecas add constraint conteudo_pecas_instrucoes_check
  check (instrucoes is null or length(instrucoes) <= 20000);
alter table public.conteudo_config drop constraint if exists conteudo_config_instrucoes_check;
alter table public.conteudo_config add constraint conteudo_config_instrucoes_check
  check (instrucoes_padrao is null or length(instrucoes_padrao) <= 20000);

-- O último número dado em cada empresa. Só a função abaixo mexe aqui.
create table if not exists public.conteudo_numeracao (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  ultimo integer not null default 0
);
alter table public.conteudo_numeracao enable row level security;
revoke all on public.conteudo_numeracao from anon, authenticated;
grant all on public.conteudo_numeracao to service_role;

create or replace function public.fn_conteudo_peca_numero()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' then
    -- o ID é para sempre: só entra em quem ainda não tem
    new.numero := coalesce(old.numero, new.numero);
    return new;
  end if;
  insert into public.conteudo_numeracao as n (organization_id, ultimo)
    values (new.organization_id, 1)
    on conflict (organization_id) do update set ultimo = n.ultimo + 1
    returning n.ultimo into new.numero;
  return new;
end;
$$;
revoke execute on function public.fn_conteudo_peca_numero() from public, anon, authenticated;

-- As peças que já existem recebem o número pela ordem em que foram criadas.
with novos as (
  select p.id,
         coalesce((select max(x.numero) from public.conteudo_pecas x
                   where x.organization_id = p.organization_id), 0)
         + row_number() over (partition by p.organization_id order by p.created_at, p.id) as numero
  from public.conteudo_pecas p
  where p.numero is null
)
update public.conteudo_pecas p set numero = novos.numero from novos where novos.id = p.id;

insert into public.conteudo_numeracao as n (organization_id, ultimo)
  select organization_id, max(numero) from public.conteudo_pecas group by organization_id
  on conflict (organization_id) do update set ultimo = greatest(n.ultimo, excluded.ultimo);

drop trigger if exists trg_conteudo_pecas_numero on public.conteudo_pecas;
create trigger trg_conteudo_pecas_numero before insert or update of numero on public.conteudo_pecas
  for each row execute function public.fn_conteudo_peca_numero();

create unique index if not exists conteudo_pecas_org_numero_uniq
  on public.conteudo_pecas (organization_id, numero);

notify pgrst, 'reload schema';
