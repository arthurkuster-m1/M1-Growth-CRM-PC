# M1 Growth CRM: tudo o que o app faz

Atualizado em 22/12/2026, a partir da leitura do código do app (menu, telas e regras) e dos planos do projeto. As telas não foram testadas uma a uma para este documento.

**Para que serve:** ter num lugar só o que o app faz hoje, para copiar, colar numa conversa (com uma pessoa ou uma IA) e perguntar "o que dá para fazer a partir daqui?". A seção 16 traz o texto pronto para isso.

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

1. **Estratégia:** diagnóstico, persona, concorrência, oferta e cronograma, em páginas que o cliente abre por link.
2. **Demanda:** campanhas, criativos, landing pages, prospecção e produção de conteúdo.
3. **Atendimento:** WhatsApp, agenda com lembretes contra faltas e automações.
4. **Vendas:** CRM com funis, oportunidades, vendas, parcelas e recorrência.
5. **Resultado:** dashboards que ligam o anúncio à venda e ao dinheiro recebido.
6. **Finanças:** entradas, saídas, cartões, orçamento e planejamento, com as vendas entrando sozinhas.
7. **Modo agência:** todas as empresas clientes numa tela só.

**O que mais diferencia:** o caminho completo do lead fica registrado, do anúncio até a parcela paga. Dá para ver custo por lead, custo por cliente (CAC) e retorno (ROAS) por campanha, conjunto, criativo e landing page, usando o faturamento **recebido**.

**Para quem foi pensado:** agências que cuidam do marketing de várias empresas e empresas que vendem por WhatsApp, reunião ou agendamento. O Guia já tem opções para clínica, imobiliária, serviços e agência, loja, curso/infoproduto e advocacia.

---

## 2. Mapa do menu

**Dentro de uma empresa**

| Menu                 | Páginas                                                                                |
| -------------------- | -------------------------------------------------------------------------------------- |
| Início               | Painel do dia                                                                          |
| Guia                 | Guia, Perguntas iniciais, Estudos, Ideias, Dossiê e IA                                 |
| Tarefas              | Tarefas, modelos e planos de tarefa                                                    |
| Marketing            | Estratégia, Cronograma, Campanhas, Dashboards                                          |
| Atendimento          | Inbox, Agenda, CRM, Automações                                                         |
| Produção de conteúdo | Calendário, Conteúdos, Aprovação, Banco de ideias, Playbook, Resultados, Configurações |
| Agentes de IA        | Telas abertas; a IA ainda não responde (falta configurar e testar)                     |
| Conexões             | WhatsApp, API oficial, Redes sociais, Webhooks, Meta Ads                               |
| Financeiro           | Visão geral, Mês, Ano, Faturas, Lançamentos, Configurações, Lançar                     |
| Anotações            | Páginas e subpáginas                                                                   |
| Configurações        | Empresa, perfil, equipe, segurança, tags, LGPD e outras                                |

**No Modo agência** (só a equipe da agência): Dashboard, Cronogramas, Tarefas, Campanhas, Conteúdo, Dashboards, Equipe, Empresas, Usuários, Configurações e Anotações.

---

## 3. Início, Tarefas e Anotações

### Início 🟢

- Saudação, tarefas do dia (atrasadas, de hoje e em andamento), agenda da semana e alertas do sistema.
- Cartão de notas com uma página fixada.
- Botão para marcar um agendamento.

### Tarefas 🟢

- Quatro formas de ver: **tabela, quadro, calendário e linha do tempo**.
- Edição direto na tabela, edição em massa, arrastar para ordenar e Ctrl+Z.
- Filtros, agrupamentos e visualizações salvas. Prontas: Pendentes, Minhas tarefas, Atrasadas, Esta semana, Sem responsável, Por cliente, Concluídas, Aguardando o cliente e Da agência.
- Campos próprios: texto, número, seleção, seleção múltipla, data, caixa de marcar e link.
- **Cronômetro** por tarefa, para saber quanto tempo cada uma levou.
- Criação rápida: escreve, aperta Enter e a tarefa nasce.
- Modelos de tarefa com repetição (dia, semana ou mês) e **planos de tarefa**: uma sequência pronta que se aplica a um cliente.
- Ligação com o cliente e com a ação do cronograma.
- 🔴 Subtarefas de verdade (hoje é lista dentro da descrição).

### Anotações 🟢

