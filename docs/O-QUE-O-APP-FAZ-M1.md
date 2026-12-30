# M1 Growth CRM: tudo o que o app faz

Atualizado em 30/12/2026, a partir da leitura do código do app (menu, telas e regras) e das notas de cada entrega. A versão anterior era de 22/12/2026. As telas não foram testadas uma a uma para este documento.

**Para que serve:** ter num lugar só o que o app faz hoje, para estudar, montar a apresentação e copiar para uma conversa (com uma pessoa ou uma IA).

- **Para estudar:** seções 1 a 16.
- **Para montar os slides:** seção 18, com os slides, os números e o roteiro da demonstração.
- **Para colar numa IA:** seção 19.

**Como ler os selos**

| Selo | Significado                                                                        |
| ---- | ---------------------------------------------------------------------------------- |
| 🟢   | Está no app e no menu. Dá para mostrar.                                            |
| 🟡   | Existe, mas depende de ligar, configurar ou testar antes de prometer a um cliente. |
| ⏸️   | Está construído, mas desligado ou escondido por decisão nossa.                     |
| 🔴   | Não existe. Não vender como se existisse.                                          |

---

## 1. Resumo de um minuto

O M1 Growth CRM é um sistema de **marketing, atendimento, vendas e finanças** para empresas atendidas por uma agência. Ele junta num lugar só:

1. **Plano:** o Guia calcula o que a meta de faturamento pede e diz qual é o foco da semana.
2. **Estratégia:** diagnóstico, persona, concorrência, oferta e cronograma, em páginas que o cliente abre por link.
3. **Demanda:** campanhas, criativos, landing pages, prospecção e produção de conteúdo.
4. **Atendimento:** WhatsApp, agenda com lembretes contra faltas e automações.
5. **Vendas:** CRM com funis, divisão dos leads entre atendentes e uma área para treinar a equipe.
6. **Resultado:** dashboards que ligam o anúncio à venda e ao dinheiro recebido.
7. **Finanças:** entradas, saídas, cartões, orçamento e cobrança, com as vendas entrando sozinhas.
8. **Modo agência:** todas as empresas clientes numa tela só.

**O que mais diferencia:** o caminho completo do lead fica registrado, do anúncio até a parcela paga. Dá para ver custo por lead, custo por cliente (CAC) e retorno (ROAS) por campanha, conjunto, criativo e landing page, usando o faturamento **recebido**.

**Para quem foi pensado:** agências que cuidam do marketing de várias empresas e empresas que vendem por WhatsApp, reunião ou agendamento. O Guia já tem opções para clínica, imobiliária, serviços e agência, loja, curso/infoproduto e advocacia. O plano Essencial foi feito para barbearia, salão e clínica de estética.

---

## 2. O que mudou desde 22/12/2026

| Área           | O que entrou                                                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Planos**     | Essencial e Completo, escolhidos por empresa                                                                                 |
| **Vendas**     | Área nova: banco de objeções, treino com jogos e IA, lições de SPIN e CLOSER, roteiro para decorar e painel da equipe        |
| **Guia**       | Uma lista só de tarefas, foco da semana, conta da meta, lucro por cliente, validação da oferta. De 113 para 43 perguntas     |
| **Meu site**   | Central de landing pages, já ligadas ao CRM e à Agenda. No Essencial, site de uma página                                     |
| **CRM**        | Lista e ficha únicas, divisão dos leads entre atendentes, listas com regras, atualização em massa, prospecção com automações |
| **Automações** | Saiu do "Em breve": editor em diagrama, 27 gatilhos, pausar tudo, limites e modo de teste                                    |
| **Agenda**     | Configuração com guia, resposta para objeção durante a reunião e página pública no Essencial                                 |
| **Financeiro** | Venda lançada num lugar só, página de Clientes, contrato com prazo e cobrança                                                |
| **Conteúdo**   | Calendário por semana, modelos de roteiro, posts do YouTube e do Instagram ligados às peças                                  |
| **Agência**    | Início com todos os clientes, tarefas de todos juntas e placar da semana                                                     |
| **Uso geral**  | Celular revisto tela a tela, anotações sem internet e avisos de lead novo mais curtos                                        |

---

## 3. Planos e mapa do menu

### Os dois planos 🟡 (testar com o primeiro cliente)

A agência escolhe o plano de cada empresa. Trocar de plano não apaga nada.

| Plano         | Para quem                                                            | O que abre                                                                |
| ------------- | -------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| **Essencial** | Barbearia, salão, clínica de estética e negócios com horário marcado | Início, Agenda, Inbox, Clientes, quadro dos clientes e site de uma página |
| **Completo**  | Empresas com campanha, equipe de vendas e funil                      | Tudo                                                                      |

**O que o Essencial tem de próprio:**

- **Início** com a agenda de hoje, os contatos dos últimos 7 dias e os clientes que não voltam há mais de 30 dias, com botão para chamar no WhatsApp.
- **Agenda simples:** serviços, profissionais (que não precisam de e-mail nem senha) e bloqueios. O mesmo profissional não fica com dois clientes no mesmo horário.
- **Página pública de agendamento:** o cliente escolhe serviço, profissional, dia e horário, sem login.
- **WhatsApp:** aviso de horário marcado e lembrete que pede para confirmar, remarcar ou cancelar.
- **Site de uma página** com logo, cor, serviços, preços e WhatsApp.
- **Empresa de demonstração:** cria uma barbearia de exemplo, com dados inventados, para mostrar sem expor cliente real.

