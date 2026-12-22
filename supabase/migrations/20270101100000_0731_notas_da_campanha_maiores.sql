-- manifest: **Notas da campanha maiores (0731).** As notas (`demand_campaigns.description`) e o diário (`demand_campaign_notes.body`) guardam o documento do editor de anotações (JSON), que ocupa mais que o texto: o teto passa de 20.000 para 200.000 caracteres. Só alarga dois limites; nenhum dado muda. Idempotente. No `baseline.sql` os limites foram trocados no lugar, porque reaplicar o teto antigo falharia numa instalação que já tem nota maior.

-- 0731 — NOTAS DA CAMPANHA MAIORES

alter table public.demand_campaigns drop constraint if exists demand_campaigns_texts_check;
alter table public.demand_campaigns add constraint demand_campaigns_texts_check
  check (length(description) <= 200000 and length(idea) <= 4000 and length(objective) <= 2000
         and length(platform) <= 40 and length(sheet_url) <= 500);

alter table public.demand_campaign_notes drop constraint if exists demand_campaign_notes_body_check;
alter table public.demand_campaign_notes add constraint demand_campaign_notes_body_check
  check (length(btrim(body)) between 1 and 200000);

notify pgrst, 'reload schema';
