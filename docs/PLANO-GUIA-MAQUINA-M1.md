# Plano — Máquina de Receita (o Guia como jogo visual)

Rascunho de 28/11/2026, **aguardando aprovação do Arthur**. Nada disto está no código ainda. O protótipo visual está no artefato "Máquina de Receita" desta sessão.

## 1. Em uma frase
Transformar a aba **Guia** num **foguete técnico com 12 pontos clicáveis**: cada ponto é uma área da empresa, o nível de faturamento decide o que se espera de cada uma, e dentro dela o app separa o que é **ciência** (checklist verificável) do que é **arte** (decisão que depende do negócio e se prova por resultado).

## 2. O que já existe e o que falta
O Guia de hoje (G1 a G6, no ar) já tem: catálogo de 45 passos por fase, diagnóstico por regras, perfil do cliente, plano com tarefas e Cronograma, Dossiê para IA, ideias a partir de resultados e aprendizados.

É um **motor de checklist**. Para o que você descreveu, faltam quatro coisas:

| Falta | Hoje | Proposta |
|---|---|---|
| Visão de conjunto bonita | Lista de passos por fase | Foguete com pontos numerados e cores de status |
| Níveis por faturamento | Só "essencial/recomendado" por nicho | 4 níveis, e o nível decide o que é esperado em cada área |
| Escolha de caminho | Passos de canal soltos (P55, P56, P57) | Árvore de habilidades: escolher o motor e ver só o que ele exige |
| Arte separada da ciência | Tudo é "passo feito ou não" | Arte tem 4 estados e só fica "validada" com dado |

**A camada nova não substitui o motor.** Ela organiza os 45 passos em 12 áreas e acrescenta o que falta. Das 103 tarefas de ciência desta proposta, **53 já existem** como passo do Guia e **50 são novas**.

## 3. A metáfora: foguete modular
**Recomendação: foguete.** Razões:
- Tem **motores a escolher** (canais), que é exatamente a árvore de decisão que você quer.
- Tem **altitude**, que mapeia faturamento sem forçar.
- Tem **contagem e lançamento**, bons para comemorar passagem de nível.
- Tem **partes com função clara** para os 12 pontos: casco, tanque, medidor, motores, entrada de ar, aletas, cabine, telemetria, reentrada, piloto, torre, nariz.
- A planta técnica com pontos numerados é o mesmo formato da imagem da oficina.

**Alternativas e por que não:**
- *Prédio em construção:* ótimo para "não pule a fundação", mas não tem escolha de caminho e um prédio não "decola". Serviria bem como metáfora só do Nível 1.
- *Carro de F1 em telemetria:* é o que mais se parece com a imagem enviada, mas o carro não cresce em estágios.

**Um limite honesto da metáfora:** foguetes reais *descartam* estágios, e na empresa você não descarta a fundação. Por isso usamos **zonas de altitude** (Rampa, Atmosfera, Órbita, Espaço) e não "estágios que se separam".

## 4. Ciência e Arte
| | 🔬 Ciência | 🎨 Arte |
|---|---|---|
| O que é | O que precisa existir | O que você decide |
| Teste | Duas empresas boas fariam igual? | A resposta muda com público, ticket e orçamento? |
| Exemplo | Ter pixel, CRM, conta de anúncios | Qual posicionamento, qual gancho, qual canal |
| No app | Checklist. O sistema detecta quando pode; senão se marca à mão | Decisão registrada, com protocolo e IA como copiloto de rascunho |
| Fica "pronto" quando | Está feito | Uma pessoa decidiu e, depois, o resultado confirmou |

**Como a arte vira método.** Arte não se confere por existir; se prova por resultado. Cada decisão passa por 4 estados:

1. **Pendente** — ninguém decidiu.
2. **Rascunho** — a IA ou a equipe propôs, ninguém aprovou.
3. **Decidida** — uma pessoa aprovou e registrou. É o que deixa o ponto verde.
4. **Validada** — o dado confirmou (por exemplo CPL dentro da meta por 14 dias). É o anel roxo.

Cada decisão de arte traz **"valida quando"**: a métrica e o prazo que a confirmam. Isso se liga às **Ideias e Aprendizados** (G6): hipótese, medição depois de N dias, veredito. É o método científico aplicado à parte criativa, que é o que você quer "metodificar".

**Cores dos pontos do foguete:**
- 🔴 **Vazamento:** esperado neste nível, e ciência e arte quase não começaram.
- 🟡 **Em construção:** ciência pronta sem arte decidida, ou arte decidida sem a base técnica. É o estado mais comum e mais útil.
- 🟢 **Operacional:** ciência completa e arte decidida.
- 🟣 anel roxo: arte **validada** por resultado.
- ⚪ tracejado: área de um nível acima (aparece, mas não cobra).