A página de agendamento, o site e as mensagens nascem desligados. As mensagens dependem do WhatsApp conectado.

### Menu do plano Completo

| Menu                 | Páginas                                                                                       |
| -------------------- | --------------------------------------------------------------------------------------------- |
| Início               | Painel do dia                                                                                 |
| Guia                 | Caminho, Perguntas iniciais, Estudos, Ideias, Dossiê e IA                                     |
| Tarefas              | Tarefas, modelos e planos de tarefa                                                           |
| Marketing            | Estratégia, Meu site, Cronograma, Campanhas, Dashboards                                       |
| Atendimento          | Inbox, Agenda, CRM                                                                            |
| Automações           | Automações, listas de clientes e execuções                                                    |
| Vendas               | Objeções, Treino, Métodos, Roteiro, Equipe                                                    |
| Produção de conteúdo | Calendário, Conteúdos, Aprovação, Banco de ideias, Playbook, Posts, Resultados, Configurações |
| Agente de IA         | Telas abertas; a IA de atendimento ainda não responde (falta configurar e testar)             |
| Conexões             | WhatsApp, API oficial, Redes sociais, Webhooks, Meta Ads                                      |
| Financeiro           | Visão geral, Mês, Ano, Clientes, Faturas, Lançamentos, Configurações, Lançar                  |
| Anotações            | Páginas e subpáginas                                                                          |
| Configurações        | Empresa, perfil, equipe, segurança, tags, LGPD e outras                                       |

**No Modo agência** (só a equipe da agência): Início, Tarefas, Cronogramas, Campanhas, Conteúdo, Dashboards, Placar, Equipe, Painel geral, Empresas, Usuários, Configurações e Anotações.

---

## 4. Início, Tarefas e Anotações

### Início 🟢

- Saudação, tarefas do dia (atrasadas, de hoje e em andamento), agenda da semana e alertas.
- Alertas em uma linha por assunto, com o contexto e um botão que leva direto à conversa ou à ficha.
- Cartão de notas com uma página fixada e botão para marcar um agendamento.

### Tarefas 🟢

- Quatro formas de ver: **tabela, quadro, calendário e linha do tempo**.
- Edição direto na tabela, edição em massa, arrastar para ordenar e Ctrl+Z.
- Filtros, agrupamentos e visualizações salvas, com nove prontas (Pendentes, Atrasadas, Por cliente e outras).
- Campos próprios: texto, número, seleção, data, caixa de marcar e link.
- **Cronômetro** por tarefa, para saber quanto tempo cada uma levou.
- Modelos com repetição (dia, semana ou mês) e **planos de tarefa**: uma sequência pronta que se aplica a um cliente.
- Descrição com o mesmo editor das Anotações, com imagens e arquivos.
- 🔴 Subtarefas de verdade (hoje é lista dentro da descrição).

### Anotações 🟢

- Páginas e subpáginas, em tabela ou em cartões, com etiquetas, favoritas, busca e lixeira.
- Editor no estilo do Notion: um clique e já se escreve, "/" abre os blocos e cada linha se arrasta.
- **Funciona sem internet:** fica salvo no aparelho e sobe sozinho quando a conexão volta.
- **Anotação rápida** pelo lápis no topo de qualquer tela.
- Cada página pode ficar visível ou escondida para o cliente.

---

## 5. Guia: da meta ao que fazer nesta semana 🟢

O Guia é o método da agência dentro do sistema. Ele lê as respostas da empresa e o que o CRM mediu, e diz onde está o problema e o próximo passo.

- **Perguntas iniciais:** 43 perguntas, 11 obrigatórias, separadas em antes, durante e depois da reunião. O modo guia mostra uma por vez em tela cheia, bom para preencher junto com o cliente.
- **A conta da meta:** a empresa diz quanto quer faturar por mês e o app calcula vendas, contatos e verba necessários, e em quanto tempo dá para chegar.
  - Considera o cliente que **sai**, a demora da venda e a qualidade de cada fonte (anúncio, indicação, conteúdo e prospecção).
  - Funciona para empresa que está começando do zero, com números marcados como hipótese.
  - Mexer é só simular. "Salvar como meta oficial" leva para o plano, as tarefas e o dossiê.
- **Lucro por cliente:** quanto cada cliente deixa, quanto custa para trazer, o máximo que vale pagar por ele e em quanto tempo o dinheiro volta.
- **O que mais rende melhorar:** preço, permanência, fechamento, contatos, resposta, faltas e base parada, comparados em lucro a mais por mês.
- **Foco da semana:** um projeto por vez, com as tarefas dentro, e as tarefas menores à parte. A agência edita o plano inteiro.
- **Validar a oferta:** registro das conversas de validação, com placar. O app diz se a oferta passou, precisa de ajuste ou volta aos estudos.
- **Trilha de 3 fases com 131 ações:**

| Fase            | Duração prevista             | Objetivo                               |
| --------------- | ---------------------------- | -------------------------------------- |
| 1. Estruturação | 7 a 15 dias                  | Criar a base da empresa                |
| 2. Aquisição    | 15 a 90 dias                 | Achar um funil lucrativo               |
| 3. Escala       | Ciclos mensais e trimestrais | Bater metas e tirar o dono da operação |

