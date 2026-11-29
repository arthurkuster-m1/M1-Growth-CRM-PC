# Plano — Máquina de Receita v2 (o Guia como trilha de 3 fases)

Rascunho de 28/11/2026, **aguardando aprovação do Arthur**. Nada disto está no código ainda. O protótipo está no artefato "Máquina de Receita" desta sessão (https://claude.ai/artifact/Szn2GM76DZvh6Q9Mhk13Vu).

> **Atualização (28/11/2026):** a Fase 0 e a Fase 1 foram revisadas e aprovadas; a fonte da verdade delas é `docs/PLANO-TRILHA-FASE-0-E-1-M1.md`. As tabelas de Fase 1 abaixo ficam como histórico. Lacunas do app: `docs/PLANO-LACUNAS-DO-APP-M1.md`.

> **Versão 1 (descartada na vista):** foguete com 12 pontos e 4 níveis por faturamento. Ficou confuso. Está no histórico do git (commit `docs(guia): plano da Máquina de Receita`). O que aproveitamos dela está na seção 7.

## 1. A ideia em uma frase
Uma **trilha em ordem, 1-2-3**, com a sua estrutura de sempre: **Fase → Área da empresa → Ações**. O app acrescenta o que só ele sabe: **onde cada ação se faz**, **as configurações que ela exige** e **as tarefas criadas sozinhas**, com responsável e prazo.

> Você escreveu "4 etapas", mas listou 3 (Estruturação, Aquisição, Escala). Montei **3**. Se existir uma quarta (por exemplo uma fase 0 de diagnóstico, ou uma de "Domínio"), é só acrescentar um bloco de dados.

## 2. O que muda em relação ao protótipo anterior
| Antes | Agora |
|---|---|
| Mapa com 12 pontos espalhados | Trilha de 3 passos no topo, uma fase por vez |
| 4 níveis por faturamento como eixo principal | Fases com duração, como você já vende |
| Ciência e Arte em dois blocos por ponto | Etiqueta única **Decisão** nas ações que dependem do negócio |
| Muita informação visível | Só a fase atual; áreas fechadas (sanfona); 3 próximas ações em destaque |
| Foguete como mapa | Foguete como **marcador de progresso** na trilha (sobe de fase em fase) |

## 3. Como a tela se lê
1. **Trilha no topo:** três círculos (1 Estruturação, 2 Aquisição, 3 Escala) ligados por uma linha que enche com o progresso. O foguete fica na fase atual.
2. **Fase escolhida:** duração, % pronto e o **Objetivo final** (os mesmos textos da sua tabela).
3. **Próximas ações:** as 3 mais importantes agora. Nunca a lista inteira.
4. **Áreas da empresa** em sanfona, cada uma com contador (3/6) e barra. A primeira com pendência já vem aberta.
5. **Cada ação:** caixinha, texto, quem faz (Agência, Cliente ou os dois), prazo, "Decisão" quando é o caso, e **"No app:"** com a tela onde se faz.
6. **Configurações no app:** dentro da ação, uma lista curta (ex.: "Implementar o CRM" mostra importar leads, conferir origem, convidar o time). Marcar tudo fecha a ação.
7. **Gerar tarefas desta fase:** botão que mostra a prévia do que o app criaria.

## 4. Tarefas automáticas
**Quando nascem:** ao iniciar a fase (botão, e depois automático quando a fase anterior fecha). O Arthur escolhe a data de início; o resto é calculado.

**O que cada ação gera:**
- uma **tarefa** com título, responsável (Agência, Cliente ou os dois), prazo e a área;
- o **prazo** sai do que está na sua tabela: Fase 1 em dias corridos (Onboarding dia 1, Produto e Oferta dias 2 a 7, Marketing dias 6 a 13, Vendas dias 8 a 15); Fase 2 em dias da fase; Fase 3 em ciclos;
- ações **recorrentes** (acompanhar campanhas, sessões de quebra de objeções) viram tarefa repetida (toda semana, a cada 2 semanas, todo mês), que o motor de Tarefas já suporta; **Correção (29/11/2026):** os modelos de tarefa do app só repetem por dia, semana ou mês (no máximo 60 por empresa), sem quinzenal, trimestral ou semestral. Por isso a primeira versão gera **só a primeira vez** de cada ação recorrente (prazo no fim do primeiro período, ritmo na descrição); as repetições seguintes ficam para uma etapa própria.
- as **configurações do app** viram uma checklist dentro da tarefa. **O motor de Tarefas não tem subtarefas hoje**, então a proposta é a checklist na descrição; subtarefas de verdade ficam como decisão (seção 11);
- aparece no **Cronograma** pelo vínculo que já existe (`crm_tasks.cronograma_item_id`).

**Só do que foi escolhido:** na Fase 2 você marca os canais (tráfego pago, orgânico, prospecção fria, prospecção quente). **Só as ações dos canais marcados geram tarefa.** A Fase 3 herda a escolha.

**O laço fecha sozinho:** quando existe passo do Guia ligado à ação (por exemplo `P40` funil criado, `P32` Pixel e CAPI), o app **detecta** e sugere concluir a tarefa; concluir a tarefa também marca a ação. Ação sem detector é manual. Nada é concluído sem uma pessoa confirmar.

**Avanço de fase:** a fase fecha com todas as ações feitas ou dispensadas (com motivo). O app oferece iniciar a seguinte e gerar as tarefas dela.

## 5. A etiqueta "Decisão" (a arte, sem pesar na tela)
Ação **sem etiqueta** tem resposta certa e dá para verificar (conectar o Meta, criar o funil). Ação com **Decisão** depende do negócio e dos dados (qual posicionamento, qual oferta, qual gancho). Para essas, o app guarda **o que foi decidido** e, mais tarde, se **o resultado confirmou** (CPL na meta, fechamento acima do esperado), ligando às Ideias e Aprendizados que o Guia já tem. Isso só aparece **dentro da ação**, não na visão geral.

## 6. Como o faturamento entra
O faturamento deixa de ser o eixo da tela e vira **calibragem**:
- no perfil do cliente guardamos o faturamento mensal atual e a meta;
- ele sugere **por onde começar**: quem já tem oferta validada e fatura bem pode abrir direto na Fase 2; quem não vende ainda fica na Fase 1;
- a **Fase 3** pede metas SMART (como na sua tabela), usando o painel de Metas e o Cronograma que já existem.

## 7. O que aproveitamos da versão 1
- **Os 5 caminhos de aquisição** viram os **4 blocos de canal** da sua estrutura (pago, orgânico, fria, quente). "Busca e local" fica como possível quinto canal (decisão 4).
- **O questionário de 6 perguntas** ("Qual canal ligar primeiro?") pode **pré-marcar os canais** da Fase 2. É sugestão, nunca trava.
- **Regra de ouro:** um canal principal até dar lucro; o segundo só depois. A tela avisa se você marcar os quatro de uma vez.
- Os **níveis por faturamento** ficam como lente interna, não na vista.

## 8. A trilha completa
Legenda: 🎨 = Decisão. **Guia** = passo que já existe no Guia hoje (a ação é detectada ou pode ser marcada por ele). **novo** = ainda não existe passo; nasce manual. Subtarefas são as "configurações no app".

### Fase 1 — Estruturação (7 a 15 dias)
**Objetivo final:** Vamos estruturar sua empresa do zero para criar uma base sólida.

**Onboarding** — 1 dia

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| Diagnóstico da sua empresa — *Precisamos conhecer sua empresa tão bem quanto você.* | Agência e cliente | dia 1 | Guia `P00.1` | Guia › Perfil do negócio |
| &nbsp;&nbsp;↳ Preencher o perfil do negócio (nicho, como vende, ticket, meta de leads) | | | Guia `P00.1` | |
| &nbsp;&nbsp;↳ Dados da empresa: nome, fuso, moeda | | | Guia `P00.2` | |
| &nbsp;&nbsp;↳ Logo e cor da marca no sistema | | | Guia `P00.3` | |
| &nbsp;&nbsp;↳ Equipe e papéis: quem é agência, quem é cliente | | | Guia `P00.4` | |
| &nbsp;&nbsp;↳ Reunião de kick-off | | | manual | |
| Mapear funil atual | Agência | dia 1 | Guia `P10` | Estratégia › Mapeamento do funil |
| Mapear posicionamento atual | Agência | dia 1 | Guia `P11` | Estratégia › Posicionamento |
| &nbsp;&nbsp;↳ Listar canais online (site, Instagram, Google e outros) | | | Guia `P00.6` | |
| Mapear estratégia de vendas | Agência | dia 1 | Guia `P10` | Estratégia › Mapeamento do funil |
| Mapear identidades da marca | Agência | dia 1 | Guia `P12` | Estratégia › Identidade da marca |

**Produto e Oferta** — dias 2 a 7

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| Planejamento empresarial | Agência e cliente | dias 2 a 3 | Guia `P23` | Estratégia › Planejamento empresarial |
| Pesquisa de mercado | Agência | dias 2 a 4 | Guia `P20` | Estratégia › Persona ou Concorrência |
| 🎨 Pesquisa de público-alvo e persona | Agência | dias 3 a 5 | Guia `P21` | Estratégia › Estudo de persona |
| Análise de concorrência | Agência | dias 3 a 5 | Guia `P22` | Estratégia › Análise de concorrência |
| 🎨 Desenvolver oferta magnética | Agência e cliente | dias 5 a 7 | Guia `P24` | Estratégia › Produtos e ofertas |
| 🎨 Desenvolver iscas magnéticas | Agência | dias 6 a 7 | Guia `P26` | Estratégia › Produtos e ofertas |

**Marketing** — dias 6 a 13. *Planejamento tático de marketing*

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| 🎨 Desenvolver o funil de vendas | Agência | dias 6 a 8 | Guia `P50` | Estratégia › Estratégias; CRM › Funis |
| &nbsp;&nbsp;↳ Escrever a estratégia de marketing | | | Guia `P50` | |
| &nbsp;&nbsp;↳ Criar o funil no CRM com etapas de ganho e perda | | | Guia `P40` | |
| &nbsp;&nbsp;↳ Definir o próximo passo padrão de cada etapa | | | Guia `P41` | |
| Set up de posicionamento digital (site, link na bio, GMN, Instagram, YouTube, Facebook, LinkedIn) | Agência e cliente | dias 6 a 10 | Guia `P31` | Fora do sistema; Guia marca como feito |
| &nbsp;&nbsp;↳ Site institucional no ar | | | Guia `P31` | |
| &nbsp;&nbsp;↳ Google Meu Negócio completo | | | Guia `P35` | |
| &nbsp;&nbsp;↳ Instagram, YouTube, Facebook e LinkedIn com bio e link | | | manual | |
| &nbsp;&nbsp;↳ Link da bio apontando para a oferta | | | manual | |
| Configurar as plataformas de tráfego, conteúdo e prospecção | Agência | dias 8 a 11 | Guia `P00.5` | Conexões |
| &nbsp;&nbsp;↳ Business Manager, conta de anúncio, Página e dataset da Meta | | | Guia `P00.5` | |
| &nbsp;&nbsp;↳ Meta Ads conectado com Pixel e CAPI por etapa | | | Guia `P32` | |
| &nbsp;&nbsp;↳ WhatsApp conectado | | | Guia `P34` | |
| &nbsp;&nbsp;↳ Formulário ou webhook enviando lead ao CRM | | | Guia `P33` | |
| &nbsp;&nbsp;↳ Prospecção: chave de busca de empresas e canal de envio | | | manual | |
| 🎨 Desenvolver os criativos | Agência | dias 9 a 12 | Guia `P51` | Campanhas › Criativos |
| &nbsp;&nbsp;↳ 3 a 5 criativos com ganchos diferentes cadastrados | | | Guia `P51` | |
| &nbsp;&nbsp;↳ Abordagem do lead (primeira mensagem) | | | Guia `P54` | |
| Desenvolver relatórios ao vivo | Agência | dias 11 a 13 | Guia `P62` | Marketing › Dashboards; link público |
| &nbsp;&nbsp;↳ Painéis de tráfego e vendas conferidos | | | Guia `P62` | |
| &nbsp;&nbsp;↳ Metas do período preenchidas | | | Guia `P63` | |
| &nbsp;&nbsp;↳ Link público do cronograma e resultados enviado ao cliente | | | manual | |

**Vendas** — dias 8 a 15

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| 🎨 Desenhar processo de vendas e follow-up | Agência e cliente | dias 8 a 11 | Guia `P44` | CRM › Funis; Automações |
| &nbsp;&nbsp;↳ Tipos de agendamento e horários da equipe | | | Guia `P42` | |
| &nbsp;&nbsp;↳ Google Agenda conectado | | | Guia `P43` | |
| &nbsp;&nbsp;↳ Anti no-show: confirmações e lembretes | | | Guia `P44` | |
| &nbsp;&nbsp;↳ Follow-up de quem não respondeu | | | manual | |
| &nbsp;&nbsp;↳ Resposta rápida ao lead (primeira resposta em minutos) | | | Guia `P46` | |
| Desenvolver sistema de acompanhamento de métricas de vendas | Agência | dias 10 a 12 | Guia `P47` | CRM › Vendas; Dashboards |
| &nbsp;&nbsp;↳ Registro de vendas e parcelas no CRM | | | Guia `P47` | |
| &nbsp;&nbsp;↳ Meta de vendas e faturamento do mês | | | Guia `P63` | |
| 🎨 Definir scripts de vendas (método CLOSER) | Agência e cliente | dias 10 a 13 | Guia `P45` | Respostas rápidas; Anotações |
| &nbsp;&nbsp;↳ Roteiro de qualificação e de reunião | | | manual | |
| &nbsp;&nbsp;↳ Respostas rápidas das objeções mais comuns | | | Guia `P45` | |
| Implementar o CRM com clientes e leads atuais | Agência | dias 11 a 14 | Guia `P40` | CRM › Importar leads |
| &nbsp;&nbsp;↳ Importar a base atual de leads e clientes | | | manual | |
| &nbsp;&nbsp;↳ Conferir origem e funil de cada lead importado | | | manual | |
| &nbsp;&nbsp;↳ Convidar o time comercial | | | Guia `P00.4` | |
| Treinamento do time de vendas | Agência e cliente | dias 13 a 15 | **novo** | Tarefas; Cronograma |

### Fase 2 — Aquisição (15 a 90 dias)
**Objetivo final:** Vamos encontrar um funil lucrativo para atrair leads qualificados e fazer a sua empresa vender.

**Produto e Oferta** — dias 15 a 60

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| 🎨 Teste A/B de ofertas e iscas — *Ofertas e iscas diferentes, lado a lado, comparadas por CPL e fechamento.* | Agência | dias 1 a 45 da fase | Guia `P24` | Estratégia › Produtos e ofertas; Campanhas |

**Advertising** — dias 15 a 90. *Escolha os canais que vai usar. Só as ações deles viram tarefas.*

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| 🎨 Teste de iscas e ofertas para atração dos leads | Agência | dias 1 a 30 da fase | Guia `P54` | Campanhas › Abordagens |
| 🎨 Adicionar qualificações e fricção para o volume extra se auto selecionar | Agência | dias 20 a 45 da fase | **novo** | Formulário e página de captura |
| **Tráfego pago** | | | | |
| 🎨 Desenvolver landing pages e formulários | Agência | dias 1 a 10 da fase | Guia `P30` | Campanhas › Cadastro (LP) |
| 🎨 Direcionar a gravação dos criativos | Agência | dias 3 a 8 da fase | Guia `P51` | Campanhas › Criativos |
| Design dos criativos estáticos | Agência | dias 5 a 12 da fase | Guia `P51` | Campanhas › Criativos |
| Edição dos criativos em vídeo | Agência | dias 8 a 15 da fase | Guia `P51` | Campanhas › Criativos |
| 🎨 Copywriting dos roteiros, legendas e landing pages | Agência | dias 3 a 12 da fase | Guia `P51` | Campanhas › Criativos |
| Configurar as campanhas de tráfego nas plataformas | Agência | dias 12 a 16 da fase | Guia `P52` | Campanhas › Cadastro |
| &nbsp;&nbsp;↳ Campanha cadastrada com orçamento, período, meta de leads e LP | | | Guia `P52` | |
| &nbsp;&nbsp;↳ Dados da Meta chegando | | | Guia `P53` | |
| 🎨 Acompanhar e otimizar as campanhas (novos criativos, ajustes dentro e fora do gerenciador) | Agência | toda semana | Guia `P51` | Campanhas; Guia › Ideias |
| 🎨 Pesquisar ganchos e referências de criativos | Agência | a cada 2 semanas | **novo** | Campanhas › Criativos |
| **Tráfego orgânico** | | | | |
| 🎨 Criar as LPs | Agência | dias 1 a 10 da fase | Guia `P30` | Campanhas › Cadastro (LP) |
| 🎨 Criar a estratégia de conteúdo | Agência | dias 1 a 7 da fase | Guia `P57` | Estratégia › Estratégias |
| 🎨 Direcionar as gravações | Agência | toda semana | **novo** | Tarefas |
| Edição de vídeo | Agência | toda semana | **novo** | Tarefas |
| Design dos posts estáticos | Agência | toda semana | **novo** | Tarefas |
| 🎨 Copy dos conteúdos | Agência | toda semana | **novo** | Tarefas |
| Metrificar e acompanhar os conteúdos por plataforma | Agência | toda semana | **novo** | Dashboards (manual por enquanto) |
| **Prospecção fria** | | | | |
| Desenvolver a estrutura de prospecção | Agência | dias 1 a 7 da fase | Guia `P55` | CRM › Prospecção |
| 🎨 Copywriting do script de prospecção ativa | Agência | dias 3 a 8 da fase | **novo** | Respostas rápidas; Prospecção |
| 🎨 Desenvolver o bot de IA para prospecção | Agência | dias 7 a 20 da fase | **novo** | Agentes de IA (hoje pausada) |
| Extrair as listas de leads | Agência | a cada 2 semanas | **novo** | CRM › Prospecção |
| Configurar a API oficial do WhatsApp | Agência | dias 3 a 10 da fase | Guia `P34` | Conexões › WhatsApp |
| Ativar e manter a IA | Agência | toda semana | **novo** | Agentes de IA |
| Metrificar e acompanhar os resultados | Agência | toda semana | **novo** | Dashboards › Prospecção |
| **Prospecção quente (indicações)** | | | | |
| 🎨 Desenvolver o script de indicações | Agência e cliente | dias 1 a 7 da fase | Guia `P56` | Respostas rápidas; Estratégia |
| 🎨 Copywriting do script de abordagens quentes | Agência | dias 3 a 10 da fase | **novo** | Respostas rápidas |

**Vendas** — contínuo

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| Acompanhar o time comercial | Agência | toda semana | **novo** | Dashboards › Atendimento |
| 🎨 Sessões de quebra de objeções com o time | Agência e cliente | a cada 2 semanas | **novo** | Agenda; Anotações |
| Analisar métricas de vendas | Agência | toda semana | Guia `P62` | Dashboards › Business |
| 🎨 Otimizar taxas de conversão (comparecimento, vendas e follow-ups) | Agência | a cada 2 semanas | Guia `P44` | Guia › Ideias; Automações |

**Customer Service** — dias 30 a 90. *O melhor cliente é o que já comprou de você: ativar os 4 R's (indicações, retenção, depoimentos, revenda).*

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| 🎨 Aplicar o método G.R.O.W.T.H | Agência e cliente | dias 30 a 45 da fase | **novo** | Automações; Anotações |
| 🎨 Desenvolver o script para pedir depoimentos de clientes satisfeitos | Agência | dias 30 a 40 da fase | **novo** | Respostas rápidas |
| Treinar o método H.E.A.R para lidar com clientes insatisfeitos | Agência e cliente | dias 40 a 55 da fase | **novo** | Tarefas; Cronograma |

### Fase 3 — Escala (a partir do funil validado)
**Objetivo final:** Com um funil validado, vamos criar e bater metas SMART e construir uma empresa que funcione sem você.

**Produto e Oferta** — ciclos

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| 🎨 Novas ofertas e expansão do LTV | Agência e cliente | todo mês | Guia `P24` | Estratégia › Produtos e ofertas |

**Advertising** — ciclos. *Mesmos canais que você escolheu na Fase 2.*

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| **Tráfego pago** | | | | |
| 🎨 Acompanhar e otimizar as campanhas | Agência | toda semana | Guia `P53` | Campanhas |
| 🎨 Pesquisar novas oportunidades | Agência | todo mês | **novo** | Guia › Ideias |
| 🎨 Criar novas campanhas e escalar a verba (picos de vendas, novas ofertas, novas iscas) | Agência | todo mês | Guia `P52` | Campanhas › Cadastro |
| **Tráfego orgânico** | | | | |
| 🎨 Acompanhar e otimizar a criação de conteúdo e o social selling com IA ou SDR | Agência | toda semana | **novo** | Tarefas |
| 🎨 Nova iniciativa (nova plataforma ou novo formato) | Agência e cliente | todo mês | **novo** | Estratégia › Estratégias |
| **Prospecção fria** | | | | |
| 🎨 Acompanhar e otimizar o funil com IA ou SDR | Agência | toda semana | **novo** | CRM › Prospecção |
| 🎨 Testar novas abordagens e escalar o time de vendas | Agência e cliente | todo mês | **novo** | Campanhas › Abordagens |
| **Prospecção quente (indicações)** | | | | |
| 🎨 Acompanhar e otimizar o funil com IA ou SDR | Agência | toda semana | **novo** | CRM |
| 🎨 Testar novas abordagens | Agência | todo mês | **novo** | Respostas rápidas |

**Vendas** — contínuo

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| Acompanhar o time comercial | Agência | toda semana | **novo** | Dashboards › Atendimento |
| 🎨 Sessões de quebra de objeções com o time | Agência e cliente | a cada 2 semanas | **novo** | Agenda; Anotações |
| Analisar métricas de vendas | Agência | toda semana | Guia `P62` | Dashboards › Business |
| 🎨 Escalar o time comercial (apoio na contratação e no treinamento de novos vendedores) | Agência e cliente | todo mês | **novo** | Equipe; Tarefas |

**Customer Service** — contínuo

| Ação | Quem | Prazo | Passo | No app |
|---|---|---|---|---|
| 🎨 Otimizar a jornada de sucesso dos clientes (pedido de depoimentos e indicações) | Agência e cliente | todo mês | **novo** | Automações |
| Analisar métricas de retenção e revenda | Agência | todo mês | Guia `P62` | Dashboards › Business |
| 🎨 Implementar IA humanizada para suporte aos clientes no WhatsApp | Agência e cliente | dias 1 a 45 da fase | **novo** | Agentes de IA (hoje pausada) |
| 🎨 Ações de reselling com CRM | Agência | todo mês | Guia `P75` | CRM; Automações |


## 9. Como encaixa no que existe
- **73 ações** no total, **42 já ligadas a um passo do Guia** e **31 novas** (nascem manuais e ganham detector quando houver sinal confiável). **37 configurações** viram checklist.
- **Passos P00 a P75 continuam.** A trilha é uma visão por cima, organizada do seu jeito.
- **Plano e tarefas (G4):** a geração automática estende o que já cria tarefa e liga ao Cronograma.
- **Dossiê e IA (G5), Ideias e Aprendizados (G6):** viram a engrenagem da etiqueta Decisão.
- **Protocolos da Estratégia** (persona, concorrência, oferta): são a entrada das ações de Produto e Oferta.
- **Telas existentes ficam intactas.** A trilha é a nova tela principal do Guia; as abas atuais (Plano, Ideias, Dossiê) continuam.
- **IA:** as ações de bot de IA e atendimento por IA aparecem na trilha, mas a IA segue **pausada** por decisão sua; a ação nasce como tarefa manual.

## 10. O que muda no código (resumo)
- `lib/guia/trilha.ts`: as 3 fases, áreas, ações, configurações e canais, com **id estável por ação** (por exemplo `F1.OB.01`). Funções puras `progressoDaFase`, `proximasAcoes`, `tarefasDaFase(inicio, canais)`, testadas.
- Perfil do Guia: canais escolhidos, faturamento mensal, data de início de cada fase.
- Exceções no banco, como no Guia atual: ação feita à mão, dispensada, vínculo com a tarefa criada. Reaproveita `guia_passos`; acrescenta apenas o que faltar. Migration `0706` (ou a próxima livre) em `supabase/migrations/` **e** no `baseline.sql`.
- Tela: componente da trilha (SVG simples do foguete e da linha, sem biblioteca), sanfona de áreas, prévia e botão de gerar.
- Rota de geração: `requireRole` + `requireSupportWrite(` + Zod + `ok()/fail()` + `audit()`; a organização vem da sessão, nunca do corpo.
- Texto da tela só em português.

## 11. Fases de construção
> **Situação em 29/11/2026:** T0 a T3 feitas; T4 feita menos as recorrentes; T5 só a Fase 3 (faltam detectores novos, avanço automático de fase, cartão no Início e visão do cliente); T6 parcial. O plano de execução, do maior ROI ao menor, está em `docs/PLANO-LACUNAS-DO-APP-M1.md` (seção "Plano de execução").

| Fase | Entrega |
|---|---|
| **T0** | Aprovar o plano e o protótipo; revisar o texto das ações |
| **T1** | Catálogo da trilha em código + funções puras + testes (sem tela) |
| **T2** | Tela da trilha como nova visão do Guia (sem gerar tarefa ainda) |
| **T3** | Geração automática de tarefas da Fase 1 com prazos, vínculo ao Cronograma e prévia |
| **T4** | Fase 2: escolha de canais e geração só do que foi escolhido; recorrentes |
| **T5** | Fase 3, detectores novos, avanço automático de fase, cartão no Início e visão do cliente |
| **T6** | Decisões registradas e validadas por resultado, com IA como copiloto de rascunho |

T2 já entrega o visual. T3 entrega o que mais pesa: a definição automática das tarefas.

## 12. Decisões para o Arthur
1. **3 fases** (Estruturação, Aquisição, Escala) estão certas, ou existe a quarta que você citou?
2. **O texto das ações** está fiel à sua metodologia? Mantive seus termos (CLOSER, G.R.O.W.T.H, H.E.A.R, 4 R's) sem explicar a sigla; corrigi só a grafia. Quer que eu inclua uma explicação curta de cada método?
3. **Quem faz cada ação** (Agência, Cliente ou os dois) e os **prazos** da Fase 2 e 3 são palpite meu em boa parte. Revise principalmente esses.
4. **Canais:** os 4 da sua estrutura bastam, ou entra "Busca e local" (Google Meu Negócio, anúncio de busca)?
5. **Subtarefas:** checklist na descrição da tarefa (simples, já) ou construir subtarefas no motor de Tarefas (melhor, mais trabalho)?
6. **Faturamento:** servir só de calibragem (como proposto), ou ainda quer níveis visíveis?
7. **Quem usa:** só a agência monta e acompanha, ou o dono da empresa também marca as ações dele?
8. **Começo:** gerar tarefas só da Fase 1 primeiro (T3), para testar com um cliente real antes de liberar as outras?