- Páginas e subpáginas, em tabela ou em cartões, com etiquetas, favoritas, busca e lixeira.
- Editor em blocos, incluindo quadro livre com formas e setas.
- **Anotação rápida** pelo lápis no topo de qualquer tela.
- Cada página pode ficar visível ou escondida para o cliente.

---

## 4. Guia: o passo a passo de cada empresa 🟢

O Guia diz o que já está pronto no marketing da empresa, o que falta e o próximo passo. É o método da agência dentro do sistema.

- **Perguntas iniciais:** mais de 100 perguntas em blocos (visão, empresa, como vende, SWOT, oferta, público, números), sendo 15 obrigatórias. Dá para exigir as respostas antes de liberar o app para quem administra a empresa.
- **Trilha de 3 fases com 131 ações:**

| Fase            | Duração prevista             | Objetivo                               | Áreas                                                                                |
| --------------- | ---------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------ |
| 1. Estruturação | 7 a 15 dias                  | Criar a base da empresa                | Onboarding, Produto e Oferta, Marketing, Vendas, Financeiro e Metas                  |
| 2. Aquisição    | 15 a 90 dias                 | Achar um funil lucrativo               | Produto e Oferta, Motores de Aquisição, Vendas, Customer Service, Financeiro e Metas |
| 3. Escala       | Ciclos mensais e trimestrais | Bater metas e tirar o dono da operação | As da fase 2, mais Gestão e Time                                                     |

- **Lê o que já foi feito:** página publicada, conexão feita ou campanha criada contam sozinhas.
- **Gera as tarefas da fase** com prazo e responsável, e propõe um rascunho de cronograma que a agência aprova.
- **Recomenda motores de aquisição** conforme ticket, verba, região e nicho. São 15: tráfego pago, tráfego orgânico, prospecção fria, prospecção quente (indicações), busca e Google Meu Negócio, blog e SEO, influenciadores, afiliados, parcerias, e-mail marketing, YouTube e podcast, eventos, comunidade, marketplaces e reativação da base. A maioria é só guia de trabalho: não tem módulo próprio.
- **Raio-X e Dossiê:** resumo do negócio em 13 pontos (nicho, oferta, ticket, meta, dor, objeções, gargalo e outros), pronto para copiar e usar numa IA.
- **Ideias:** avisos por regra com a evidência em números, como custo por lead acima da meta, público cansado, muitos leads e poucos agendamentos ou verba gasta sem venda.
- **Configurar sem sair do Guia:** empresa, marca, equipe, horários, respostas rápidas, agenda e conexões.
- **Estudos** de funil, persona, concorrência, mercado e cronograma, preenchidos de três jeitos: à mão, com um prompt pronto ou com IA.
  - 🟡 **Com IA:** precisa de uma chave de IA da agência ligada àquela empresa. Sai sempre como rascunho e nunca publica sozinho.
- A agência edita a trilha para todas as empresas ou só para uma.
- 🔴 Ações recorrentes ainda geram tarefa só na primeira vez. O avanço de fase automático e uma visão do Guia para o cliente também não existem.

---

## 5. Marketing

### Estratégia 🟢

Páginas em blocos, organizadas em três fases:

| Fase               | Páginas                                                                                  |
| ------------------ | ---------------------------------------------------------------------------------------- |
| Diagnóstico        | Mapeamento do funil, Posicionamento, Identidade da marca                                 |
| Produto e oferta   | Estudo de persona, Análise de concorrência, Planejamento empresarial, Produtos e ofertas |
| Geração de demanda | Uma página para cada estratégia de marketing criada                                      |

- **22 tipos de bloco:** textos, cartões, métricas, matriz SWOT, pirâmide e funil, fluxo, tabela, paleta de cores, calculadora de meta, oferta, quadro livre e outros.
- **Calculadora de meta:** da meta de faturamento até vendas, leads e investimento necessários.
- **Produtos e ofertas:** cadastro único de produto e preço, usado no CRM e nas campanhas. Importa planilha, copia para outras empresas e monta a **escada de valor** (isca, entrada, principal, expansão, recorrência).
- Rascunho separado do publicado, histórico de versões com comparação e publicação de várias páginas de uma vez.
- **Modo apresentação** em tela cheia, slide a slide.
- **Link sem login para o cliente**, do painel inteiro ou de uma página, com ou sem validade.

### Cronograma 🟢

