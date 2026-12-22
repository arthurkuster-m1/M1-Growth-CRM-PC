-- manifest: **Catálogo de modelos: Gemini atual, com preço.** Acrescenta `gemini-3.8-flash` e `gemini-3.5-flash-lite` em `ai_models` e `ai_pricing`, passa o padrão do Google para o `gemini-3.5-flash-lite` e marca como descontinuados `gemini-2.0-flash` e a família 2.5 (somem dos seletores; as linhas e os preços ficam para o histórico de gasto).
--
-- 0723 — CATÁLOGO DE MODELOS: GEMINI ATUAL
--
-- Preços em centavos de dólar por 1M de tokens (faixa Standard paga), conferidos em 22/12/2026 em
-- ai.google.dev/gemini-api/docs/pricing. O gemini-3.8-flash custa 75/375 até 31/12/2026 e 150/750 a
-- partir de 01/01/2027: grava-se o de 2027, que erra para MAIS até lá e nunca para menos.

insert into public.ai_models
  (provider, model_id, display_name, description,
   input_price_per_million_cents, output_price_per_million_cents, supports_tools, supports_vision)
values
  ('google', 'gemini-3.8-flash', 'Gemini 3.8 Flash',
   'Recomendado para conversar com o cliente. Preço de 2027.', 150, 750, true, true),
  ('google', 'gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite',
   'O mais barato da linha atual do Gemini.', 30, 250, true, true)
on conflict (provider, model_id) do update set
  display_name = excluded.display_name,
  description = excluded.description,
  input_price_per_million_cents = excluded.input_price_per_million_cents,
  output_price_per_million_cents = excluded.output_price_per_million_cents,
  supports_tools = excluded.supports_tools,
  supports_vision = excluded.supports_vision,
  deprecated_at = null;

insert into public.ai_pricing
  (model, prompt_cents_per_million_tokens, completion_cents_per_million_tokens, notes)
values
  ('gemini-3.8-flash',      150, 750, 'catálogo 0723 — ai.google.dev 2026-12-22; preço a partir de 2027-01-01'),
  ('gemini-3.5-flash-lite',  30, 250, 'catálogo 0723 — ai.google.dev 2026-12-22')
on conflict (model) do update set
  prompt_cents_per_million_tokens = excluded.prompt_cents_per_million_tokens,
  completion_cents_per_million_tokens = excluded.completion_cents_per_million_tokens,
  notes = excluded.notes,
  superseded_at = null;

-- O índice de um padrão por provedor é imediato: primeiro limpa, depois marca.
update public.ai_models set is_default_for_provider = false
 where provider = 'google' and is_default_for_provider and model_id <> 'gemini-3.5-flash-lite';
update public.ai_models set is_default_for_provider = true
 where provider = 'google' and model_id = 'gemini-3.5-flash-lite' and not is_default_for_provider;

-- Desligados ou fechados para contas novas pelo Google.
update public.ai_models set deprecated_at = now()
 where provider = 'google' and deprecated_at is null
   and model_id in ('gemini-2.0-flash', 'gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-2.5-flash-lite');