## 5. Níveis por faturamento
Inspirado na lógica do roadmap do Hormozi (oferta primeiro, depois um canal até dar lucro, depois conversão e LTV, depois escala), **sem citar os números exatos dele**, que não estão neste repositório. Os limites abaixo são os do seu rascunho, em R$ por mês, **a calibrar por nicho**.

| Nível | Zona | Faturamento | Degrau | Foco |
|---|---|---|---|---|
| 1 | Rampa | R$ 0 a 30 mil | Essencial | Provar que alguém paga pela oferta. Nada de escala. |
| 2 | Atmosfera | R$ 30 a 150 mil | Básico | Escolher UM canal e fazer funcionar com rastreio até a venda. |
| 3 | Órbita | R$ 150 a 500 mil | Intermediário | Fechar o balde furado: conversão comercial, dados e retenção. |
| 4 | Espaço | R$ 500 mil+ | Avançado | Escalar com sistemas, time e IA sem depender do dono. |

**Duas decisões de desenho que proponho (diferentes do seu rascunho):**

1. **Trava suave, não dura.** Nenhuma área fica escondida: as de níveis acima aparecem tracejadas e não cobram. O modo foco mostra só o nível atual. Motivo: a agência trabalha com cliente que não cabe numa caixa (fatura R$ 200 mil mas não tem CRM) e trava dura frustra. O gestor pode sempre abrir tudo.
2. **O nível vem do faturamento, mas a prioridade vem do gargalo.** O faturamento diz o que se *espera*; a distância entre o esperado e o feito diz o que fazer *primeiro*. Quem fatura 80 mil e não registra vendas tem um vazamento de Nível 2 que passa na frente de qualquer coisa do Nível 3.

**Mais um ajuste ao rascunho:** o **CRM mínimo** (registrar lead, conversa e venda) entra já no Nível 1, porque sem ele não existe prova de que a oferta vende. O CRM *completo* (SLA, follow-up, playbook) fica no Nível 3.

## 6. As 12 áreas, degrau por degrau
Cada área é um ponto no foguete. "No Guia hoje" mostra a que passo existente a tarefa corresponde; **novo** é o que o catálogo ainda não tem.

### 1. Marca e Posicionamento — *Casco* (nasce no nível 1)
Quem você é, para quem e por que escolher você.

**Essencial (nível 1)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Nome e domínio definidos | **novo** | — |
| 🔬 Ciência | Identidade mínima: logo, 2 cores, 1 fonte | `P12` | — |
| 🔬 Ciência | Dados da empresa e marca cadastrados no sistema | `P00.2` | — |
| 🔬 Ciência | Perfil público mínimo (Instagram, Google Meu Negócio, WhatsApp Business) com foto e bio | `P00.6` | — |
| 🎨 Arte | Posicionamento inicial: para quem, qual problema, por que você | `P11` | 5 pessoas do público repetem sua frase com as palavras delas |

**Básico (nível 2)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Mapeamento do funil atual (kick-off) e SWOT | `P10` | — |
| 🔬 Ciência | Canais online listados, com prints do estado atual | `P11` | — |
| 🔬 Ciência | Manual de marca: cores, tipografia, tom de voz | `P12` | — |
| 🎨 Arte | Inimigo comum, promessa central e mecanismo único (premissa persuasiva) | `P25` | CTR e taxa de resposta acima da média do nicho |

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Banco de provas organizado: depoimentos, cases e números | **novo** | — |
| 🔬 Ciência | Biblioteca de ativos e templates de marca | **novo** | — |
| 🎨 Arte | Narrativa consistente em todos os pontos de contato | **novo** | Pergunta 'como nos conheceu e o que achou' vira padrão no pós-venda |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Guia de marca para terceiros (agências, freelancers, parceiros) | **novo** | — |
| 🔬 Ciência | Registro da marca (INPI) | **novo** | — |
| 🎨 Arte | Território de autoridade: a ideia que só a sua marca ocupa | **novo** | Buscas pelo nome da marca crescendo mês a mês |

### 2. Oferta e Preço — *Tanque* (nasce no nível 1)
O que você vende, por quanto e por que é difícil dizer não.

**Essencial (nível 1)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Produto ou serviço principal com entrega e prazo definidos | `P24` | — |
| 🔬 Ciência | Estudo de persona básico (quem compra, dores, desejos) | `P21` | — |
| 🔬 Ciência | Preço, margem e ponto de equilíbrio calculados | **novo** | — |
| 🎨 Arte | Oferta com promessa clara pela equação de valor (resultado sonhado, probabilidade, tempo, esforço) | `P24` | 3 vendas nesse preço sem desconto |

