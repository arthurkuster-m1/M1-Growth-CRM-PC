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

## Prioridade
A definir com o Arthur, por frequência de uso nos clientes da agência. Cada lacuna vira um plano próprio antes de ser construída.