- Metas com barra de progresso, que podem ler sozinhas os números de leads, vendas, faturamento, investimento, CPL e ROAS.
- Fases e ações numa linha do tempo em que se arrastam as barras.
- **Tarefas da semana** separadas entre agência e cliente.
- Histórico por semana, tarefas adiadas com o motivo e autoavaliação da semana (só a agência vê).
- Imagem para baixar e mandar ao cliente, e link sem login.

### Campanhas 🟢

- Seis tipos: **tráfego pago, prospecção, social media, indicação, parcerias e aproveitamento de base**.
- Lista em tabela, cartões ou linha do tempo.
- Cada campanha abre com páginas próprias:

| Página da campanha | O que tem                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------- |
| Visão geral        | Estado atual, funil completo, "o que fazer", meta de leads, ritmo de gasto e origem dos leads |
| Cadastro           | Objetivo, período, orçamento, metas, produto e ligação com a Meta                             |
| Dia a dia          | Números de cada dia e o diário: análise, feedback, planejamento e otimização                  |
| Landing pages      | Links cadastrados, pré-visualização e conversão, vendas e faturamento por página              |
| Criativos          | Textos, títulos, imagens e números por anúncio, incluindo vendas. Importa da Meta             |
| Abordagem          | Gancho, roteiro e fluxo de conversa por meio de contato                                       |
| Cadência           | Passos por dia (D0, D+2…) para prospecção                                                     |
| Extração           | Busca de empresas                                                                             |
| Disparos           | Envio de WhatsApp em massa                                                                    |
| Funil de conversão | O funil da campanha, com o evento da Meta de cada etapa                                       |

- **Três modelos de funil prontos:** tráfego pago com reunião, tráfego pago sem reunião e prospecção ativa. Dá para salvar os da empresa.
- **Meta Ads:** o app **lê** gasto, impressões, cliques e resultados por campanha, conjunto e anúncio. O status da campanha muda sozinho conforme a entrega.
- **Meta CAPI:** devolve a venda e os eventos do funil para a Meta, com telefone e e-mail protegidos.
- 🟡 **Google Ads:** a parte de devolver vendas ao Google existe e precisa ser configurada. Não há painel de desempenho do Google.
- 🔴 O app **não cria nem edita anúncios** dentro da Meta ou do Google.
- 🔴 O app **não constrói landing pages nem formulários** e **não gera criativos**. Ele cadastra, rastreia e mede.

### Prospecção ativa 🟡 (testar com operação real)

- **Extração de empresas do Google Maps** por termo e cidade, com filtro por nota, avaliações, site e celular. Usa uma chave da Apify, paga à parte, com teto de gasto por busca.
- Verificação de quais números têm WhatsApp antes de abordar.
- **Cadência** com passos, meio de contato e destino de quem não responde.
- **Modo prospecção:** um lead por vez na tela, com ligação, WhatsApp com mensagem pronta, resultado e próxima ação.
- **Disparos de WhatsApp:** público por filtros, vários números em rodízio, limite por hora e por dia, janela de horário, lista de exclusão e registro da base legal.

### Dashboards 🟢

Com escolha de período e link sem login para o cliente. A agência escolhe quais painéis cada empresa vê. Os painéis de perdas e de previsão ficam só para quem está logado.

| Painel           | O que mostra                                                                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tráfego Pago     | Investido, leads, CPL, vendas, CAC, ROAS e lucro, por campanha, conjunto, criativo, landing page e canal                                           |
| Prospecção Ativa | Leads, abordagens, respostas, decisores, reuniões, vendas e custos, por abordagem, cidade, termo e extração                                        |
| Business         | Faturamento, valor a receber, ticket médio, LTV, LTV/CAC, payback, receita recorrente (MRR), cancelamento (churn), inadimplência e top 10 clientes |
| Comercial        | Agendamentos, comparecimento, faltas, remarcações e conversão, por atendente, tipo e campanha                                                      |
| Atendimento      | Tempo de primeira resposta, respostas no prazo, leads sem resposta, horários de pico e números por atendente                                       |
| Atividades       | O que foi feito e por quem, e relatório por etiqueta                                                                                               |

---

## 6. Produção de conteúdo 🟢

Organiza a produção, da ideia ao resultado. É a área mais nova do app.

