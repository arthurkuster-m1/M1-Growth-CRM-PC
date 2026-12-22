---
impacto: exige_acao
secao: alterado
titulo: Tarefas e campanhas com o mesmo editor das Anotações
---

A descrição da tarefa, as notas da campanha e o diário de bordo agora são escritos como nas Anotações: um
clique e já se digita, "/" abre os blocos, a alça de seis pontos arrasta cada linha, e dá para pôr imagens e
arquivos. Colar um texto com títulos e listas (de um chat, por exemplo) já vira os blocos. O que já estava
escrito abre sozinho no editor novo.

Na lista de campanhas, a última análise, o último planejamento e a última otimização voltam a aparecer como
texto (apareciam como código).

## Requer atenção

Aplique a migration 0730 no banco. Ela aumenta o tamanho máximo das notas e do diário das campanhas. Sem
ela tudo funciona, mas uma nota de campanha muito grande não é salva.
