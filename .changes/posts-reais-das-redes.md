---
impacto: exige_acao
secao: adicionado
titulo: Posts reais do Instagram e do YouTube ligados às peças
---

O Conteúdo agora lê os posts publicados. Em Configurações, conecte o Instagram ou o canal do YouTube da
empresa: os posts do último ano e os números deles chegam sozinhos, de hora em hora. A tela nova Posts
mostra tudo o que saiu, dos mais vistos aos mais comentados. Na página da peça, cole o link do post ou
escolha da lista: ela passa para No ar e os Resultados de 24 horas e de 7 dias se preenchem sozinhos.
Das outras redes fica guardado o link, e os números continuam digitados.

## Requer atenção

Aplique a migration 0728 no banco e agende a rotina `conteudo-posts`, de hora em hora. Sem a migration,
as telas de posts avisam que falta a atualização. Sem a rotina, os números só mudam pelo botão Atualizar.