- **Caminho da peça:** ideia → rascunho → em revisão → ajuste pedido → aprovado → no ar → pausado ou validado.
- **Calendário** do mês com arrastar e soltar.
- **Conteúdos:** todas as peças numa tabela, com formato (vídeo curto, vídeo longo, carrossel, imagem, texto, stories) e rede.
- **Aprovação:** o cliente aprova ou pede ajuste dentro do app. O texto trava enquanto espera e a aprovação vale só para a versão vista.
- **Banco de ideias** com prioridade e botão "Virar peça".
- **Playbook** com linhas editoriais, formatos, ganchos e grade da semana.
- **Resultados** por rede e linha editorial.
- 🔴 **Não publica nas redes e não puxa números delas.** Os resultados são digitados à mão.
- 🔴 Não escreve textos com IA.

---

## 7. Atendimento

### Inbox (WhatsApp) 🟢

- Vários números numa caixa só, com filtro por número, etiqueta, não lidas e grupos.
- Fila, assumir, transferir, liberar, adiar, arquivar e fechar conversa.
- Texto, áudio, imagem, vídeo, documento e contato. Notas internas com menção a colegas.
- **Respostas rápidas** da pessoa ou da equipe.
- Painel ao lado com os dados do lead e do CRM.
- Quem escreve no WhatsApp vira lead sozinho.
- Distribuição automática entre atendentes, com capacidade e horário de cada um.
- Aviso quando o número cai e quando a janela de 24 horas da API oficial fecha.

### Agenda 🟢

- Dia, semana e mês, por atendente, só com horários realmente livres.
- Tipos de agendamento com duração e roteiro de atendimento próprio.
- **Google Agenda** nos dois sentidos, com link do Meet. 🟡 Na última anotação do projeto, o app do Google ainda estava em modo de teste: só entram contas cadastradas.
- **Fluxos contra faltas:** lembretes por WhatsApp, confirmação do cliente, tarefa de ligar e tentativas de remarcar.
- Ao terminar a reunião, o app pergunta como foi e atualiza a oportunidade.

### Automações 🟡

Funcionam, mas o menu ainda mostra "Em breve" e o motor está sendo refeito.

- Regras no formato **Quando → Se → Então**: 20 gatilhos (lead novo, mudou de etapa, ganhou, perdeu, faltou, aniversário, lead parado e outros) e 9 ações (WhatsApp, etiqueta, mover lead, atribuir pessoa, tarefa, plano de tarefas, avisar outro sistema e outras).
- **Follow-ups em diagrama**, com esperas, condições e ramos.
- **12 modelos prontos**, como primeiro contato, lead que não respondeu, recuperar quem faltou, pós-venda e reativar negócio perdido.
- 🔴 Falta o botão "pausar todas", o limite de mensagens por lead e o modo de teste.

---

## 8. CRM e vendas 🟢

Uma página com três visões: **Oportunidades, Vendas e Clientes**, mais a Lixeira.

- **Uma pessoa, uma ficha.** O telefone identifica o cliente, que pode estar em vários funis.
- **Oportunidades** em quadro ou lista, com funis próprios e próximo passo padrão por etapa.
- **Vendas** com produtos, parcelas, forma de pagamento, taxas, responsável e **recorrência** (mensalidade ou assinatura). O app pergunta se a parcela foi paga e avisa sobre as vencidas.
- **Ciclo de vida automático:** novo lead, em negociação, cliente ativo, em reativação, ex-cliente, nunca comprou e desqualificado.
- **LTV** atual e previsto por cliente.
- **Radar de risco:** mostra as oportunidades esfriando.
- **Ficha completa:** dados, campos próprios, origem (campanha, criativo, landing page, UTM), conversas, compromissos, tarefas, vendas e linha do tempo.
- **Tabela no modo planilha:** copiar, colar, preencher e desfazer. Ações em massa para etiquetas, campanhas, comentários e registro de ação.
- **Importar leads** colando de uma planilha, com conferência linha a linha antes de gravar.
- Lixeira de 7 dias para restaurar.
- 🟡 **Venda para empresas (B2B):** cadastro de empresas, decisores e importação. É um módulo opcional, desligado por padrão.
- 🟡 **Propostas comerciais** em PDF pelo WhatsApp: opcional, desligado por padrão e ligado à IA.
- 🔴 Metas e comissão por vendedor, e cobrança online (Pix, cartão, link de pagamento).

---

## 9. Financeiro 🟢

Controle financeiro da empresa. Só gerente e administrador veem.

