---
impacto: exige_acao
secao: corrigido
titulo: A landing page tem o mesmo nome na campanha e em Meu site
---

A página criada na campanha guardava em Meu site o nome de fábrica, e as trocas de nome não chegavam lá. Agora nome, link e situação são os mesmos nas duas telas, em qualquer direção, e a página aparece em Meu site desde que é criada. As que estavam diferentes são acertadas pela atualização 0749 do banco. No cartão da campanha, Enter também salva.

## Requer atenção

Atualize o banco: a migration 0749 liga os nomes e acerta as páginas que já existem (o `update.sh`
aplica o `baseline.sql`). Sem ela, a campanha e Meu site continuam com nomes separados.
