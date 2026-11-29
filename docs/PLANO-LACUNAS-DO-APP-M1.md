# Plano de lacunas do app (o app nunca limita a estratégia)

Criado em 28/11/2026. Nasce da revisão da trilha do Guia (`docs/PLANO-GUIA-MAQUINA-M1.md`). Princípio do Arthur: **se um caminho bom para o marketing de uma empresa não cabe no app, o app passa a contemplá-lo.** O app se molda ao tipo de empresa; a trilha mistura **ciência** (checklist essencial, que não pode faltar) e **arte** (decisão humana, única de cada empresa).

## Como uma lacuna entra aqui
Toda ação revisada na trilha recebe um selo de **suporte do app**:
- **Completo:** o app faz e detecta.
- **Parcial:** o app ajuda, mas parte é manual ou falta detecção.
- **Lacuna:** o app não tem. Entra neste arquivo.

**Enquanto a lacuna existe, ela não trava ninguém.** Proposta: um **"motor genérico"**. Qualquer motor de aquisição sem módulo próprio usa o mesmo molde: checklist de preparação, responsável, meta, verba, origem rastreada por link com UTM e lançamento manual de custo e resultado. O motor roda, é medido e só depois ganha tela própria.

## Como a trilha se molda à empresa
- A **Fase 0** (perguntas iniciais) decide quais módulos aparecem.
- O app já tem dois mecanismos para isso: a **interface por empresa** (`lib/navigation/interface.ts`, lista de portas do menu, só apresentação) e as **capacidades da organização** (`lib/organizacao/capacidades.ts`, hoje só `propostas`). A proposta é ampliar as capacidades para ligar módulos por empresa.

## Lacunas conferidas no código (28/11/2026)
Busquei no código (`lib`, `app`, `components`) e **não encontrei**:

| Lacuna | O que falta | Observação |
|---|---|---|
| Afiliados | Cadastro de afiliados, link e cupom por afiliado, comissão, relatório | Nenhuma ocorrência |
| Influenciadores | Cadastro, entregas, link e cupom rastreado, custo e retorno por pessoa | Nenhuma ocorrência |
| E-mail marketing e newsletter | Listas, envio, automações de e-mail, métricas | O app só envia e-mail do sistema; o disparo em massa existente é de WhatsApp |
| Blog e SEO | Calendário editorial, publicação, métricas de busca | Nenhuma ocorrência |
| Pesquisa com clientes (NPS) | Pesquisa de satisfação e NPS | Nenhuma ocorrência |
| Webinar e eventos | Inscritos, presença, conversão | Nenhuma ocorrência |
| Construtor de página de captura | Criar a página dentro do app | O app registra a LP e rastreia o clique, mas não a cria |
| Construtor de formulário | Formulário próprio com qualificação | Hoje entra por webhook ou integração externa (n8n, Respondi) |
| Quiz e diagnóstico como isca | Isca interativa | Nenhuma ocorrência |
| Marketplaces | Gestão de vendas por marketplace | Só existe como opção de origem do lead |
| Subtarefas em Tarefas | Checklist estruturado dentro da tarefa | Nenhuma ocorrência no motor de Tarefas |
| Busca na web pela IA do app | Ferramenta de busca ou leitura de links nos trabalhos de IA | Não encontrei no `lib/ai`; a conferir o que o gateway aceita |
| Várias chaves de IA na agência | Chaves com provedor, modelo, teto, clientes atribuídos, ativa ou não | Hoje a chave é por organização |

## Lacunas já documentadas nos planos
- **Redes sociais:** métricas, resposta a comentários e DM, programação e publicação (`PLANO-REDES-SOCIAIS-M1.md`, só plano).
- **Checkout próprio e link de pagamento** (`PLANO-CHECKOUT-M1.md`, só plano).
- **Google Ads:** painel (D4) e dashboards.
- **Hotmart** e **Lead Ads nativo da Meta.**
- **Módulos por nicho** (frente 21 do `PLANO-M1.md`).

## A conferir antes de afirmar
- Quais plataformas de loja online o app integra hoje (há indício de Nuvemshop).
- Se existe lista de depoimentos ou cases reutilizável (banco de provas).
- Se há ferramenta de monitoramento de anúncios de concorrentes (hoje só link manual da Biblioteca de Anúncios).

