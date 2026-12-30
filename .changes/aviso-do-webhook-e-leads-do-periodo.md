---
impacto: exige_acao
secao: corrigido
titulo: O lead conta na campanha e na landing page, e o aviso dele abre no CRM
---

- **Contagem:** o lead que chega antes do início ou depois do fim da campanha agora aparece no "Estado atual", nas landing pages, nos criativos e na origem dos leads. O formulário que não informa a página é ligado à única da campanha, ou à única daquele site.
- **Avisos:** cada webhook da campanha tem a chave "Notificar quando chegar lead novo". O aviso abre a ficha do lead no CRM, não mais o funil antigo, e o pop-up ganhou visual novo.

## Requer atenção

Atualize o banco: a migration 0750 cria a chave dos avisos, corrige o "Estado atual" e liga à landing
page os leads que ficaram sem ela (o `update.sh` aplica o `baseline.sql`). Sem ela, a chave não grava
e o "Estado atual" continua contando só dentro das datas.