**Básico (nível 2)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Análise de concorrência (3 ou mais) | `P22` | — |
| 🔬 Ciência | Pesquisa de mercado: tamanho, tendências, sazonalidade | `P20` | — |
| 🔬 Ciência | Planejamento empresarial: metas e capacidade de entrega | `P23` | — |
| 🔬 Ciência | Garantia e bônus definidos | `P24` | — |
| 🎨 Arte | Diferenciação frente à concorrência e nome da oferta | `P22` | Taxa de fechamento por conversa ou reunião |

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Esteira: porta de entrada, produto principal e premium | **novo** | — |
| 🔬 Ciência | Lead magnet (isca) alinhado à oferta | `P26` | — |
| 🔬 Ciência | Preço testado por segmento ou pacote | **novo** | — |
| 🎨 Arte | Âncora e pacotes (bom, melhor, ótimo) | **novo** | Ticket médio e fechamento por pacote |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Revisão da oferta a cada 6 meses (o passo P24 do Guia vence) | `P24` | — |
| 🔬 Ciência | Novos produtos validados com a base de clientes | **novo** | — |
| 🎨 Arte | Expansão para novo segmento ou mercado | **novo** | Receita de novos produtos sobre o total |

### 3. Finanças e Unit Economics — *Medidor de combustível* (nasce no nível 1)
Quanto custa conseguir um cliente e quanto ele devolve.

**Essencial (nível 1)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Conta PJ separada e controle de entradas e saídas | **novo** | — |
| 🔬 Ciência | Meta de faturamento do mês definida | `P23` | — |
| 🔬 Ciência | Margem e ponto de equilíbrio conhecidos | **novo** | — |
| 🎨 Arte | Quanto reinvestir em crescimento e quanto guardar | **novo** | Caixa cobre 1 mês de custos fixos |

**Básico (nível 2)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Orçamento mensal de marketing definido | `P52` | — |
| 🔬 Ciência | Todas as vendas registradas no CRM | `P47` | — |
| 🔬 Ciência | CPL e CAC estimados por canal | **novo** | — |
| 🎨 Arte | CAC máximo aceitável para este negócio | **novo** | CAC realizado abaixo do máximo por 60 dias |

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | CAC, LTV e payback por canal no painel | `P62` | — |
| 🔬 Ciência | Fluxo de caixa projetado e DRE simples | **novo** | — |
| 🔬 Ciência | Reserva de caixa de 3 meses | **novo** | — |
| 🎨 Arte | Como dividir a verba entre canais | **novo** | LTV:CAC saudável (referência de mercado: 3 para 1, a calibrar) |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Orçamento anual por área | **novo** | — |
| 🔬 Ciência | Margem líquida por linha de produto | **novo** | — |
| 🎨 Arte | Quando contratar e quando automatizar | **novo** | Margem líquida estável crescendo a receita |

### 4. Canais de Aquisição — *Motores* (nasce no nível 2)
Por onde os clientes chegam. Aqui você escolhe o caminho (árvore de habilidades).

**Básico (nível 2)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Canal principal escolhido e registrado (ver Caminhos) | **novo** | — |
| 🔬 Ciência | Pré-requisitos do canal escolhido cumpridos | **novo** | — |
| 🔬 Ciência | Estratégia de marketing escrita para o canal | `P50` | — |
| 🎨 Arte | Escolha do canal pelo público, ticket e orçamento | **novo** | Primeiro lead qualificado em até 30 dias |

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Canal principal otimizado: metas de CPL e CAC batidas por 60 dias | `P63` | — |
| 🔬 Ciência | Segundo canal ligado em escala de teste | **novo** | — |
| 🎨 Arte | Qual será o segundo canal | **novo** | Segundo canal com 10 a 15% dos leads sem subir o CAC |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Três ou mais canais ativos, com remarketing | **novo** | — |
| 🔬 Ciência | Programa de parcerias ou afiliados | `P56` | — |
| 🎨 Arte | Papel de cada canal no funil | **novo** | Nenhum canal passa de 50% da receita |

### 5. Captação — *Entrada de ar* (nasce no nível 2)
O lugar onde o interessado vira lead e chega no CRM com origem.