## Decisão sobre os motores (Arthur, 28/11/2026)
- **Começar com o motor genérico** para ver na prática. Nenhum motor novo ganha módulo próprio agora.
- **Ficam anotados como módulos futuros:** influenciadores, afiliados, e-mail marketing, blog e SEO, eventos e webinars, marketplaces, comunidade e grupos, reativação da base. Cada um vira plano próprio **quando o motor genérico mostrar, na prática, que vale**.
- **Lista de motores:** a atual está completa por enquanto (4 clássicos, busca e local, parcerias, conteúdo ampliado, eventos, comunidade, marketplaces, reativação).
- **Ciclo do motor** (decidir, preparar, lançar, medir, decidir de novo) e **janela padrão de 30 dias**: a testar na prática.

## Lacunas achadas na revisão da Fase 1 (28/11/2026)
Vêm da revisão das áreas Produto e Oferta, Marketing, Vendas e Financeiro e Metas. Selo "Lacuna" ou "Parcial":

| Lacuna | Onde apareceu | Workaround hoje |
|---|---|---|
| Banco de provas (depoimentos, cases, números, antes e depois) reutilizável | Produto e Oferta | Página da Estratégia ou Anotações |
| Registro da validação da oferta (conversas e objeções) | Produto e Oferta | Anotações e CRM |
| Quiz e diagnóstico interativo como isca | Produto e Oferta | Ferramenta externa e link na oferta |
| Monitor de anúncios de concorrentes | Produto e Oferta | Link manual da Biblioteca de Anúncios |
| Calculadora LTV contra CAC por oferta | Financeiro e Metas | Planilha ou conta manual |
| Divisão da verba de marketing por motor | Financeiro e Metas | Campanha com orçamento individual |
| Ponto de equilíbrio e margem por produto na tela | Financeiro e Metas | Cálculo manual |
| Playbook de vendas estruturado (roteiro, objeções, scripts por etapa) | Vendas | Respostas rápidas e Anotações |
| Treinamento do time e análise de calls | Vendas | Tarefas e reuniões |
| Integração direta com plataformas de checkout | Vendas | Link de pagamento externo e venda lançada à mão no CRM |
| Construtor de página de captura e de formulário qualificador | Marketing | Cloudflare Pages, n8n ou Respondi, com webhook para o CRM |

## Lacunas achadas na revisão da Fase 2 (28/11/2026)
| Lacuna | Onde apareceu | Workaround hoje |
|---|---|---|
| Registro de teste A/B (hipótese, variantes, métrica, janela, decisão) | Produto e Oferta | Campanhas e criativos hospedam as variantes; decisão em Aprendizados |
| Formulário do Plano de Customer Success por produto | Customer Service | Página da Estratégia |
| NPS, CSAT e TTV (tempo até o primeiro valor) | Customer Service | Pergunta por WhatsApp registrada à mão |
| Tela de pós-venda e reclamações | Customer Service | Tags, Inbox e motivos |
| Programa de indicação com link e recompensa | Customer Service e motores | Motor genérico "indicação" |
| Prazo para recuperar o CAC (payback) | Financeiro e Metas | Cálculo manual |
| Projeção de fluxo de caixa por cliente | Financeiro e Metas | Parcelas a receber |
| Regra de corte automática por teto de gasto sem venda | Financeiro e Metas | Alerta de ideia (verba sem venda) |
| Regras de ideia para no-show e qualidade do lead | Vendas | Revisão manual na reunião de qualidade |
| Gravação e análise de ligações | Vendas | A conferir no VoIP |

## Lacunas achadas na revisão da Fase 3 (28/11/2026)
| Lacuna | Onde apareceu | Workaround hoje |
|---|---|---|
| Metas e comissão por vendedor | Vendas | Cronograma com meta manual |
| Previsão ponderada de vendas do pipeline | Vendas | Valor em aberto por etapa |
| Treinamento do time e playbook estruturado | Vendas | Tarefas, Anotações e respostas rápidas |
| Alerta de risco de cancelamento de clientes | Customer Service | Radar (só oportunidades) e revisão manual |
| Clube ou comunidade de clientes | Customer Service | Grupo de WhatsApp |
| Orçamento anual por área | Financeiro e Metas | Planilha |
| Previsão de receita | Financeiro e Metas | Meta contra realizado |
| Metas por área e por pessoa | Gestão e Time | Cronograma |
| Receita por motor no painel | Motores | Origem do lead e soma manual |
| Regra automática de escala de verba | Motores | Ritmo de gasto e alerta |
| Calendário comercial do ano | Motores | Cronograma e Campanhas |

