-- manifest: **Configuração do Guia, ordem das tarefas (0717).** `plataforma_guia_acoes.posicao`: a posição que a agência deu a uma tarefa dentro da sua fase e área (1, 2, 3…). Vazio = a posição do catálogo. Só uma coluna; sem função nova, sem trigger.

-- 0717 — CONFIGURAÇÃO DO GUIA: REORDENAR TAREFAS

alter table public.plataforma_guia_acoes
  add column if not exists posicao numeric check (posicao is null or (posicao >= 0 and posicao <= 100000));

notify pgrst, 'reload schema';
