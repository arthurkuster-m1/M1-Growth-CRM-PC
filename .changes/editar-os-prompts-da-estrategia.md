---
impacto: exige_acao
secao: adicionado
titulo: Dá para editar os prompts da Estratégia dentro do app
---

Na janela "Prompt para a IA" de cada página, e em Dossiê e IA, a agência tem o botão "Editar prompt":
muda o texto ali mesmo e volta ao padrão quando quiser. A mudança vale para todos os clientes. Os
prompts padrão foram reescritos e ficaram mais completos, e a página de Estratégia abre com o plano
de 90 dias em três pilares (oferta, geração de demanda e comercial). Os modelos de persona, pesquisa de
mercado e planejamento ganharam as partes que os prompts pedem; páginas já escritas não mudam.

## Requer atenção

Atualize o banco: a migration 0739 cria a tabela dos prompts editados (o `update.sh` aplica o
`baseline.sql`). Sem ela, os prompts padrão funcionam e só não dá para editar.
