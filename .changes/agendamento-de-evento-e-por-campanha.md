---
impacto: exige_acao
secao: adicionado
titulo: Agendamento de evento e agendamentos ligados à campanha
---

- **Evento:** em Agenda › Configurar › Tipos, escolha "Evento, só em alguns dias", toque nos dias no calendário e diga o horário. Duração e atendentes continuam iguais, e a tela mostra quantas vagas o evento tem. Só dá para marcar naqueles dias.
- **Campanha:** qualquer tipo de agendamento pode ser ligado a uma campanha. A campanha ganhou o bloco "Agendamentos": quantos foram marcados, quantas pessoas, quem foi, quem faltou e quem agendou.
- **Já vem escolhido:** ao agendar com um lead da campanha, inclusive no Modo prospecção e na landing page, o tipo ligado a ela já aparece selecionado.

## Requer atenção

Aplique a migration `0753_agendamento_por_campanha` no banco. Sem ela, o evento funciona, mas nenhum tipo pode ser ligado a uma campanha.