**Básico (nível 2)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Landing page ou fluxo de WhatsApp da oferta | `P30` | — |
| 🔬 Ciência | Meta Ads conectado com Pixel e CAPI | `P32` | — |
| 🔬 Ciência | Lead chegando no CRM com campanha e anúncio de origem | `P33` | — |
| 🔬 Ciência | WhatsApp conectado | `P34` | — |
| 🎨 Arte | Estrutura da página a partir da persona: promessa, provas, objeções, chamada para ação | `P21` | Taxa de conversão da página e connect rate |

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Teste A/B de título e página | **novo** | — |
| 🔬 Ciência | Página de obrigado com evento rastreado | **novo** | — |
| 🔬 Ciência | Site institucional | `P31` | — |
| 🎨 Arte | Quanto filtrar o lead: volume contra qualidade | **novo** | Percentual de MQL e CPL do qualificado |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Páginas por segmento ou campanha | **novo** | — |
| 🔬 Ciência | Conteúdo âncora para busca (SEO) | **novo** | — |
| 🎨 Arte | Personalização da mensagem por segmento | **novo** | Conversão por segmento acima da página geral |

### 6. Mensagem e Criativos — *Aletas* (nasce no nível 2)
O que você diz, com que gancho e em que formato.

**Básico (nível 2)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | 3 a 5 criativos iniciais com ganchos diferentes | `P51` | — |
| 🔬 Ciência | Abordagem do lead (primeira mensagem) escrita | `P54` | — |
| 🎨 Arte | Ganchos a partir das dores e do nível de consciência da persona | `P21` | CTR de 0,8% ou mais e taxa de resposta da abordagem |

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Renovação de criativos a cada 30 dias (o passo P51 do Guia vence) | `P51` | — |
| 🔬 Ciência | Banco de testes: hipótese, resultado, aprendizado | `P74` | — |
| 🔬 Ciência | Calendário de conteúdo (se o canal for conteúdo) | `P57` | — |
| 🎨 Arte | Ângulos e formatos por etapa do funil | **novo** | Criativo vencedor se repete em 2 ciclos |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Linha de produção de criativos com templates e variações por IA | **novo** | — |
| 🎨 Arte | Voz da marca preservada em escala | **novo** | Custo por criativo vencedor caindo |

### 7. Atendimento e Vendas — *Cabine comercial* (nasce no nível 1)
O que acontece entre o lead chegar e o dinheiro entrar.

**Essencial (nível 1)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | WhatsApp respondido em até 1 hora no horário comercial | `P34` | — |
| 🔬 Ciência | Registro mínimo: lead, conversa, venda | `P47` | — |
| 🔬 Ciência | Link de pagamento ou Pix para fechar | `P48` | — |
| 🎨 Arte | Script de abordagem 1 a 1 para descobrir as objeções reais | **novo** | Lista das 10 objeções mais comuns |

**Básico (nível 2)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Funil do CRM com etapas de ganho e perda | `P40` | — |
| 🔬 Ciência | Próximo passo padrão por etapa | `P41` | — |
| 🔬 Ciência | Respostas rápidas | `P45` | — |
| 🔬 Ciência | Agenda com tipos e horários (se vende por agendamento) | `P42` | — |
| 🎨 Arte | Roteiro de qualificação | **novo** | Taxa de lead para conversa e para agendamento |

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Primeira resposta medida em minutos | `P46` | — |
| 🔬 Ciência | Anti no-show com confirmação e lembretes | `P44` | — |
| 🔬 Ciência | Follow-up automático de quem sumiu | `P75` | — |
| 🔬 Ciência | Playbook comercial documentado (SDR e closer) | **novo** | — |
| 🔬 Ciência | Distribuição de leads entre atendentes | **novo** | — |
| 🎨 Arte | Tom, rapport e quebra de objeções | **novo** | Lead para venda e no-show abaixo de 30% |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Metas e comissão por pessoa | **novo** | — |
| 🔬 Ciência | Análise de calls e treinamento contínuo | **novo** | — |
| 🎨 Arte | Pitch por segmento | **novo** | Conversão por vendedor dentro da faixa esperada |

### 8. Dados e Rastreamento — *Telemetria* (nasce no nível 2)
Saber de onde veio cada real e onde o funil vaza.

**Básico (nível 2)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Pixel e CAPI funcionando | `P32` | — |
| 🔬 Ciência | UTM padronizado nas campanhas | **novo** | — |
| 🔬 Ciência | Origem gravada em cada lead | `P33` | — |
| 🎨 Arte | Quais números olhar toda semana | **novo** | 90% dos leads com origem identificada |

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Painéis de CAC, ROAS e LTV | `P62` | — |
| 🔬 Ciência | Meta contra realizado do mês | `P63` | — |
| 🔬 Ciência | Reunião mensal de resultados com aprendizados registrados | `P74` | — |
| 🎨 Arte | Diagnóstico do gargalo: em que etapa do funil o dinheiro vaza | **novo** | Ideias do Guia aceitas e medidas depois |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | BI consolidado de todos os canais | **novo** | — |
| 🔬 Ciência | Previsão de receita | **novo** | — |
| 🎨 Arte | Métrica guia da empresa (north star) | **novo** | Previsão dentro de 10% do realizado |