- **Tarefas ligadas:** status, prazo e responsável na própria linha. É a mesma tarefa da tela de Tarefas.
- **Recomenda motores de aquisição** conforme ticket, verba, região e nicho. São 15, como tráfego pago, prospecção, indicação, Google Meu Negócio e reativação da base. A maioria é só guia de trabalho: não tem módulo próprio.
- **Raio-X e Dossiê:** resumo do negócio em 13 pontos, com o que ainda falta fazer, pronto para copiar ou baixar e usar numa IA.
- **Prompt pronto em cada página da Estratégia:** copia o pedido já com os dados do cliente, e a resposta da IA volta para o app. A agência edita os prompts.
- **Ideias:** avisos com a evidência em números, como custo por lead acima da meta ou muitos leads e poucos agendamentos.
- **Estudos** de funil, persona, concorrência, mercado e cronograma, preenchidos à mão, com prompt pronto ou com IA.
  - 🟡 **Com IA:** precisa de uma chave de IA da agência ligada àquela empresa. Sai sempre como rascunho.
- 🔴 Ações recorrentes ainda geram tarefa só na primeira vez, e o avanço de fase não é automático.

---

## 6. Marketing

### Estratégia 🟢

| Fase               | Páginas                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------- |
| Diagnóstico        | Mapeamento do funil, Posicionamento, Identidade da marca                                 |
| Produto e oferta   | Estudo de persona, Análise de concorrência, Planejamento empresarial, Produtos e ofertas |
| Geração de demanda | Uma página para cada estratégia de marketing criada                                      |

- Mesmo editor das Anotações, com blocos próprios: oferta, calculadora da meta, ficha, paleta de cores, antes e depois e outros.
- **Produtos e ofertas:** cadastro único de produto e preço, usado no CRM e nas campanhas. Copia para outras empresas e monta a **escada de valor** (isca, entrada, principal, expansão, recorrência).
- Rascunho separado do publicado, histórico de versões e publicação de várias páginas de uma vez.
- **Modo apresentação** em tela cheia, slide a slide.
- **Link sem login para o cliente**, do painel inteiro ou de uma página, com ou sem validade.

### Meu site: central de landing pages 🟢

- Todas as páginas da empresa num lugar, com leads, conversão, custo por lead, vendas e faturamento de cada uma.
- **Seis estilos:** página normal, perguntas uma a uma (tipo Typeform), agendamento direto, Typeform com agendamento, conversa de WhatsApp e outro.
- **Planejamento por seção**, com a capa e as perguntas do formulário.
- **Prompts prontos para uma IA construir a página**, já com o código que manda os leads para o CRM, inclusive os de quem para no meio.
- **Webhook próprio:** cada página nasce com o endereço que recebe os leads. Dá para escolher campanha, funil e etapa.
- **Calendário na página:** mostra os horários livres da Agenda, e o que a pessoa marca entra no CRM.
- Nome, link e situação são os mesmos na campanha e em Meu site.
- 🔴 O app **não publica a landing page sozinho**: ele planeja, entrega o pedido e o código, liga ao CRM e mede. Quem constrói é uma IA ou a equipe.
- O **site de uma página** (logo, serviços, WhatsApp e endereço) o app coloca no ar.

### Cronograma 🟢

- Metas com barra de progresso, que leem sozinhas leads, vendas, faturamento, investimento, CPL e ROAS.
- Fases e ações numa linha do tempo em que se arrastam as barras.
- **Tarefas da semana** separadas entre agência e cliente, com histórico e tarefas adiadas com o motivo.
- Imagem para baixar e mandar ao cliente, e link sem login.

### Campanhas 🟢

- Seis tipos: **tráfego pago, prospecção, social media, indicação, parcerias e aproveitamento de base**.
- Lista em tabela, cartões ou linha do tempo.
- As páginas de cada campanha mudam com o tipo dela: Cadência, Extração, Lista de leads e Automações são da prospecção.

| Página da campanha | O que tem                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------- |
| Visão geral        | Estado atual, funil completo, "o que fazer", meta de leads, ritmo de gasto e origem dos leads |
| Cadastro           | Objetivo, período, orçamento, metas, produto e ligação com a Meta                             |
| Dia a dia          | Números de cada dia e o diário: análise, feedback, planejamento e otimização                  |
| Landing pages      | As páginas da campanha com os números, os webhooks e quem atende os leads                     |
| Criativos          | Textos, títulos, imagens e números por anúncio, incluindo vendas. Importa da Meta             |
| Funil de conversão | O funil da campanha, o evento da Meta de cada etapa e quem atende os leads                    |
| Abordagem          | Gancho, roteiro e fluxo de conversa por meio de contato                                       |
| Cadência           | Passos por dia (D0, D+2…) para prospecção                                                     |
| Extração           | Busca de empresas                                                                             |
| Lista de leads     | Quem foi abordado e quem respondeu, importação de planilha e listas salvas                    |
| Automações         | Os envios da campanha, com limite por dia                                                     |

