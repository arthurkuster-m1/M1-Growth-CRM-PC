---
impacto: exige_acao
secao: adicionado
titulo: Leads divididos sozinhos entre os atendentes
---

**Cada campanha pode escolher quem atende os leads dela.** No cartão "Quem atende os leads", ligue a distribuição, marque quem recebe e escolha entre um para cada ou quem tem menos leads. Dá para uma pessoa receber mais que as outras. O lead já chega com o responsável, por qualquer entrada: webhook, formulário, WhatsApp ou planilha. Quem já tem responsável continua com a mesma pessoa. Vem desligada.

## Requer atenção

Aplique a migration `0752_distribuicao_de_leads` no banco. Sem ela, o cartão avisa que falta atualizar e os leads continuam chegando sem responsável.