### 9. Retenção e Esteira — *Reentrada e reaproveitamento* (nasce no nível 2)
Fazer o cliente comprar de novo e trazer outros.

**Básico (nível 2)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Contato pós-venda manual com pedido de depoimento e indicação | **novo** | — |
| 🎨 Arte | Momento certo de pedir indicação | **novo** | Primeiros clientes vindos por indicação |

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Onboarding do cliente estruturado | **novo** | — |
| 🔬 Ciência | Reativação de base antiga | `P75` | — |
| 🔬 Ciência | Oferta de recompra ou upsell na esteira | **novo** | — |
| 🎨 Arte | Jornada de transformação do cliente | **novo** | Taxa de recompra e NPS |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Programa de indicação com regra e recompensa | `P56` | — |
| 🔬 Ciência | Plano recorrente ou clube | **novo** | — |
| 🎨 Arte | Gatilho que faz o cliente indicar | **novo** | Percentual de novos clientes por indicação |

### 10. IA e Automação — *Piloto automático* (nasce no nível 2)
A IA como copiloto da arte primeiro; como operadora só depois.

**Básico (nível 2)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Dossiê do projeto gerado para usar IA na sua conta | **novo** | — |
| 🎨 Arte | Revisar e adaptar rascunhos da IA (persona, concorrência, copy) antes de publicar | **novo** | Nada publicado sem revisão humana |

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Automações de follow-up e anti no-show sem IA | `P44` | — |
| 🔬 Ciência | IA em modo Assistido: sugere resposta, pessoa aprova | **novo** | — |
| 🔬 Ciência | Transcrição e resumo de conversas | **novo** | — |
| 🎨 Arte | Voz da marca dentro do prompt | **novo** | Taxa de sugestões aprovadas sem edição |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Agente de IA no WhatsApp qualificando 24 horas | **novo** | — |
| 🔬 Ciência | Agendamento automático na agenda do time | **novo** | — |
| 🔬 Ciência | Reativação de base feita por IA | **novo** | — |
| 🔬 Ciência | Avaliação do agente e lições aplicadas | **novo** | — |
| 🎨 Arte | Quando a IA passa para uma pessoa e como soa humana | **novo** | Qualificação correta e satisfação do lead |

### 11. Time e Processos — *Torre de lançamento* (nasce no nível 2)
Fazer a empresa funcionar sem depender só do dono.

**Básico (nível 2)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Equipe e papéis definidos no sistema | `P00.4` | — |
| 🔬 Ciência | Cronograma semanal com responsáveis | `P60` | — |
| 🎨 Arte | O que o dono faz e o que passa a outra pessoa | **novo** | Semana fecha com as tarefas do cronograma concluídas |

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Processos escritos das 5 rotinas críticas | **novo** | — |
| 🔬 Ciência | Primeira contratação: atendimento, SDR ou social | **novo** | — |
| 🎨 Arte | Cultura e critérios de contratação | **novo** | Rotina rodando 2 semanas sem o dono |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Gestor comercial e de marketing | **novo** | — |
| 🔬 Ciência | Metas por área e rotina de reuniões | **novo** | — |
| 🎨 Arte | O que delegar e o que manter | **novo** | Faturamento cresce sem o dono na operação |

### 12. Autoridade e Omnichannel — *Nariz* (nasce no nível 3)
Ser a marca que o mercado procura, em todos os canais.

**Intermediário (nível 3)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Google Meu Negócio e avaliações em dia | `P35` | — |
| 🔬 Ciência | Conteúdo de autoridade com frequência definida | `P57` | — |
| 🎨 Arte | Assunto em que a marca quer ser referência | **novo** | Leads orgânicos crescendo |

**Avançado (nível 4)**

| | Item | No Guia hoje | Valida quando |
|---|---|---|---|
| 🔬 Ciência | Presença em imprensa, eventos ou parcerias de peso | **novo** | — |
| 🔬 Ciência | Comunidade própria | **novo** | — |
| 🔬 Ciência | Remarketing em todos os canais | **novo** | — |
| 🎨 Arte | Marca difícil de copiar | **novo** | Buscas pela marca e indicação espontânea |


## 7. Caminhos: a árvore de habilidades (área 4)
Aqui entra a parte mais "arte" da sua descrição. A regra da casa: **um canal principal até ele dar lucro; o segundo só no Nível 3.** São 5 caminhos (os 4 clássicos de gerar demanda mais busca/local, que pesa em clínica, advogado e serviço local).