| Página        | O que tem                                                                     |
| ------------- | ----------------------------------------------------------------------------- |
| Visão geral   | Patrimônio, evolução de 12 meses, médias, contas e conferência de saldo       |
| Mês           | Quanto ainda pode gastar, meta, ritmo por dia, gastos por categoria e alertas |
| Ano           | Entradas e saídas mês a mês, por categoria, e comparação entre anos           |
| Faturas       | Cartões, total do app contra o do banco e pagamento da fatura                 |
| Lançamentos   | Lista, edição em massa e importação de planilha sem duplicar                  |
| Configurações | Contas, cartões, categorias e grupos                                          |
| Lançar        | Registro rápido de entrada, saída e transferência                             |

- **As vendas do CRM entram sozinhas** como entradas, prevista ou paga.
- Recorrentes, reservas de gasto, orçamento por categoria e planejamento de renda.
- ⏸️ Leitura das cobranças da Meta no cartão: construída e pausada.
- 🔴 Ligação automática com banco e emissão de nota fiscal.

---

## 10. Agentes de IA ⏸️

**As telas foram reabertas em 22/12/2026, mas a IA ainda não responde ninguém:** falta cadastrar a chave do provedor, criar o agente e testar com cliente real. Não vender como pronto.

O que está construído:

- Agentes que atendem no WhatsApp, qualificam, movem o funil, consultam horários e marcam na agenda.
- Base de conhecimento da empresa, memória, roteadores (qual agente pega qual conversa) e fluxos de atendimento.
- Passagem para uma pessoa com o motivo, casos e alertas.
- Teto de gasto, uso, execuções e evolução do agente.
- Escolha do provedor de IA.

**O que já usa IA hoje:** apenas os Estudos do Guia, com a chave da agência.

---

## 11. Conexões

| Conexão                      | Situação                                                                                                       |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------- |
| WhatsApp por QR code         | 🟢 Vários números, com ritmo e horário de envio. É uma conexão **não oficial**: há risco de bloqueio do número |
| WhatsApp API oficial da Meta | 🟡 Existe, com modelos aprovados. Exige app e número oficial configurados                                      |
| Instagram e Messenger        | 🟡 Só mensagens na Inbox, por um serviço intermediário (Zernio)                                                |
| Webhooks                     | 🟢 Recebe leads de formulários, landing pages, n8n e Zapier                                                    |
| Meta Ads e CAPI              | 🟢 Leitura das campanhas e envio de conversões                                                                 |
| Google Agenda                | 🟡 Funciona; ver a observação na seção 7                                                                       |
| Google Ads (conversões)      | 🟡 Precisa ser configurado                                                                                     |
| Ligação por telefone e voz   | 🟡 Existe no código e depende de servidor de telefonia                                                         |
| Banco de dados externo       | 🟡 Módulo opcional, desligado por padrão                                                                       |
| API e MCP                    | 🟢 Outros sistemas e assistentes de IA podem usar o CRM com uma chave de acesso                                |

---

## 12. Modo agência 🟢

O que permite atender muitas empresas sem entrar e sair de cada uma:

- **Cronogramas, Tarefas, Campanhas, Conteúdo e Dashboards** de todas as empresas, com troca rápida de cliente e edição no lugar.
- Cor e ordem de cada cliente.
- **Equipe:** quem da agência atende cada empresa.
- **Empresas:** criar, configurar, suspender e excluir, com convite para o dono.
- **Usuários** de todas as empresas.
- Configuração do Guia, para todas as empresas ou para uma.
- **Chaves de IA da agência:** várias chaves, qual cliente usa cada uma, limite mensal e custo por cliente.
- Marca, e-mail, cadastro, recursos opcionais, auditoria, incidentes, LGPD e uso por empresa.

---

## 13. Configurações, segurança e marca 🟢

- **Marca própria (white-label):** nome, logo e cor da instalação e de cada empresa, em tema claro ou escuro.
- **Papéis:** Administrador, Gerente, Atendente e Somente leitura. Dá para escolher o que cada pessoa vê no menu.
- **Isolamento:** cada empresa só acessa os próprios dados.
- Verificação em duas etapas, registro de quem fez o quê e backup diário criptografado.
- **LGPD:** pedidos de exportação e de anonimização, com prazo.
- **Notificações** no app e no celular, por pessoa e por categoria.
- Funciona no celular e pode ser instalado como aplicativo pelo navegador. 🔴 Não está nas lojas da Apple e do Google.
- Categorias e cores de etiquetas, motivos de perda, taxas de pagamento e horários.

---

## 14. O que o app não faz hoje 🔴

Antes de montar a oferta, vale ter esta lista à mão.

**Pesa na venda do app como assinatura**