- **Quem atende os leads:** cada lead novo já chega com um responsável. Pode ser um para cada, quem tem menos leads ou com prioridade para alguém. Vale para webhook, formulário, WhatsApp e planilha. Vem desligado.
- **Aviso de lead novo** por webhook, que se liga e desliga em cada um. Mostra o nome, a campanha e o criativo.
- **Três modelos de funil prontos:** tráfego pago com reunião, tráfego pago sem reunião e prospecção ativa.
- **Meta Ads:** o app **lê** gasto, impressões, cliques e resultados por campanha, conjunto e anúncio.
- **Meta CAPI:** devolve a venda e os eventos do funil para a Meta, com telefone e e-mail protegidos.
- 🟡 **Google Ads:** a parte de devolver vendas ao Google existe e precisa ser configurada. Não há painel de desempenho do Google.
- 🔴 O app **não cria nem edita anúncios** na Meta ou no Google e **não gera criativos**.

### Prospecção ativa 🟡 (testar com operação real)

- **Extração de empresas do Google Maps** por termo e cidade, com filtro por nota, avaliações, site e celular. Usa uma chave da Apify, paga à parte, com teto de gasto por busca.
- Verificação de quais números têm WhatsApp antes de abordar.
- **Cadência** com passos, meio de contato e destino de quem não responde.
- **Modo prospecção:** um lead por vez na tela, com ligação, WhatsApp com mensagem pronta e resultado em um toque.
  - Cada resultado pode **mudar o status, somar uma tag com contagem** ("Não atendeu: 2x") **e marcar a próxima ação**.
  - "Fazer agendamento" escolhe o horário e manda o convite do Google para o cliente.
  - Atalhos: números para o resultado, **Alt+J** avança e **Alt+K** volta.
- **Envios de WhatsApp em massa**, montados como automação da campanha, com limite por dia e horário comercial.

### Dashboards 🟢

Com escolha de período e link sem login para o cliente. A agência escolhe quais painéis cada empresa vê.

| Painel           | O que mostra                                                                                                                                                                                                                    |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tráfego Pago     | Investido, leads, CPL, vendas, CAC, ROAS e lucro, por campanha, conjunto, criativo, landing page e canal                                                                                                                        |
| Prospecção Ativa | Leads, abordagens, respostas, decisores, reuniões, vendas e custos, por abordagem, cidade, termo e extração                                                                                                                     |
| Business         | Faturamento, valor a receber, ticket médio, LTV, LTV/CAC, payback, receita recorrente (MRR), cancelamento (churn), inadimplência e top 10 clientes                                                                              |
| Comercial        | Jornada de cada lead: tempo até abordar e até responder, tentativas, agendamento, comparecimento, no-show e fechamento; quem resgatar agora; dinheiro na mesa por etapa; vendas, ticket e ciclo; por responsável e por campanha |
| Atendimento      | Tempo de primeira resposta, respostas no prazo, leads sem resposta, horários de pico e números por atendente                                                                                                                    |
| Atividades       | O que foi feito e por quem, e relatório por etiqueta                                                                                                                                                                            |

---

## 7. Produção de conteúdo 🟢

Organiza a produção, da ideia ao resultado.

- **Caminho da peça:** ideia → rascunho → em revisão → ajuste pedido → aprovado → programado → no ar → pausado ou validado.
- **Calendário** por semana e por mês, com planejamento: o que cada dia pede e o que ainda falta.
- **Página da peça** com planejamento, gancho, criativos, roteiro e legenda, cada parte com o seu andamento.
- **Modelos de roteiro:** cinco prontos (AIDA, problema e solução, história com virada e outros) e os da agência.
- **Aprovação:** o cliente aprova ou pede ajuste dentro do app. A aprovação vale só para a versão vista.
- **Banco de ideias** com prioridade e botão "Virar peça". Há um pedido pronto para uma IA trazer ideias com roteiro e legenda.
- **Playbook** com linhas editoriais, formatos e ganchos reutilizáveis.
- 🟡 **Posts e resultados:** lê os posts do YouTube e do Instagram e preenche os números na peça. A leitura do Instagram ainda não foi testada com uma conta real. Nas outras redes, os números são digitados.
- 🔴 **Não publica nas redes** e não escreve textos com IA dentro do app.

---

## 8. Atendimento

### Inbox (WhatsApp) 🟢

- Vários números numa caixa só, com filtro por número, etiqueta, não lidas e grupos.
- Fila, assumir, transferir, liberar, adiar, arquivar e fechar conversa.
- Texto, áudio, imagem, vídeo, documento e contato. Notas internas com menção a colegas.
- **Respostas rápidas** da pessoa ou da equipe.
- Painel ao lado com os dados do lead e do CRM. Quem escreve no WhatsApp vira lead sozinho.
- Distribuição das conversas entre atendentes, com capacidade e horário de cada um.
- Aviso quando o número cai e quando a janela de 24 horas da API oficial fecha.

### Agenda 🟢

- Dia, semana e mês, por atendente, só com horários realmente livres.
- **Configuração com guia passo a passo:** quem atende, o que dá para marcar e, se quiser, o Google.
- Tipos de agendamento com duração, horários próprios e roteiro de atendimento.
- **Evento:** um tipo que só acontece nos dias escolhidos no calendário, com horário e atendentes próprios e a conta de vagas.
- **Ligado à campanha:** a campanha mostra quantos agendamentos e pessoas cada tipo gerou, e o tipo já vem escolhido ao agendar com um lead dela.
- **Roteiro na tela durante a reunião.** O botão "Responder objeção" traz na hora a resposta que a empresa já aprovou. 🟡 Se nenhuma servir, dá para pedir uma sugestão à IA (precisa da chave).
- **Google Agenda** nos dois sentidos, com link do Meet. 🟡 O app do Google está em modo de teste: só entram contas cadastradas.
- **Contra faltas:** lembretes por WhatsApp, confirmação, tarefa de ligar para quem não confirmou e tentativa de remarcar.
- Ao terminar a reunião, o app pergunta como foi e atualiza o negócio.