### Rede e indicação (Warm outreach)
Vender para quem já confia em você ou em quem confia em você.

- **Serve quando:** Ticket médio ou alto; Pouco ou nenhum orçamento de mídia; Mercado onde a confiança decide; Oferta ainda sendo validada.
- **Não serve quando:** Você precisa de volume previsível acima da sua rede.
- **Entrada:** Lista de contatos e script de abordagem. Custo de mídia zero.
- **Prazo:** Primeiras vendas em 1 a 3 semanas.
- **Mede:** Conversas por semana, Taxa de conversa para venda, Indicações por cliente.
- 🔬 **Ciência:** Lista de 100 pessoas ou empresas que conhecem você; Script de mensagem curta e pessoal; CRM com próximo passo por contato; Meta diária de conversas.
- 🎨 **Arte:** Qual pedido fazer a cada pessoa (compra, indicação, apresentação); Como oferecer sem soar pressão; Prova social usada em cada conversa.
- **No app hoje:** CRM, tarefas, respostas rápidas. Pronto.

### Prospecção ativa (Cold outreach)
Procurar quem tem o problema e abordar primeiro, por WhatsApp, e-mail, ligação ou LinkedIn.

- **Serve quando:** Mercado pequeno e identificável; Ticket alto e ciclo longo; Venda para empresas; Pouco orçamento de mídia.
- **Não serve quando:** Ticket baixo que não paga o tempo da abordagem; Público que não aceita contato frio.
- **Entrada:** Lista segmentada, ferramenta de contato e cadência. Custo baixo, tempo alto.
- **Prazo:** Primeiras respostas em 1 a 2 semanas; ritmo estável em 6 a 8.
- **Mede:** Contatos por dia, Taxa de resposta, Reuniões marcadas, Custo por reunião.
- 🔬 **Ciência:** Lista segmentada com dados de contato; Cadência de 4 a 6 toques em canais diferentes; CRM de prospecção com resultado por tentativa; Regras de contato e opt-out (LGPD).
- 🎨 **Arte:** Primeira linha que quebra o padrão; Personalização por segmento; Como contornar o 'não tenho interesse'.
- **No app hoje:** Prospecção, cadência e Modo prospecção. Código pronto, aguardando teste real.

### Conteúdo orgânico (Content)
Atrair atenção com conteúdo útil e converter quem chega.

- **Serve quando:** Alguém com rosto e tempo para produzir; Ciclo de decisão longo; Marca pessoal ou de autoridade; Orçamento baixo, paciência alta.
- **Não serve quando:** Você precisa de caixa em menos de 60 dias; Ninguém quer aparecer ou produzir toda semana.
- **Entrada:** Equipamento básico e 5 a 10 horas por semana. Resultado leva meses.
- **Prazo:** Sinal em 60 a 90 dias; tração em 6 meses.
- **Mede:** Alcance e retenção, Seguidores qualificados, Leads orgânicos, Custo de produção por lead.
- 🔬 **Ciência:** Calendário editorial com frequência fixa; Plataforma escolhida pelo público; Chamada para ação em cada peça; Captura de lead (link, isca, WhatsApp).
- 🎨 **Arte:** Qual assunto e qual ângulo só você pode contar; Gancho dos primeiros 3 segundos; Equilíbrio entre educar e vender.
- **No app hoje:** Estratégia e cronograma ajudam a planejar. Métricas de redes e publicação ainda são só plano; acompanhar à mão.

### Tráfego pago (Paid ads)
Comprar atenção qualificada e medir cada real até a venda.

- **Serve quando:** Oferta já validada (3 vendas ou mais); Orçamento mensal de mídia; Ticket que paga o CAC; Mercado grande.
- **Não serve quando:** A oferta ainda não vende sozinha na conversa; Não há ninguém para atender rápido; Sem rastreio até a venda.
- **Entrada:** Mídia de R$ 1,5 a 3 mil por mês no mínimo, página, criativos e atendimento rápido.
- **Prazo:** Dados em 2 a 6 semanas; otimização em 60 a 90 dias.
- **Mede:** CPL e CPL qualificado, CAC, ROAS, Taxa da página, Lead para venda.
- 🔬 **Ciência:** Business Manager, conta de anúncio, Página e dataset; Pixel e CAPI com evento por etapa; Landing page ou fluxo de WhatsApp; Campanha com meta de leads, CPL e orçamento; Venda registrada no CRM para fechar o laço.
- 🎨 **Arte:** Ganchos dos criativos a partir da persona; Estrutura e promessa da página; Quanto filtrar o lead; Quando escalar verba e quando trocar criativo.
- **No app hoje:** Campanhas, Meta Ads, CAPI, criativos, painéis e Guia. Pronto e no ar.