- Não cobra a mensalidade do próprio app nem tem planos com limites por cliente.
- Não tem checkout, link de pagamento ou integração com Hotmart e similares.
- Não está nas lojas de aplicativos.

**Fica fora do app (é serviço da agência)**

- Criar landing pages, criativos, vídeos e textos.
- Criar e otimizar os anúncios dentro da Meta e do Google.
- Publicar nas redes sociais e responder comentários.

**Ainda não existe**

- E-mail marketing, blog e SEO.
- Afiliados, influenciadores e programa de indicação com link.
- Pesquisa de satisfação (NPS) e tela de pós-venda.
- Playbook de vendas, metas e comissão por vendedor, previsão de vendas avançada.
- Banco de depoimentos e cases.
- Teste A/B com registro de resultado.
- Formulário de lead nativo da Meta (hoje entra por webhook).
- Módulos próprios por nicho.

---

## 15. Base para a estratégia de venda

Esta parte é análise, não descrição do app. São pontos de partida para discutir.

### Promessas que o app sustenta hoje

| Promessa                                         | O que prova                                                          |
| ------------------------------------------------ | -------------------------------------------------------------------- |
| "Você sabe qual anúncio trouxe dinheiro"         | Dashboards de Tráfego e Business, vendas por criativo e landing page |
| "Seu cliente vê tudo num link com a sua marca"   | Links sem login de estratégia, cronograma e dashboards               |
| "Menos leads esquecidos"                         | Radar de risco, próximo passo, cadência e avisos                     |
| "Menos faltas em reunião"                        | Lembretes, confirmação e tentativas de remarcar                      |
| "Sua agência atende mais empresas sem se perder" | Modo agência, Guia, modelos e tarefas                                |
| "Do lead à parcela recebida, sem redigitar"      | CRM ligado ao Financeiro                                             |

São promessas de função. Promessa de resultado (quanto reduz ou aumenta) precisa de números de clientes reais.

### Três formas de vender

1. **Serviço com sistema:** a agência vende marketing e o app vai junto. É a que mais combina com o estado atual, porque a agência faz o que o app ainda não faz.
2. **Sistema implantado:** cobra a implantação e uma mensalidade pelo CRM, atendimento, agenda e dashboards. Pede suporte e treinamento.
3. **App para outras agências:** outras agências usam com a marca delas. É a que mais cresce, e a que mais exige: cobrança automática, planos, suporte e separação do Modo agência entre agências diferentes. Este último ponto precisa ser verificado no código antes de oferecer.

**Recomendação:** começar pela 1, usar os resultados como prova, passar para a 2 e só então preparar a 3.

### Decisões que faltam

- Quem é o primeiro cliente ideal (nicho, tamanho, ticket)?
- Qual é a oferta de entrada e qual é a principal?
- Preço de implantação e de mensalidade, e o que cada plano inclui.
- Quem paga os custos por fora: WhatsApp oficial, chave de IA, Apify e servidor.
- Quais números e depoimentos já temos para mostrar?
- Os Agentes de IA entram na oferta? Se sim, revisar e testar antes.
- WhatsApp por QR code ou API oficial para clientes pagantes?

### Cuidados

- O app nasceu de um projeto aberto com licença **MIT**. Ela permite vender e modificar, e exige manter o aviso de licença original no código.
- Não prometer nada marcado com 🟡, ⏸️ ou 🔴 sem combinar prazo e condição.

---

## 16. Texto pronto para colar numa conversa

Copie o texto abaixo, cole numa IA ou mande para alguém junto com este documento:

```text
Este documento descreve o M1 Growth CRM, um sistema de marketing, atendimento,
vendas e finanças usado por uma agência para cuidar de várias empresas.

Regras: considere pronto só o que tem o selo verde. Amarelo precisa de
configuração ou teste, pausado está desligado e vermelho não existe.
Não invente funções. Se faltar informação, pergunte.

Com base nele:
1. Diga quais 3 perfis de cliente têm mais motivo para comprar e por quê.
2. Proponha uma oferta de entrada e uma principal, com o que entra em cada uma.
3. Escreva a promessa principal em uma frase, sem prometer resultado sem prova.
4. Liste as 5 objeções mais prováveis e como responder cada uma.
5. Diga o que falta no app para vender melhor, em ordem de impacto.
6. Monte um plano de 30 dias para fechar os primeiros clientes.

Antes de responder, me faça as perguntas que mudariam a sua recomendação.
```