## Páginas de captação: criação e gestão (decisão do Arthur, 28/11/2026)
**Como é hoje:** o Arthur constrói as páginas com o Claude, sobe para o GitHub, publica no **Cloudflare Pages**, recebe os leads pelo **n8n** e manda para o **Google Sheets**. Ele gosta do Cloudflare.

**Plano em dois estágios, sem mudar o que funciona:**
1. **Estágio 1 (primeiro).**
   - O app **gera os prompts e as referências de página** (estrutura a partir da persona, da oferta e das objeções) para o Arthur levar ao Claude e continuar criando **fora do app**. A skill `lp-alta-conversao` (HTML estático no Cloudflare Pages, velocidade mobile, n8n, GTM e CAPI) é o destino natural desses prompts.
   - O app **gere as páginas ativas**: cadastro de cada página (cliente, motor ou campanha, URL, projeto no Cloudflare, repositório, status, data de publicação) e uma **planilha única com todos os links**, fácil de consultar e filtrar.
   - Ligar o destino dos leads ao CRM (ramo paralelo do n8n, ou webhook direto), em vez de só o Google Sheets.
2. **Estágio 2 (futuro, se valer a pena).** Construir e publicar páginas dentro do app, apontando para o domínio do cliente.

---

# Plano de execução, do maior ROI ao menor (29/11/2026)

Junta **as lacunas do app** (acima) com **as pendências do plano original** (`PLANO-GUIA-MAQUINA-M1.md`, fases T0 a T6, e `PLANO-TRILHA-FASE-0-E-1-M1.md`). A ordem é uma proposta: **ROI = quanto a agência usa em todo cliente ÷ tamanho do trabalho.** O Arthur reordena. Tamanho: **P** (uma sessão), **M** (algumas), **G** (várias). Cada item ainda vira um plano curto antes de ser construído.

## A. O plano original contra o que está pronto
| Pedido do plano original | Situação |
|---|---|
| T1 catálogo da trilha em código + contas puras + testes | **Feito** (131 ações, 15 motores) |
| T2 trilha como a tela do Guia (3 fases, áreas, tarefas, lista no celular) | **Feito** (o Guia antigo saiu; Ideias ficou) |
| T3 gerar tarefas da fase com prazo, checklist e prévia | **Feito** (qualquer fase) |
| T4 Fase 2: escolha de motores e só o que foi escolhido | **Feito** (motores ligados, página de cada motor em Geração de demanda) |
| T4 **ações recorrentes** | **Falta**: gera só a primeira vez |
| T5 Fase 3 | **Feito** (catálogo e tela) |
| T5 **detectores novos** (as ~31 ações que nascem manuais) | **Falta** |
| T5 **avanço automático de fase** | **Falta** (a fase atual é calculada, mas a data de início é manual) |
| T5 **cartão do Guia no Início** | **Falta** |
| T5 **visão do cliente** (só leitura) | **Falta** |
| T6 **decisões registradas e validadas por resultado** (IA copiloto) | **Parcial**: Ideias e Aprendizados existem; falta ligar decisão → resultado |
| Fase 0: 101 perguntas, obrigatórias, trava, G0 trilha rápida | **Feito** |
| Fase 0: **"Não sei" vira a tarefa "Levantar X"** | **Falta** (a resposta é salva, a tarefa não nasce) |
| Fase 0: **respostas formam o app** (seção 3: D1, D2, D4, D6, D8, C2, L, BANT) | **Parcial**: moldam a trilha e os motores; **não** escondem módulos nem carregam funil e scripts do nicho |
| Raio-X, Dossiê, estudos com IA, chaves de IA da agência, busca na web | **Feito** |
| Cronograma por semana e rascunho do cronograma | **Feito** |
| O Guia lê o que já foi feito no app (página publicada = feito) | **Feito** |
| Configurar dentro do Guia (9 páginas) e editar a trilha (padrão e por empresa, ordem) | **Feito** |
| Subtarefas **nativas** em Tarefas (decisão 5) | **Não**: hoje é checklist na descrição |
| Páginas de captação, Estágio 1 (cadastro, planilha de links, prompts) | **Falta** |
| Rascunho de campanhas | **Descartado** pelo Arthur |
| **Finanças** (`PLANO-FINANCAS-M1.md`) | **Construído até a F9**; falta o uso real (saldos, conta das vendas, teto), ligar o cartão da Meta (pausado: precisa da "sonda") e decidir o que fazer com as tabelas antigas (F11b, nada apagado) |
| **Agentes de IA** (`PLANO-AGENTES-M1.md`) | **A revisão com o Arthur ainda não foi feita**: papel de cada agente, chave Gemini e teto de R$ 100/mês, começar em modo Assistido, o que é "bem treinado". A IA do atendimento está **pausada**. Existem 2 sistemas de chave: a da empresa (agentes) e a da agência (Guia) |
| **Automações** (`PLANO-AUTOMACOES-M1.md`) | Feitas: inventário, Central única, modelos prontos. **Faltam:** proteções (pausar tudo, limite por lead e dia, modo de teste), modelos de follow-up M1, editor visual, catálogo novo, **motor único (em andamento)** e a IA nas automações |
| **Modo agência** (`PLANO-MODO-AGENCIA.md`) | **Existe** (campanhas, cronograma, dashboards, tarefas, equipe, delegação). **Redesenho pedido pelo Arthur:** falta definir o que muda |
| **Páginas com design antigo** | Varredura do código (estimativa, sem olhar tela a tela): de 156 páginas, **51 têm o cabeçalho antigo** (título solto no fundo cinza), só 8 usam a capa nova; 97 não deu para classificar (Finanças tem visual próprio; admin tem 30) |