### Busca e local (Intenção de compra)
Aparecer quando a pessoa já está procurando: Google Meu Negócio, busca e anúncio de busca.

- **Serve quando:** Negócio local ou de serviço; Cliente que pesquisa antes de comprar; Urgência (clínica, advogado, oficina).
- **Não serve quando:** Produto que ninguém procura ainda (precisa criar demanda).
- **Entrada:** Ficha do Google completa e avaliações. Anúncio de busca opcional.
- **Prazo:** Ficha em dias; resultado orgânico em 2 a 3 meses.
- **Mede:** Ligações e rotas no Google, Avaliações novas, Leads por busca, CPL do anúncio de busca.
- 🔬 **Ciência:** Google Meu Negócio completo; Pedido de avaliação após cada venda; Página local com endereço, serviços e WhatsApp; Rastreio de ligações e cliques.
- 🎨 **Arte:** Quais serviços destacar; Como responder avaliações; Termos de busca que o cliente usa.
- **No app hoje:** Passo de Google Meu Negócio fica manual. Google Ads (painel) ainda pendente.


### Como o app ajuda a escolher
Seis perguntas somam pontos por caminho. É **heurística para começar a conversa, não verdade**: os pesos precisam ser calibrados com casos reais. Duas regras valem mais que a soma: **oferta não validada tira o tráfego pago da frente** (volte à área 2), e **sem orçamento de mídia o pago some da lista**.

**Você já fez pelo menos 3 vendas dessa oferta?**
- Sim
- Ainda não → pago -4, warm +3, cold +1 ⚠ Antes de ligar qualquer motor de mídia, valide a oferta (hotspot 2) com conversas diretas.

**Como o seu cliente costuma decidir comprar?**
- Procura no Google quando precisa → busca +3, pago +1, warm +1
- Descobre nas redes, por anúncio ou conteúdo → pago +2, conteudo +2
- É decisor de empresa e precisa ser abordado → cold +3, warm +2, conteudo +1
- Compra por indicação de quem confia → warm +3, busca +1

**Qual o ticket médio da venda?**
- Até R$ 300 → pago +2, conteudo +2, cold -2, warm -1
- R$ 300 a R$ 3 mil → pago +2, busca +1, warm +1, conteudo +1
- R$ 3 mil a R$ 20 mil → cold +2, warm +2, pago +1, conteudo +1
- Acima de R$ 20 mil → cold +3, warm +3, pago -1

**Quanto dá para investir em mídia por mês?**
- Nada por enquanto → pago -3, warm +2, cold +2, conteudo +2, busca +1
- Até R$ 3 mil → pago +1, busca +1
- R$ 3 mil a R$ 15 mil → pago +3, busca +1
- Mais de R$ 15 mil → pago +3, busca +2

**Alguém consegue produzir conteúdo toda semana?**
- Sim, e a pessoa aceita aparecer → conteudo +3
- Tenho equipe ou agência para isso → conteudo +2
- Não tenho tempo nem quero aparecer → conteudo -2

**Quantos compradores em potencial dá para listar pelo nome?**
- Poucos (menos de mil) → cold +3, warm +2
- Milhares → cold +1, pago +1
- Muitos e dispersos → pago +2, conteudo +1, busca +1


Depois da escolha, os pré-requisitos do caminho viram **tarefas do plano** (G4), cada uma ligada ao passo do Guia ou marcada como nova.

## 8. A mecânica do jogo
- **Altitude (%):** média ponderada dos itens esperados no nível. Ciência conta 1 ao marcar; arte conta 0, 1/3, 2/3, 1 pelos 4 estados.
- **Missões:** as 3 a 5 mais importantes, da base para cima (menor degrau primeiro, depois menor número de área). Mantém a regra do Guia de nunca mostrar a lista inteira.
- **Conquistas** (marcos medidos pelo sistema, sem pontos artificiais): primeira venda · oferta validada (3 vendas) · primeiro lead rastreado até a venda · primeiro CAC calculado · primeira campanha com ROAS positivo · primeira venda por indicação · primeira resposta ao lead abaixo de 5 minutos · rotina rodando 2 semanas sem o dono · previsão de receita dentro de 10%.
- **Lançamento de nível:** ao fechar todas as áreas esperadas, uma tela comemorativa mostra o que foi feito e apresenta o foco do próximo nível.
- **Visão do cliente:** o cliente (viewer) vê só o foguete e o que é dele, sem as decisões internas da agência.

