-- manifest: **Hora de postar (0733).** `conteudo_pecas.hora_prevista` guarda a hora marcada para publicar a peça, no fuso da empresa. Aditiva e idempotente; sem ela as peças e a tela Para postar abrem, só não guardam a hora.

-- 0733 — HORA DE POSTAR

alter table public.conteudo_pecas
  add column if not exists hora_prevista time;

notify pgrst, 'reload schema';