## B. Ranking (maior ROI primeiro)
Inclui os 5 itens que o Arthur acrescentou em 29/11/2026 (Finanças, Agentes de IA, revisão dos Agentes, Automações, Modo agência e páginas com design antigo).

### Onda 1: fechar o circuito e o dia a dia
| # | Entrega | Origem | Por quê agora | Tam. | Migration |
|---|---|---|---|---|---|
| 1 | **Testar com 1 cliente real e calibrar** (pesos dos motores, prazos, textos) | T3 / decisão 8 | Sem código; mostra o que realmente importa e reordena o resto | P | não |
| 2 | **Auditoria de design:** inventário tela a tela das páginas antigas e piloto no padrão novo (capa colorida, nada solto no cinza, celular primeiro) nas 10 mais usadas | Pedido do Arthur | Visual é a reclamação mais repetida; a auditoria define o tamanho do item 12 | P | não |
| 3 | **"Não sei" vira tarefa "Levantar X"** | Fase 0 | A pergunta pendente hoje some | P | provável |
| 4 | **Proteções das automações:** botão "Pausar todas", limite por lead e por dia, **modo de teste** (mostra o que faria sem enviar) | Automações, fase 4 | Segurança antes de criar mais automação ou ligar IA; evita mensagem errada no WhatsApp do cliente | M | provável |
| 5 | **Ações recorrentes voltam depois de feitas** | T4 | Metade da Fase 2 e 3 é rotina | M | provável |
| 6 | **Avanço automático de fase + cartão do Guia no Início** | T5 | Mostra o próximo passo sem abrir o Guia | P a M | não |
| 7 | **Finanças: fechar e ajustar** (uso real com dados do Arthur, conferir se as vendas entram, decidir a F11b, ligar o cartão da Meta quando ele quiser) | Finanças §9 | Já está quase pronto; fechar custa pouco | P a M | não |
| 8 | **Páginas de captação, Estágio 1** (cadastro das páginas ativas, planilha de links, prompts de página, destino dos leads no CRM) | Lacunas | Toda empresa tem página | M | sim |
| 9 | **LTV × CAC, payback e ponto de equilíbrio por oferta** | Lacunas Fases 1 e 2 | É a régua do plano e hoje é conta manual | P a M | não ou 1 |

