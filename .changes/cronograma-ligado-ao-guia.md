---
impacto: exige_acao
secao: alterado
titulo: Cronograma ligado ao Guia e à lista de Tarefas
---

O Cronograma passa a acompanhar o plano atual do Guia: um cartão mostra o que mudou e o botão "Atualizar
pelo Guia" traz as tarefas e as metas, sem apagar nada. A linha do tempo mostra só o nome da tarefa. Clicar
na tarefa abre a mesma ficha da aba Tarefas, com a explicação do Guia, e clicar na meta abre a ficha dela. O
bloco de rascunho do cronograma e o botão "Copiar em texto" saíram.

## Requer atenção

Atualize o banco: a migration 0754 acrescenta colunas às ações e às metas do cronograma (o `update.sh` aplica o `baseline.sql`).