### Automações 🟢 (testar cada uma antes de ligar para um cliente)

- **Editor em diagrama**, no estilo do n8n: quando algo acontece, espera, decide e age.
- **27 gatilhos** (lead novo, mudou de etapa, parado na etapa, cliente sumido, horário chegando, faltou, aniversário, rotina e outros) e **15 passos** (WhatsApp, esperar resposta, se/senão, etiqueta, mover de etapa, definir responsável, criar tarefa, avisar a Meta ou outro sistema e outros).
- **27 modelos prontos**, como boas-vindas, confirmar horário, recuperar quem faltou, resgatar quem sumiu, pedir avaliação e pós-venda com indicação.
- **Proteções:** pausar todas, limite de mensagens por lead e por empresa por dia, e modo de teste, que roda sem enviar nada.
- Execuções com os dados de cada passo, pastas e categorias.
- 🟡 Os passos que usam IA dependem de configurar a IA.

---

## 9. CRM 🟢

- **Uma pessoa, uma ficha.** O telefone identifica o cliente, que pode estar em vários funis.
- **Três formas de usar**, escolhidas pela agência para cada empresa:

| Forma                    | Como fica                                                                                                                     |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| Completo                 | Oportunidades em quadro ou lista, vendas e clientes em páginas separadas                                                      |
| Completo com lista única | Uma linha por cliente, já com a etapa e a próxima ação. As oportunidades ficam em "Avançado", aba que a agência pode esconder |
| Simples                  | Só clientes e as vendas de cada um. Sem funil nem oportunidade                                                                |

- **Tabela no estilo do Notion:** clicar no título da coluna ordena, filtra, agrupa, move ou oculta. Tem edição em massa, copiar, colar e desfazer.
- **Avançar etapa** com um botão ao lado do status.
- **Ficha completa:** dados, origem (campanha, criativo, landing page), conversas, compromissos, tarefas, vendas e histórico, com setas para o próximo cliente da lista.
- **Importar e atualizar leads:** cola a planilha, confere linha a linha e grava. Para atualizar, acha o cliente por telefone, e-mail ou nome e muda só as colunas escolhidas.
- **Listas de clientes** com mais de 50 regras (última compra, faltas, valor gasto, campanha de origem e outras), para campanhas e automações.
- **Ciclo de vida automático:** novo lead, em negociação, cliente ativo, em reativação, ex-cliente, nunca comprou e desqualificado.
- **LTV** atual e previsto por cliente, e **radar de risco**, que mostra os negócios esfriando.
- Lixeira de 7 dias para restaurar.
- 🟡 **Venda para empresas (B2B)** e **propostas comerciais** em PDF: opcionais, desligados por padrão.
- 🔴 Metas e comissão por vendedor, e cobrança online (Pix, cartão, link de pagamento).

---

## 10. Vendas: a equipe treina dentro do app 🟢

Área nova. Serve para o vendedor responder melhor e para o gerente saber quem precisa de ajuda.

- **Objeções:** o vendedor procura o que o cliente falou e vê o que ele quer dizer, o que responder, a pergunta que segue a conversa e o que não dizer. Vem com 21 objeções comuns. O gerente cria e ajusta, e o vendedor sugere.
- **Treino:** cartões, múltipla escolha e **10 situações** com três decisões cada, como "pediu o preço e sumiu". O que a pessoa erra volta antes.
- **Métodos:** 10 lições curtas de **SPIN** e **CLOSER**, com exemplo de fala, erro comum e exercício.
- **Roteiro:** o roteiro da empresa com um modo de decorar, que apaga uma palavra por vez.
- **Equipe:** quem treinou, quem está parado, o acerto de cada um e as objeções que mais derrubam a equipe.
- 🟡 **Com IA** (precisa da chave da agência ligada à empresa):
  - **Cliente simulado:** o vendedor conversa com uma IA que faz o papel de um entre cinco tipos de cliente e recebe uma avaliação no fim.
  - **Criar com IA:** gera cartões e situações a partir da oferta. Nada vale antes de o gerente aprovar.

---

## 11. Financeiro 🟢

Controle financeiro da empresa. Só gerente e administrador veem.

| Página        | O que tem                                                                     |
| ------------- | ----------------------------------------------------------------------------- |
| Visão geral   | Patrimônio, evolução de 12 meses, médias, contas e conferência de saldo       |
| Mês           | Quanto ainda pode gastar, meta, ritmo por dia, gastos por categoria e alertas |
| Ano           | Entradas e saídas mês a mês, por categoria, e comparação entre anos           |
| Clientes      | Parcelas de cada cliente, cobrança, mensalidades, LTV, meses ativos e retorno |
| Faturas       | Cartões, total do app contra o do banco, e as parcelas a receber do mês       |
| Lançamentos   | Lista, edição em massa e importação de planilha sem duplicar                  |
| Configurações | Contas, cartões, categorias e grupos                                          |
| Lançar        | Registro rápido de entrada, saída e transferência                             |