### Onda 2: o app inteiro no mesmo padrão, agentes e automações
| # | Entrega | Origem | Tam. | Migration |
|---|---|---|---|---|
| 10 | **Redesenhar o Modo agência:** primeiro uma conversa curta (o que incomoda hoje, o que a agência usa todo dia), depois um desenho aprovado antes de construir | Pedido do Arthur + `PLANO-MODO-AGENCIA.md` | G | provável |
| 11 | **Revisão dos Agentes de IA com o Arthur:** papel de cada agente, chave e teto (Gemini, R$ 100/mês), começar em Assistido, critério de "bem treinado", uso das 30 funções de IA que já existem | `PLANO-AGENTES-M1.md` | M (quase só conversa) | não |
| 12 | **Converter as páginas antigas para o design novo, em lotes por uso** (a lista sai da auditoria do item 2) | Pedido do Arthur | G (em lotes M) | não |
| 13 | **Finalizar e ajustar os Agentes de IA:** aplicar o que a revisão decidir, unificar a chave da empresa com a da agência, painel de treino e liberação do modo automático | Pedido do Arthur | M a G | provável |
| 14 | **Finalizar e ajustar as Automações, parte 1:** modelos M1 (Anti-no-show com botão "Aplicar o modelo", lead que não respondeu, compareceu e não comprou, nicho agência) | Automações 3b | M | não |
| 15 | **As respostas moldam o app** (D8 esconde a IA, C2 carrega funil e scripts do nicho, D4/D6, L compliance) | Fase 0, seção 3 | M a G | não |
| 16 | **Banco de provas** (depoimentos, cases, números) | Lacunas Fase 1 | M | sim |
| 17 | **Playbook de vendas** (roteiro, objeções, scripts por etapa) | Lacunas Fases 1 e 3 | M | sim |
| 18 | **Detectores novos** para as ações manuais mais frequentes | T5 | M | não |
| 19 | **Registro de teste A/B** e **decisão validada por resultado** (liga Ideias → resultado) | T6 + Lacunas Fase 2 | M a G | sim |
| 20 | **Visão do cliente** (a trilha só para ler) | T5 | M | não |

### Onda 3: automações avançadas, sucesso do cliente, vendas e gestão
| # | Entrega | Origem | Tam. | Migration |
|---|---|---|---|---|
| 21 | **Automações, parte 2:** editor visual da regra, catálogo novo de ações e gatilhos (um por vez) e fechar o **motor único** (já em andamento, `PLANO-MOTOR-UNICO-M1.md`) | Automações 4, 5 e 6 | G | provável |
| 22 | **IA dentro das automações** (Assistido primeiro): só depois dos itens 13 e 21 | Automações 7 | M a G | não |
| 23 | **NPS, CSAT, tempo até o primeiro valor** e tela de pós-venda e reclamações | Lacunas Fase 2 | M a G | sim |
| 24 | **Metas e comissão por vendedor** e **previsão ponderada do pipeline** | Lacunas Fase 3 | M | sim |
| 25 | **Verba por motor, receita por motor, regra de corte e de escala** | Lacunas Fases 1 a 3 | M | provável |
| 26 | **Estudos "mercado" e "cronograma" viram página da Estratégia** | Estudos com IA | P | não |
| 27 | **Subtarefas nativas em Tarefas** | Lacunas / decisão 5 | G (mexe no motor de Tarefas) | sim |

### Onda 4: módulos novos (só quando o motor genérico mostrar, na prática, que vale)
Decisão do Arthur (28/11): nenhum motor novo ganha módulo agora.
| # | Entrega | Tam. |
|---|---|---|
| 28 | Programa de indicação, afiliados, influenciadores (um plano por módulo) | G cada |
| 29 | E-mail marketing, blog e SEO, webinars e eventos | G cada |
| 30 | Construtor de página de captação, de formulário e quiz (Estágio 2) | G |
| 31 | Checkout próprio, redes sociais, Google Ads, Hotmart, Lead Ads nativo (já têm plano próprio) | G cada |
| 32 | Calendário comercial, orçamento anual, previsão de receita, alerta de risco de cancelamento, clube de clientes, gravação de ligações, monitor de anúncios de concorrentes, marketplaces | P a M cada, uso baixo |

### Dependências que mandam na ordem
- **12** depende da auditoria do **2**; **13** depende da revisão do **11**; **22** depende de **13** e **21**.
- **4** (proteções) vem antes de qualquer automação nova que envie mensagem.
- O cartão da Meta (item 7) depende de passos do próprio Arthur (conectar a Meta e abrir a "sonda").

## C. Arrumação (junto, sem ordem própria)
- Apagar código solto: o assistente de horários antigo (`app/app/guia/_horarios.tsx`) não é usado desde a reorganização do Guia.
- Atualizar o protótipo visual (artefato) para o que o app tem hoje.
- Duas verificações de segurança dos testes (`admin-escrita-exige-scope-full`, `audit-resource-id-e-uuid`) falham por código que já estava na Main antes do Guia: tratar à parte.
- Conferir no banco real: plataformas de loja (Nuvemshop?), se já existe lista de depoimentos reutilizável, e se o VoIP grava ligações.

## D. Como decidir a ordem
1. O item 1 (cliente real) vem primeiro e costuma reordenar o resto.
2. Dentro de cada onda a ordem é só uma sugestão: o que o cliente da vez pedir sobe.
3. Cada item, antes de construir, ganha um plano curto: o que entra, o que não entra, se precisa de migration e como testar.
