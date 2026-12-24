-- manifest: **Guia, prompts editados pela agência (0739).** `plataforma_guia_prompts` guarda o texto que a agência escreveu no lugar do prompt padrão de cada página da Estratégia. Vale para todas as empresas da instalação. Linha existe = prompt editado; apagar a linha devolve o padrão, que mora em código (lib/guia/prompts-do-metodo.ts). Só o super-admin da plataforma grava; o servidor lê com a chave de serviço e entrega a quem pode copiar o prompt. Aditiva e idempotente; sem ela os prompts padrão funcionam e só não dá para editar.

-- 0739 — GUIA: PROMPTS EDITÁVEIS PELA AGÊNCIA

create table if not exists public.plataforma_guia_prompts (
  -- O id do prompt em lib/guia/prompts.ts ("persona", "concorrente"…).
  id text primary key check (id ~ '^[a-z][a-z0-9-]{1,59}$'),
  texto text not null check (length(btrim(texto)) >= 40 and length(texto) <= 20000),
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now()
);

alter table public.plataforma_guia_prompts enable row level security;
drop policy if exists plataforma_guia_prompts_plataforma on public.plataforma_guia_prompts;
create policy plataforma_guia_prompts_plataforma on public.plataforma_guia_prompts
  using (public.fn_is_platform_admin_full())
  with check (public.fn_is_platform_admin_full());
revoke all on public.plataforma_guia_prompts from anon;
grant select, insert, update, delete on public.plataforma_guia_prompts to authenticated;

notify pgrst, 'reload schema';