- **Um botão "Nova venda":** pergunta quem comprou, o quê e como vai pagar (já pagou, prevista, parcelado ou todo mês). Ela aparece sozinha em todas as páginas.
- **Contrato com prazo:** gera as parcelas e encerra na data. O app avisa sobre as vencidas, um aviso por cliente.
- Recorrentes, reservas de gasto, orçamento por categoria e planejamento de renda.
- ⏸️ Leitura das cobranças da Meta no cartão: construída e pausada.
- 🔴 Ligação automática com banco e emissão de nota fiscal.

---

## 12. Agentes de IA ⏸️

**As telas estão abertas, mas a IA de atendimento ainda não responde ninguém:** falta cadastrar a chave do provedor, criar o agente e testar com cliente real. Não vender como pronto.

O que está construído:

- Agentes que atendem no WhatsApp, qualificam, movem o funil, consultam horários e marcam na agenda.
- Base de conhecimento da empresa, memória, roteadores (qual agente pega qual conversa) e fluxos de atendimento.
- Passagem para uma pessoa com o motivo, casos e alertas.
- Teto de gasto, uso, execuções e evolução do agente.

**O que já usa IA, com a chave da agência:** os Estudos do Guia e a área de Vendas (cliente simulado, criar com IA e sugestão na reunião). O gasto é contado em reais, com teto por mês.

---

## 13. Conexões

| Conexão                      | Situação                                                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------- |
| WhatsApp por QR code         | 🟢 Vários números, com ritmo e horário de envio. É uma conexão **não oficial**: há risco de bloqueio do número |
| WhatsApp API oficial da Meta | 🟡 Existe, com modelos aprovados. Exige app e número oficial configurados                                      |
| Instagram e Messenger        | 🟡 Só mensagens na Inbox, por um serviço intermediário (Zernio)                                                |
| Posts do YouTube e Instagram | 🟡 Leitura dos posts e números. Instagram ainda sem teste com conta real                                       |
| Webhooks                     | 🟢 Recebe leads de formulários, landing pages, n8n e Zapier                                                    |
| Meta Ads e CAPI              | 🟢 Leitura das campanhas e envio de conversões                                                                 |
| Google Agenda                | 🟡 Funciona; ver a observação na seção 8                                                                       |
| Entrar com Google            | 🟡 Precisa ser ligado no servidor e testado                                                                    |
| Google Ads (conversões)      | 🟡 Precisa ser configurado                                                                                     |
| Ligação por telefone e voz   | 🟡 Existe no código e depende de servidor de telefonia                                                         |
| Banco de dados externo       | 🟡 Módulo opcional, desligado por padrão                                                                       |
| API e MCP                    | 🟢 Outros sistemas e assistentes de IA podem usar o CRM com uma chave de acesso                                |

---

## 14. Modo agência 🟢

O que permite atender muitas empresas sem entrar e sair de cada uma:

- **Início** com o que está atrasado, para hoje e nos próximos 7 dias em todos os clientes, e como está cada um.
- **Tarefas de todos os clientes juntas**, em lista, quadro ou calendário, com criação direta para qualquer empresa.
- **Placar da semana:** a meta e o resultado de cada cliente, onde travou e o próximo foco. O cliente não vê.
- **Cronogramas, Campanhas, Conteúdo e Dashboards** com troca de cliente num toque.
- **Equipe:** quem da agência atende cada empresa.
- **Empresas:** criar, configurar, escolher o plano e o tipo de CRM, suspender e excluir, com convite para o dono.
- **Chaves de IA da agência:** qual cliente usa cada uma, limite mensal e custo por cliente.
- Configuração do Guia, prompts e lições de venda, para todas as empresas.
- Marca, e-mail, cadastro, recursos opcionais, auditoria, LGPD e uso por empresa.

---

## 15. Configurações, segurança e marca 🟢

- **Marca própria (white-label):** nome, logo e cor da instalação e de cada empresa, em tema claro ou escuro.
- **Papéis:** Administrador, Gerente, Atendente e Somente leitura. Dá para escolher o que cada pessoa vê no menu.
- **Isolamento:** cada empresa só acessa os próprios dados. O cargo e a segunda etapa valem também no banco de dados.
- Verificação em duas etapas, registro de quem fez o quê e backup diário criptografado.
- **LGPD:** pedidos de exportação e de anonimização, com prazo.
- **Notificações** no app e no celular, por pessoa e por assunto.
- Funciona no celular, com todas as telas revistas para o dedo, e pode ser instalado pelo navegador. 🔴 Não está nas lojas da Apple e do Google.

---

## 16. O que o app não faz hoje 🔴

Antes de montar a oferta, vale ter esta lista à mão.

**Pesa na venda do app como assinatura**

- Tem os planos Essencial e Completo, mas não cobra a mensalidade nem limita o uso por cliente.
- Não tem checkout, link de pagamento ou integração com Hotmart e similares.
- Não está nas lojas de aplicativos.

**Fica fora do app (é serviço da agência)**

- Construir e publicar landing pages, criativos e vídeos.
- Criar e otimizar os anúncios dentro da Meta e do Google.
- Publicar nas redes sociais e responder comentários.