## 9. Como encaixa no que existe
- **Catálogo:** os passos P00 a P75 continuam. A Máquina é uma **visão por cima**: cada tarefa de ciência aponta para um passo (`P24`) ou nasce como passo novo. Passos do catálogo que a proposta não usou: P00.1, P00.3, P00.5, P43, P53, P55, P61 (continuam existindo como detalhe interno); P25 aparece como arte.
- **Diagnóstico e detectores:** reaproveitados. Os 50 passos novos nascem **manuais** (🔴 no mapa de confiança) e ganham detector quando houver sinal confiável.
- **Plano e tarefas (G4), Dossiê e "minha conta" (G5), Ideias e Aprendizados (G6):** viram a engrenagem da arte (rascunho, decisão, validação).
- **Protocolos da Estratégia** (persona, mercado, concorrência, oferta): são a *entrada* das decisões de arte. Publicar a página do protocolo conta como "decidida" quando houver vínculo.
- **Telas existentes ficam intactas.** O foguete é uma aba nova dentro do Guia.

## 10. O que muda no código (resumo)
Segue o padrão do Guia: catálogo e regras em **código testável**, só as exceções no banco.
- `lib/guia/maquina.ts`: as 12 áreas, os degraus, os itens e as ligações com `P..`; funções puras `medirArea`, `altitude`, `missoes`, `recomendarCaminho` (testadas).
- `guia_perfil`: acrescentar `faturamento_mensal_cents` e `caminho_principal` / `caminho_secundario`.
- Nova tabela `guia_decisoes` (organização, área, degrau, índice, estado 0 a 3, texto da decisão, quem e quando, vínculo com página de estratégia ou ideia). RLS por organização, gravação por gerente, `audit()` com ações novas. Migration `0706` (ou o próximo livre) em `supabase/migrations/` **e** no `baseline.sql`.
- Tela: aba "Mapa" no `/app/guia` com o SVG do protótipo (componente próprio, sem biblioteca), abas "Caminhos" e "Ciência e Arte".
- Sem HTTP em trigger; texto da tela só em português; porta no `lib/navigation/catalogo.ts` não muda (a aba fica dentro do Guia).

## 11. Fases (uma de cada vez, cada uma testável)
| Fase | Entrega | IA |
|---|---|---|
| **M0** | Aprovar este plano e o protótipo; calibrar os limites de faturamento | Não |
| **M1** | Catálogo da Máquina em código + funções puras + testes (sem tela) | Não |
| **M2** | Faturamento no perfil, nível calculado, passos novos como manuais | Não |
| **M3** | Aba **Mapa** (foguete interativo) e missões, com `guia_decisoes` | Não |
| **M4** | Aba **Caminhos**: perguntas, escolha de motor e pré-requisitos viram plano | Não |
| **M5** | Arte com IA: rascunho por decisão a partir do Dossiê e validação ligada às Ideias | Sim, na conta do Arthur primeiro |
| **M6** | Conquistas, lançamento de nível, cartão no Início e visão do cliente | Não |

M3 já entrega o visual que você quer. A IA fica por último, como no Guia (IA é o último andar, não o alicerce).

## 12. Riscos
- **Virar enfeite:** o foguete precisa levar à ação. Todo ponto abre as missões daquela área e cada missão abre a tela onde se faz.
- **Detector errar:** os 50 itens novos nascem manuais. "Como sei" sempre visível e marcação à mão sempre permitida.
- **Limites de faturamento errados por nicho:** são parâmetro por empresa, não constante. Um dentista a R$ 80 mil tem problemas diferentes de uma loja.
- **Arte virar burocracia:** só o estado "Decidida" é obrigatório para ficar verde. "Validada" é bônus.
- **Pesos da árvore de caminhos:** heurística. Tratar como sugestão e ajustar com casos reais.

## 13. Decisões para o Arthur
1. **A metáfora do foguete serve?** (recomendado) Ou prefere prédio ou carro?
2. **Limites de faturamento:** os 4 níveis do rascunho (30 mil, 150 mil, 500 mil) estão bons para os seus clientes? Quer limites por nicho?
3. **Trava suave** (recomendado) ou trava dura entre níveis?
4. **12 áreas:** falta alguma ou sobra alguma? Em especial Finanças (3) e Time e Processos (11), que não existem no Guia hoje.
5. **Os 5 caminhos:** concorda com a lista? (acrescentei "Busca e local".) Deve existir um caminho de **parcerias e afiliados** separado?
6. **Conquistas:** a lista da seção 8 é boa ou quer outras?
7. **Quem usa:** só a agência ao montar o plano do cliente, ou o dono da empresa também vê e mexe?
8. **Prioridade:** começar pela M1 e M3 (visual) logo, ou ajustar o conteúdo das 12 áreas primeiro?