**Ainda não existe**

- E-mail marketing, blog e SEO.
- Afiliados, influenciadores e programa de indicação com link.
- Pesquisa de satisfação (NPS) e tela de pós-venda.
- Metas e comissão por vendedor.
- Banco de depoimentos e cases.
- Teste A/B com registro de resultado.
- Ligação direta com o formulário de lead da Meta (hoje entra por webhook).
- Módulos próprios por nicho, além do plano Essencial.

---

## 17. Base para a estratégia de venda

Esta parte é análise, não descrição do app. São pontos de partida para discutir.

### Promessas que o app sustenta hoje

| Promessa                                         | O que prova                                                           |
| ------------------------------------------------ | --------------------------------------------------------------------- |
| "Você sabe qual anúncio trouxe dinheiro"         | Dashboards de Tráfego e Business, vendas por criativo e landing page  |
| "Você sabe quanto precisa investir para a meta"  | A conta da meta no Guia, com o que cada fonte precisa trazer          |
| "Nenhum lead fica sem dono"                      | Divisão automática entre os atendentes, próxima ação e radar de risco |
| "Seu vendedor sabe o que responder"              | Banco de objeções, treino e resposta durante a reunião                |
| "Menos trabalho para evitar faltas"              | Lembretes, confirmação e tentativas de remarcar                       |
| "Seu cliente vê tudo num link com a sua marca"   | Links sem login de estratégia, cronograma e dashboards                |
| "Do lead à parcela recebida, sem redigitar"      | CRM ligado ao Financeiro                                              |
| "Sua agência atende mais empresas sem se perder" | Modo agência, placar, Guia e tarefas                                  |

São promessas de função. Promessa de resultado (quanto reduz ou aumenta) precisa de números de clientes reais.

### Três formas de vender

1. **Serviço com sistema:** a agência vende marketing e o app vai junto. É a que mais combina com o estado atual, porque a agência faz o que o app ainda não faz.
2. **Sistema implantado:** cobra a implantação e uma mensalidade. O **Essencial** serve de porta de entrada para negócios com horário marcado, e o **Completo**, para quem tem campanha e equipe de vendas. Pede suporte e treinamento.
3. **App para outras agências:** outras agências usam com a marca delas. É a que mais cresce e a que mais exige: cobrança automática, suporte e separação do Modo agência entre agências diferentes. Este último ponto precisa ser verificado no código antes de oferecer.

**Recomendação:** começar pela 1, usar os resultados como prova, passar para a 2 e só então preparar a 3.

### Decisões que faltam

- Quem é o primeiro cliente ideal (nicho, tamanho, ticket)?
- Qual é a oferta de entrada e qual é a principal?
- Preço de implantação e de mensalidade de cada plano.
- Quem paga os custos por fora: WhatsApp oficial, chave de IA, Apify e servidor.
- Quais números e depoimentos já temos para mostrar?
- WhatsApp por QR code ou API oficial para clientes pagantes?

### Cuidados

- O app nasceu de um projeto aberto com licença **MIT**. Ela permite vender e modificar, e exige manter o aviso de licença original no código.
- Não prometer nada marcado com 🟡, ⏸️ ou 🔴 sem combinar prazo e condição.
- Muita coisa entrou na última semana. Antes de apresentar, faça o caminho da demonstração uma vez inteiro.

---

## 18. Material para a apresentação

Pensada para a oferta mais pronta hoje: **serviço com sistema**. Conta a história do problema até a prova, em vez de listar telas.

### A frase

> O sistema que mostra o caminho completo do seu cliente: do anúncio que ele viu até o dinheiro que entrou.

### Os slides

| Nº  | Título do slide                               | O que falar                                                                                            | O que mostrar                          |
| --- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------- |
| 1   | Do anúncio ao dinheiro no caixa, num lugar só | Quem somos e a frase acima                                                                             | Logo e a tela de Início                |
| 2   | Hoje cada parte da empresa mora num lugar     | Anúncio na Meta, lead na planilha, conversa no celular, venda no caderno. Ninguém sabe o que deu certo | Desenho com as peças soltas            |
| 3   | O que isso custa                              | Lead sem resposta, reunião com falta, verba no anúncio errado. Pergunte os números do cliente          | Três perguntas para a pessoa responder |
| 4   | O caminho completo, registrado                | Anúncio → landing page → lead → conversa → reunião → venda → parcela                                   | Linha com as sete etapas               |
| 5   | Primeiro, a conta da meta                     | Quanto faturar, quantos clientes, quantos contatos e quanta verba                                      | Guia › a conta da meta                 |
| 6   | Um plano com o foco da semana                 | A empresa sabe o próximo passo, com prazo e responsável                                                | Guia › foco da semana                  |
| 7   | Campanhas e páginas que já caem no CRM        | O lead entra sozinho, com a campanha e o criativo de onde veio                                         | Campanha › Visão geral                 |
| 8   | Todo lead chega com um responsável            | O sistema divide entre os atendentes e avisa                                                           | Quem atende os leads                   |
| 9   | Atendimento e agenda juntos                   | WhatsApp da equipe numa caixa só, horários livres e lembretes contra faltas                            | Inbox e Agenda                         |
| 10  | O vendedor treina e responde melhor           | Objeções, situações, SPIN e CLOSER, e a resposta na hora da reunião                                    | Vendas › Objeções e Treino             |
| 11  | A venda vira dinheiro acompanhado             | Parcelas, mensalidades e quem está devendo                                                             | Financeiro › Clientes                  |
| 12  | Você vê o que deu resultado                   | CAC, ROAS e vendas por anúncio, pelo dinheiro recebido                                                 | Dashboard de Tráfego Pago              |
| 13  | Seu negócio num link                          | Estratégia, cronograma e resultado, sem senha e com a marca                                            | Link aberto no celular                 |
| 14  | Como começamos                                | Fase 1 em 7 a 15 dias, fase 2 até 90 dias, fase 3 contínua                                             | Linha com as três fases                |
| 15  | O que está incluído                           | O que a agência faz e o que o sistema faz                                                              | Duas colunas                           |
| 16  | Investimento e próximo passo                  | Preço, prazo e a data da reunião de início                                                             | A definir                              |

**Para negócio com horário marcado (Essencial):** use os slides 1 a 3 e troque os demais por cinco: agenda do dia, página em que o cliente marca sozinho, lembrete por WhatsApp, clientes que não voltaram e site de uma página.

### Números que podem ir no slide

São números do que existe no app, não de resultado de cliente.

| Número                   | O que é                                    |
| ------------------------ | ------------------------------------------ |
| 3 fases e 131 ações      | O método da agência, da base à escala      |
| 43 perguntas             | O diagnóstico inicial da empresa           |
| 15 motores               | Formas de trazer cliente que o Guia avalia |
| 6 tipos de campanha      | De tráfego pago a indicação                |
| 6 estilos de página      | De página normal a conversa de WhatsApp    |
| 6 painéis                | Do tráfego ao faturamento                  |
| 27 modelos               | Automações prontas para adaptar            |
| 21 objeções              | Com a resposta pronta para o vendedor      |
| 10 lições e 10 situações | O treino da equipe de vendas               |

### Demonstração de 10 minutos

1. **Dashboard de Tráfego Pago (1 min):** comece pelo resultado: "este anúncio trouxe este dinheiro".
2. **Campanha (2 min):** de onde veio o lead, a landing page e quem atende.
3. **CRM (2 min):** abra um cliente, mostre a origem e avance a etapa.
4. **Agenda (1 min):** marque uma reunião e mostre o roteiro com "Responder objeção".
5. **Vendas (1 min):** uma objeção que o cliente ouve todo dia.
6. **Financeiro › Clientes (1 min):** a mesma venda, já com as parcelas.
7. **Guia (2 min):** termine com a conta da meta, usando os números da pessoa.

**Antes de apresentar:**

- Use uma empresa com dados inventados. Nunca mostre nome, telefone ou valor de um cliente real.
- Deixe as abas abertas e desligue as notificações.
- Tenha os prints nos slides, para o caso de a internet falhar.
- Não abra Agente de IA, Google Ads nem Posts do Instagram.

### Perguntas difíceis e a resposta honesta

| Pergunta                           | Resposta                                                                                                       |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| "Tem robô que atende sozinho?"     | Hoje há automações com mensagens prontas. O agente de IA está construído e em preparação, sem data prometida   |
| "Meu WhatsApp pode ser bloqueado?" | Pela conexão por QR code existe esse risco, e o app controla o ritmo dos envios. A alternativa é a API oficial |
| "Ele cria meus anúncios?"          | Não. A agência cria, e o sistema mostra qual deu dinheiro                                                      |
| "Tem aplicativo na loja?"          | Não. Abre no navegador do celular e pode ser instalado na tela inicial                                         |
| "Recebe Pix ou cartão?"            | Não cobra online. Controla o que foi pago, o que vence e quem está devendo                                     |
| "Emite nota ou liga no banco?"     | Não. Os lançamentos entram pelas vendas, à mão ou por planilha                                                 |
| "Meus dados ficam separados?"      | Sim. Cada empresa só acessa os próprios dados, com cópia de segurança diária                                   |
| "Já uso outro CRM. Perco tudo?"    | Os contatos entram por planilha, com conferência linha a linha antes de gravar                                 |

---

## 19. Texto pronto para colar numa conversa

Copie o texto abaixo, cole numa IA ou mande para alguém junto com este documento:

```text
Este documento descreve o M1 Growth CRM, um sistema de marketing, atendimento,
vendas e finanças usado por uma agência para cuidar de várias empresas.

Regras: considere pronto só o que tem o selo verde. Amarelo precisa de
configuração ou teste, pausado está desligado e vermelho não existe.
Não invente funções nem números de resultado. Se faltar informação, pergunte.

Com base nele:
1. Monte uma apresentação de vendas em PowerPoint seguindo os slides da seção 18.
   Cada slide com um título que diz a conclusão, no máximo 3 frases curtas e
   a indicação do print que entra ali.
2. Escreva as anotações do apresentador de cada slide, em português simples.
3. Liste as 5 objeções mais prováveis desse público e como responder cada uma.
4. Diga o que tirar se eu tiver só 5 minutos.

Antes de começar, pergunte: para quem é a apresentação (nicho e tamanho da
empresa), o que está sendo vendido (serviço com sistema, Essencial ou Completo),
o preço e quais resultados reais eu posso citar.
```
