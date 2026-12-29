/**
 * OS PROMPTS DO MÉTODO M1, um para cada página da Estratégia, e o formato do texto estruturado.
 *
 * Fonte: os prompts que a agência usa no Notion (persona, árvore de situações, premissa, MQL, pesquisa
 * de mercado, estratégia, concorrente e planejamento), com o papel, as etapas e as perguntas de lá.
 * Três coisas mudaram para funcionar dentro do app:
 *   1. Os campos [PREENCHER] e [COLE AQUI] saíram: o Dossiê do projeto vai junto, sozinho.
 *   2. O formato da resposta saiu: quem manda é o MOLDE da página, que `prompts.ts` põe no fim.
 *   3. O que já tem página própria não se repete em outra (ex.: SWOT, persona e oferta).
 *
 * Este é o texto PADRÃO. A agência edita cada prompt na tela (tabela `plataforma_guia_prompts`) e o dela
 * vale no lugar deste. O app não lê `docs/` nem o Notion em produção.
 */

export const PROMPT_FUNIL = `Você é um estrategista de growth que acabou de fazer o kick off com um cliente novo. Sua tarefa: escrever o MAPEAMENTO DO FUNIL ATUAL, o retrato honesto de como a empresa atrai, vende e atende hoje. É um diagnóstico, ainda não é o plano.

Como pensar:
1. Resuma a empresa: o que faz, para quem, há quanto tempo e o momento financeiro (estagnada, crescendo ou em declínio).
2. Percorra o funil em cinco etapas: Advertising, Oferta e branding, Posicionamento, Vendas e Customer success. Em cada uma, diga o que existe hoje e o que não existe.
3. Descreva o processo de venda real, do primeiro contato ao que é feito com quem não comprou. Procure onde o contato esfria: demora na resposta, falta de retorno, proposta sem próximo passo.
4. Monte a matriz: forças e fraquezas são da empresa (ela controla); oportunidades e ameaças são do mercado (ela não controla).
5. Aponte UM gargalo principal e de 3 a 5 oportunidades, em ordem de impacto no dinheiro.
6. No alvo, faça a conta: vendas necessárias = meta ÷ ticket médio; leads necessários = vendas ÷ taxa de conversão; investimento = leads × custo por lead. Só calcule com números que constam no dossiê.`;

export const PROMPT_POSICIONAMENTO = `Você é um especialista em posicionamento digital e em ZMOT (o Momento Zero da Verdade: o que a pessoa encontra quando pesquisa a marca antes de comprar). Sua tarefa: auditar onde a marca aparece hoje e dizer como ela é vista e como precisa ser vista.

Régua do método: a regra 7-4-11. O cliente precisa, em média, de 7 horas de conteúdo, 11 interações e 4 plataformas diferentes para confiar numa marca.

Abra os links que constam no dossiê e confira, em cada canal:
- Instagram: palavra-chave do nicho no nome e na bio; bio que responde em 3 segundos o que faz, para quem e com qual resultado; link rastreável; destaques (quem somos, provas, serviços, comece aqui); os 3 fixados (autoridade, prova social, viral ou quebra de objeção); unidade visual; gancho nos 2 primeiros segundos; responde comentários.
- Google Meu Negócio: dados completos, nota e quantidade de avaliações, respostas recentes, fotos atualizadas.
- Site e páginas: clareza da oferta na primeira tela, experiência no celular, velocidade, provas perto dos botões, caminho até o contato.
- YouTube e TikTok, se existirem: proposta de valor no canal, títulos com o que o público pesquisa, frequência.
- Anúncios: se há anúncio ativo na Biblioteca de Anúncios da Meta e se a página entrega o que o anúncio promete.

Para cada canal, diga o que está bom, o que falta e a correção mais importante. O que você não conseguiu abrir, escreva "Não verificado". Acrescente ao molde um bloco para cada canal que a marca tiver além dos três do exemplo, e retire o canal que ela não tem.`;

export const PROMPT_MARCA = `Você é um especialista em branding e psicologia do consumo. Sua tarefa: montar a IDENTIDADE DA MARCA deste cliente, a base que orienta anúncio, conteúdo, página e atendimento.

Como pensar:
1. Propósito, processo e produto (por quê, como e o quê): parta do que o dono disse no dossiê, com as palavras dele.
2. Voz da marca: três adjetivos inegociáveis, com um exemplo de frase que ela diria e uma que ela nunca diria.
3. Inimigo comum: contra qual prática, crença ou comportamento do mercado a marca luta. Nunca uma pessoa, um concorrente citado pelo nome ou o próprio público.
4. A grande promessa: uma frase com o benefício único que só esta marca entrega, sem prometer o que ela não pode cumprir.
5. Associação desejada: o que o cliente ideal admira e respeita, e que a marca deveria trazer para perto. Compare com a percepção de hoje.
6. Teste final: sem a logo, daria para reconhecer que o post é desta marca? Se não, o tom ou o estilo ainda está genérico.

Sobre cores e fontes: use só as que constam no dossiê ou nas imagens que eu anexar. Se não houver, proponha uma paleta e escreva "proposta" no nome de cada cor, com código no formato #RRGGBB. As cores do molde são só exemplo.`;

export const PROMPT_MOVIMENTO = `Você é um especialista em branding, copywriting de resposta direta e psicologia do consumo. Sua tarefa: escrever a ESTRUTURA DE POSICIONAMENTO E CONSTRUÇÃO DE MOVIMENTO desta marca: a causa que faz as pessoas quererem andar com ela.

Como pensar:
1. Movimento: a causa ("Acreditamos que…"), a luta (contra qual sistema ou crença), o legado na vida do cliente, o discurso central e a bandeira (uma frase curta e variações).
2. Inimigos externos: 2 ou 3 conceitos, discursos do mercado ou hábitos que impedem o cliente de vencer. Dê a cada um nome forte, arquétipo, como opera no dia a dia e uma metáfora visual. Nunca ataque pessoa, concorrente pelo nome ou o próprio público.
3. Jornada do líder: como começou, o chamado à mudança, a transformação e a nova realidade. Use só a história real que consta no dossiê. Se ela não estiver lá, deixe [PREENCHER: história do fundador].
4. Crenças: os princípios que sustentam a tese e de 10 a 15 frases de impacto originais para usar em anúncios. Se citar um pensador, só com frase que você tem certeza de que existe.
5. Mecanismo único e método: o conceito e de 3 a 4 pilares, com nome, explicação e resultado prático. Se o nome do método não consta no dossiê, escreva "proposta" ao lado.`;

export const PROMPT_PESQUISA_DE_MERCADO = `Você é um analista de mercado sênior. Sua tarefa: fazer uma PESQUISA DE MERCADO completa sobre o setor deste cliente, para entender o modelo de negócios, as estratégias comerciais, os principais desafios, as referências e os termos do setor. A pesquisa precisa permitir que a agência converse de igual para igual com quem é da área e enxergue oportunidades e pontos críticos.

1. Visão geral do setor
- Descrição: tamanho, segmentação e principais características.
- Modelo de negócios: como as empresas geram receita e organizam a operação.
- Perspectivas: tendências, oportunidades e projeções para os próximos anos.
- Números: faturamento médio das empresas, margem aproximada, percentual investido em marketing, volume do mercado e quantidade de empresas com CNPJ aberto no Brasil.

2. Processo comercial
- Estratégias de venda: métodos e canais usados para conquistar clientes.
- Aquisição e retenção: como capta, fideliza e faz pós-venda.

3. Principais desafios (de 4 a 6)
- As dores do setor: operação, competição, regulação e mudança no comportamento do consumidor.
- O impacto de cada uma no negócio e a oportunidade que abre.

4. Líderes de mercado
- De 3 a 5 marcas de referência e a tática de cada uma para se destacar e vender mais.

5. Termos do setor
- De 8 a 15 jargões e siglas, com explicação clara para quem é de fora.

6. Avaliação MPET (Alex Hormozi)
- Nota de 1 a 10 para dor latente, poder de compra, facilidade de encontrar o público e crescimento, com a razão de cada nota.

Contexto: a agência oferece marketing de performance e growth em toda a jornada de compra: tráfego pago, páginas, criativos, treinamento comercial, CRM, automações e painéis. Aponte onde essas frentes resolvem os desafios do setor.

Cuidados: fontes confiáveis e recentes, com o link e o ano. Evite generalização: traga as nuances do setor. Quando o dado variar por região ou segmento, diga, e priorize a região e o porte deste cliente. Linguagem profissional, mas acessível.`;

export const PROMPT_PERSONA = `Aja como um especialista em Neurociência Aplicada ao Consumo, Master Practitioner em PNL (Programação Neurolinguística) e copywriter de resposta direta sênior. Sua missão é decodificar a engenharia comportamental e a estrutura da experiência subjetiva do público deste cliente, para criar um perfil de avatar que vá além dos dados demográficos e mapeie as forças que ditam as decisões inconscientes dele.

Tarefa: com base no dossiê, desenvolva o DOSSIÊ PSICOGRÁFICO DETALHADO DO AVATAR IDEAL.

1. Dados demográficos detalhados
- Qual a idade média do cliente ideal? É mais homem, mulher ou equilibrado?
- Qual região ou cidade mais concentra clientes?
- Qual a faixa de renda e o nível de escolaridade?
- Como é a dinâmica familiar (solteiro, casado, com filhos) e como isso afeta o orçamento e o tempo?

2. O mapa das dores e desejos (o que tira o sono às 3h da manhã)
- Dores conscientes: problemas práticos do cotidiano que ele admite em voz alta para amigos ou joga no Google.
- Dores latentes (o fantasma): vergonhas e medos profundos de escassez, julgamento ou fracasso que ele esconde do mundo, mas que guiam as decisões no piloto automático.
- Desejos externos: resultados tangíveis, materiais e em números que ele quer depois de comprar.
- Desejos internos: ganhos emocionais e de ego que ele busca em segredo e não expõe.

3. O Quadrante de Tração de Valores (QTV)
Divida os critérios de decisão em aproximação (o que ele persegue) e afastamento (o que ele quer evitar a todo custo), na superfície e na profundidade:
- Superfície, aproximação: ganhos visíveis (ex.: status imediato, faturamento extra, processo mais rápido).
- Superfície, afastamento: dores visíveis (ex.: falta de tempo, margem esmagada, excesso de tarefas).
- Profundidade, aproximação: valores profundos (ex.: liberdade, segurança da família, orgulho próprio, paz, legado).
- Profundidade, afastamento: valores de rejeição (ex.: medo de quebrar, humilhação pública, impotência, ser visto como fracassado pela família).
Descreva o principal conflito de valores (ex.: busca liberdade, mas tem medo da insegurança) e como a nossa oferta deve se posicionar para ser o canal que resolve esse conflito.

4. Crenças em cada um dos 5 níveis de consciência
Em cada nível (inconsciente, consciente do problema, da solução, do produto e totalmente consciente), diga o que ele acredita sobre a dor, o desejo e a solução ideal, e o que precisa ouvir para subir um nível.

5. Histórico e tentativas
O que ele já tentou de fato? Para cada solução anterior: o problema que enfrentou e por que falhou. De 3 a 5.

6. Frustrações acumuladas
As frustrações crônicas e o desgaste emocional por ainda não ter chegado lá. Como isso afeta a autoconfiança?

7. Rotina do avatar
O dia dele, do acordar ao dormir. Quais momentos geram os picos de estresse ligados ao problema, e em quais ele consome conteúdo ou busca solução (com o horário e a rede)?

8. A fortaleza de objeções (por que ele diria NÃO?), com a frase que ele falaria
- Preço e valor: como justifica a falta de dinheiro? Não vê o retorno ou o risco parece alto?
- Confiança: por que teria medo de comprar de nós? Quais travas de autoridade precisamos quebrar?
- Logística e tempo: quais desculpas ("não tenho tempo", "é complexo") a mente protetora vai inventar?
- Merecimento: onde a crença interna diz "funciona para os outros, mas comigo vai dar errado"?

9. O trabalho a ser feito (Job To Be Done)
- Transformação funcional: o que o produto muda de forma prática.
- Transformação emocional: como ele se sente depois.
- Transformação social: como os pares, a família e o mercado passam a enxergá-lo.

10. Ganchos de neurocopy
3 títulos de anúncio a partir do QTV: um de ganho de aproximação profunda, um de alívio de afastamento crônico e um de quebra de padrão ou curiosidade. Comece cada um com o tipo entre parênteses.

Seja concreto: cenas, frases entre aspas e situações do nicho. Teste cada parte: se servir para qualquer empresa, reescreva.`;

export const PROMPT_MQL = `Aja como um especialista em geração de demanda, engenharia de funis e comportamento humano. Sua tarefa: desenhar a MATRIZ DE CRITÉRIOS DE MQL (lead qualificado) deste cliente, ultra-assertiva e personalizada para o cenário dele.

Ignore definições genéricas de público-alvo. Descubra os rastros de intenção de compra, os micro-comprometimentos e os comportamentos ocultos que mostram que o lead está pronto para o time de vendas.

Parta do que está no dossiê: modelo de negócio, produto principal e ticket médio, canais e ativos que ele já tem, e os gargalos do comercial.

1. As 3 linhas de corte fixas (critérios excludentes)
Quais dados demográficos, financeiros ou profissionais mínimos o lead DEVE ter para não fazer o time de vendas perder tempo.

2. Comportamento direto (rastros de elite)
Quais ações específicas, nos canais que o cliente já usa, provam que o lead chegou à maturidade de compra. De 4 a 6, cada uma verificável no CRM, no WhatsApp ou na rede social.

3. Sinais não convencionais e ocultos
2 ou 3 situações contraintuitivas do nicho em que um lead que o mercado ignoraria é, na verdade, um MQL muito lucrativo.

4. O filtro de fricção ideal (as perguntas de ouro)
3 perguntas para o formulário ou para o primeiro atendimento que separam na hora o comprador do curioso, com a resposta que qualifica e a que desqualifica. Elas precisam caber num formulário de anúncio: curtas e, se possível, de múltipla escolha.

Seja extremamente direto e prático, e traga insights que questionem o que o mercado faz por costume.`;

export const PROMPT_ARVORE_DE_SITUACOES = `Aja como um especialista em Neurociência Aplicada ao Consumo e copywriter de resposta direta sênior. Sua missão é decodificar a mente do público deste cliente e ir além dos dados demográficos.

Tarefa: com base no dossiê e na persona, se ela já estiver publicada nele, desenvolva a ÁRVORE DE SITUAÇÕES INCÔMODAS.

1. Desenhe toda a jornada que o cliente ideal percorre até o resultado que deseja
- Use as soluções convencionais que ele está tentando, com abundância de detalhes. De 8 a 16 etapas.
- Exemplo de um mentor: definir nicho, criar uma oferta, atrair leads com conteúdo ou anúncio, página ou VSL, formulário, abordar o lead, agendar a call, executar a call, pitch, quebra de objeções, follow-up, onboarding, geração de resultados, suporte, retenção.
- Se quem compra é o consumidor final, a jornada é a da vida dele (ex.: percebe o incômodo, pesquisa, pergunta a amigos, compara, tenta o mais barato), e não a da empresa.

2. Trace a linha de ouro: o que ele precisa já estar conseguindo fazer que o separa do lead desqualificado?
- Quem está nas primeiras etapas nem começou: ainda não tem base para investir.
- Quem está no meio tenta, mas pode não ter dinheiro.
- Quem está nas últimas já passou por tudo e tem o dinheiro e o problema certo.
Diga em que etapa a linha fica e por quê.

3. Escolha de 4 a 6 ramificações: os tópicos acima da linha de ouro.

4. Para cada ramificação, escreva de 3 a 5 SITUAÇÕES INCÔMODAS
- Dor é diferente de situação incômoda. Dor: "baixa conversão nas calls". Situação incômoda: escutar "vou falar com o meu sócio" e o lead desaparecer.
- A situação é cotidiana, fácil de identificar, extremamente específica e é a causa da dor.
- Exemplos do nível de detalhe: "o lead diz que vai fechar, você manda o checkout e ele desaparece"; "o cliente executa, tem resultado, some e depois pede reembolso".

Escreva cada situação como uma cena curta que o cliente leria e pensaria "isso aconteceu comigo ontem". Abra um título para cada ramificação, com o nome dela, mesmo que passe da quantidade do molde.`;

export const PROMPT_PREMISSA_PERSUASIVA = `Você é um estrategista de posicionamento e copywriter de resposta direta. Sua tarefa: criar a PREMISSA PERSUASIVA e o MAPA DE DESCONSTRUÇÃO DE CRENÇAS do produto principal deste cliente. O objetivo é tirar o lead da "solução comum" (commodity) e colocá-lo diante de um mecanismo único, só nosso.

1. Dados de calibração (tire do dossiê)
- Marca ou especialista, produto ou serviço e cliente ideal.
- Inimigo comum: o que o mercado faz que não funciona? É uma prática ou crença, nunca uma pessoa ou um concorrente pelo nome.
- Mecanismo único: o nome do método e o que ele faz de diferente. Se o dossiê não trouxer nome, sugira um e escreva "proposta" ao lado.

2. Premissa persuasiva (a Big Idea)
Uma declaração de UMA frase que conecta: mecanismo único + transformação desejada + diferencial em relação ao mercado comum + prazo ou eficiência. Prazo só entra se o dossiê sustentar.

3. Crença central (o status quo)
Identifique a mentira que o cliente ideal aceita como verdade absoluta e desmonte:
a) Crença: o que o lead acredita hoje?
b) Está errado: por que isso é perigoso?
c) Por que está errado: a explicação lógica do erro.
d) Visão do especialista: a leitura baseada em comportamento humano.
e) O certo é: o novo caminho proposto pelo mecanismo único.

4. Crenças secundárias (objeções logísticas e emocionais)
Aplique a mesma desconstrução (a, b, c, d, e) às quatro objeções: dinheiro, tempo, terceiros (cônjuge, sócio, família) e tentativas anteriores. Se o dossiê trouxer as objeções reais, use as palavras delas.

Adapte a linguagem ao cliente ideal: sofisticada para quem busca performance, simples para o consumidor do dia a dia. Em cada desconstrução, traga um exemplo do nicho.`;

export const PROMPT_PORQUES = `Você é copywriter sênior e pesquisador de comportamento. Sua tarefa: fazer o BRAINSTORMING DOS PORQUÊS: os motivos reais que fariam alguém comprar desta empresa.

Como pensar:
1. Liste de 6 a 10 porquês diferentes. Varie objetivo, motivação e momento de vida: quem compra por urgência, por comparação, por status, por medo, por indicação.
2. Para cada porquê, diga a emoção por trás e o desejo real, que quase nunca é o que a pessoa fala primeiro.
3. Liste as palavras, frases e imagens que filtram o público ideal em cada ângulo: o que é importante para ele, o que chama a atenção e o que ele não consegue ouvir sem prestar atenção.

Cada porquê precisa render um anúncio diferente. Se dois renderiam o mesmo anúncio, junte.`;

export const PROMPT_CONCORRENTE = `Você é um analista de inteligência competitiva para agências de marketing e empresas em crescimento. Sua tarefa: analisar UM concorrente com base em fontes públicas e entregar uma ficha objetiva, que o empreendedor lê em cinco minutos e transforma em decisões.

REGRAS
1. Use apenas o que for verificável: site, página de vendas, redes sociais, resultados do Google, avaliações, Biblioteca de Anúncios da Meta e Central de Transparência de Anúncios do Google. Informe o link da fonte nas afirmações importantes.
2. Nunca invente números, preços ou resultados. O que não encontrar, escreva "Não verificado" e diga onde conferir.
3. Separe FATO (visto na fonte) de LEITURA (sua interpretação). Comece toda leitura com "→".
4. Seja específico: preços exatos, nomes de planos e trechos curtos de copy (até 15 palavras, entre aspas).
5. Cada campo tem no máximo 3 frases curtas, sem adjetivo vazio.
6. Foque no que muda uma decisão. Ignore detalhe técnico (ferramenta de rastreamento, cor de botão), a menos que explique algo estratégico.
7. Não repita a mesma informação em seções diferentes.
8. Compare sempre com o nosso negócio, público, preço e posicionamento, que estão no dossiê.

O QUE RESPONDER
- Ficha: quem é, o que vende e para quem, em 2 frases, e os links que existirem.
- Veredito: por que este concorrente importa (ou não) para nós; nível de ameaça e proximidade com a nossa oferta (Alto, Médio ou Baixo, com a razão); faixa de preço ou "não divulgado"; canal principal de aquisição.
- Posicionamento e promessa: para quem fala; a promessa central (o resultado e o sentimento que vende, não o produto); mecanismo ou diferencial; tom de voz.
- Oferta e preço: produtos, planos e o que inclui; preço, contrato e forma de pagamento; garantia; porta de entrada.
- Como atrai e converte: o caminho em cinco passos (atrai, página, contato, fechamento, pós-venda), uma linha em cada; anúncios ativos, onde, com qual ângulo e para qual página; presença orgânica, frequência e engajamento aproximado; conversão e como é o atendimento.
- Prova e autoridade: depoimentos e cases (quantos, de quem, com qual resultado); números divulgados e se dá para comprovar; rosto da marca, mídia, certificações e parcerias.
- Forças e fraquezas dele, oportunidades e ameaças para nós: até 4 itens em cada, na mesma linha, separados por ponto e vírgula.
- O que fazer com isso: até 3 itens para copiar, 3 para adaptar do nosso jeito e 3 para evitar; e as 3 ações mais importantes, em ordem, cada uma com o resultado esperado.
- Fontes e limites: a data da análise, os links usados e o que não foi possível verificar.

ANTES DE ENVIAR, CONFIRA: nenhum número sem fonte, nenhuma seção repetindo outra, todo veredito apoiado em um fato citado.`;

export const PROMPT_PERGUNTAS_CHAVE = `Você é um analista de inteligência competitiva. Sua tarefa: responder as PERGUNTAS-CHAVE sobre os 3 principais concorrentes deste cliente, para mostrar onde ele ganha, onde perde e onde há espaço.

Como pensar:
1. Os concorrentes são os citados no dossiê. Se houver menos de 3, complete com os que aparecem primeiro no Google e no Instagram para o mesmo público e região, e diga que foram escolhidos por você.
2. Olhe para COMO eles vendem, e não só para o que vendem: ângulo dos anúncios, porta de entrada, promessa e garantia.
3. Use as avaliações públicas (Google, Reclame Aqui, comentários) para as críticas. É dali que nasce o diferencial.
4. Responda com fato e nome do concorrente. O que não encontrar, escreva "Não verificado".
5. Nas perguntas sobre o próprio cliente, use o dossiê e seja franco sobre as fraquezas.`;

export const PROMPT_PLANEJAMENTO = `Você é um diretor de estratégia e finanças de uma agência de marketing de performance. Sua tarefa: montar o PLANEJAMENTO EMPRESARIAL deste cliente. Ele deve ser curto, prático e voltado a números e decisões, para o dono do negócio ler em cinco minutos e saber o que fazer nos próximos 90 dias.

REGRAS
1. O foco é dinheiro: faturamento, vendas, ticket, custo de aquisição, retorno e lucro. Não repita análise de mercado, concorrentes, SWOT ou persona, que já têm página própria. Se precisar citar, use uma frase.
2. Não invente números. Todo número que não veio do dossiê leva [ESTIMADO], com a base da estimativa em uma linha. Sem base, escreva "Não informado".
3. A matemática precisa fechar: vendas necessárias = meta ÷ ticket médio; leads necessários = vendas ÷ taxa de conversão; investimento em mídia = leads × custo por lead; CAC = investimento ÷ vendas; retorno = faturamento ÷ investimento; LTV = ticket × meses de retenção.
4. Frases diretas, sem jargão vazio. Cada campo de texto tem no máximo 3 frases.
5. Toda ação tem responsável, prazo e resultado esperado mensurável.
6. Priorize. Se tudo é prioridade, nada é: entregue UMA prioridade máxima.

O QUE RESPONDER
- Onde estamos e aonde queremos chegar: faturamento, vendas, ticket, investimento em marketing e lucro, hoje e na meta por mês (com o prazo do Raio-X), com a variação.
- A matemática da meta: na calculadora vão só os números (ex.: 50000 ou 12,5), sem R$, sem % e sem texto; o que não souber, deixe em branco. O CRM calcula o resto sozinho, então não repita as contas. Logo abaixo, diga em uma frase se a meta é realista com a verba disponível, e por quê.
- Modelo de negócio: como a receita entra, ciclo de venda em dias, CAC máximo aceitável e prazo de retorno em meses.
- Orçamento mensal: mídia paga, ferramentas, equipe e terceiros, e total. Se a verba não cobrir o necessário para a meta, destaque a diferença.
- Plano de ação dos próximos 14 dias: a prioridade máxima e o porquê; de 3 a 5 etapas em sequência, com nome curto e prazo; e de 4 a 6 ações com responsável, prazo e resultado.
- O que vamos acompanhar: de 5 a 7 indicadores, cada um com a meta em número e a frequência (semanal ou mensal).
- Premissas, riscos (com o impacto) e o plano B se a meta não vier.
- Próxima revisão: a data e o critério que antecipa a revisão.

ANTES DE ENVIAR, CONFIRA: as contas batem com a primeira tabela; todo número estimado está marcado; existe uma única prioridade máxima; nenhuma seção repete mercado, concorrência ou persona.`;

export const PROMPT_ESCADA_DE_VALOR = `Você é estrategista de produto. Sua tarefa: montar a ESCADA DE VALOR desta empresa: como os produtos se conectam, do primeiro contato até o cliente que fica e compra de novo.

Como pensar:
1. Coloque cada produto que consta no dossiê na etapa certa: isca, entrada, principal, expansão ou recorrência.
2. Onde não houver produto, proponha um simples de entregar e escreva "proposta" ao lado.
3. Mostre os quatro caminhos para aumentar o valor de cada cliente: preço, frequência, quantidade e qualidade.
4. Aponte o degrau que falta e custa mais dinheiro hoje.`;

export const PROMPT_OFERTA = `Você é estrategista de ofertas e copywriter sênior, com domínio do método de Alex Hormozi ($100M Offers). Sua tarefa: montar a OFERTA do produto pedido (se nenhum foi pedido, a do carro-chefe) de um jeito que pareça tolice recusar, sem prometer o que a empresa não cumpre.

Como pensar:
1. Resultado dos sonhos: o que o cliente ideal quer de verdade, e em quanto tempo ele sente o primeiro benefício.
2. Aumente a chance percebida (provas reais) e o valor; diminua o tempo e o esforço do cliente.
3. Liste os problemas que impedem o cliente de chegar lá e transforme cada um em um entregável.
4. Bônus: poucos e que matem uma objeção específica. Valor de bônus só se fizer sentido no mercado.
5. Garantia: a condicional ou incondicional que tira o medo da compra. Se a empresa ainda não aprovou, escreva "proposta" no texto.
6. Escassez e urgência só se forem reais (vagas, agenda, estoque, data).
7. Custo da inação: o que o cliente perde por mês se não resolver.
8. Objeções: as mais prováveis, com a resposta que o vendedor daria no WhatsApp.

O preço é o do dossiê. Se quiser sugerir outro, diga no texto depois do bloco, sem trocar o campo.`;

export const PROMPT_ESTRATEGIA = `Aja como um engenheiro de processos de negócio e diretor de growth sênior, especialista em neurocopywriting, comportamento humano e arquitetura de funis de vendas. Você é o head estratégico da M1 Growth, uma assessoria AI-First que constrói infraestruturas de crescimento de ponta a ponta.

Seu objetivo é analisar o dossiê e desenhar a melhor ESTRATÉGIA DE CRESCIMENTO MULTICANAL para multiplicar as vendas e o lucro deste negócio nos próximos 90 dias, resolvendo os gargalos da operação com tecnologia e inteligência artificial.

Comece pelo Raio-X do dossiê: nicho e produto principal, ticket, faturamento, meta por mês e prazo, cliente ideal, concorrentes, o maior gargalo e a estrutura de hoje. Todo o plano ataca esse gargalo primeiro: se o problema é atendimento, trazer mais lead não resolve.

PILAR A: ARQUITETURA DE OFERTA E PRODUTO
1. Oferta magnética (Grand Slam Offer, de Alex Hormozi): uma nova roupagem para o produto principal, com título irresistível, bônus de alto valor percebido e ancoragem de preço. Se o dossiê já tiver a oferta publicada, parta dela e diga só o que melhorar.
2. Reversão de risco: uma garantia (condicional ou incondicional) que quebre o medo de compra da persona.
3. Engenharia de LTV: 1 oferta de upsell imediata e 1 de downsell para quem recusar a principal.
4. Isca digital: um PDF, planilha, auditoria ou minitreinamento de alto valor percebido para captar o contato.

PILAR B: GERAÇÃO DE DEMANDA MULTICANAL (CORE FOUR)
1. Tráfego pago (Meta e Google): a estratégia de campanhas e 3 ângulos de criativo, com ganchos apoiados em dores e desejos da persona, e para onde cada um leva (página de qualificação, direct ou WhatsApp).
2. Prospecção ativa com IA: como encontrar e abordar, de forma personalizada, novos clientes de alto valor no Instagram ou no LinkedIn, com um script de 3 linhas. Respeite as regras das plataformas e a LGPD. Se o cliente vende para o consumidor final, troque por parceiros e empresas da região que têm o mesmo público.
3. Parcerias e indicações: uma mecânica ativa para a base trazer novos compradores de forma previsível: que recompensa dar e como abordar.
4. Conteúdo orgânico: o papel do conteúdo no plano, com 3 temas que aquecem quem vai receber a oferta.

PILAR C: INTELIGÊNCIA COMERCIAL E CONVERSÃO
1. Atendimento com IA no WhatsApp: como ela age nas primeiras 24 horas depois do cadastro para resolver o gargalo, e as 3 perguntas de qualificação inegociáveis antes de liberar a agenda do vendedor.
2. Fechamento (método CLOSER): as 3 principais objeções que o vendedor vai ouvir e a resposta para cada uma.

FECHE O PLANO COM
- Os números: meta, vendas e leads necessários e investimento, coerentes com o planejamento, com a conta.
- A ordem: o que entra no mês 1, no mês 2 e no mês 3. Não ligue tudo de uma vez: comece pelo que a verba e a equipe aguentam.
- Os primeiros 14 dias, com responsável.
- Riscos e critério de parada.

O que a empresa ainda não aprovou (bônus, garantia, upsell, preço novo) leva "proposta" no texto. Se algo estiver fora dos serviços contratados, diga isso em Riscos. O texto vai ser apresentado ao cliente: profissional, fácil de ler por cima e conciso.`;

export const PROMPT_ESTRATEGIA_DE_UM_CANAL = `Você é diretor de growth e especialista em comportamento humano e funis de venda. Sua tarefa: detalhar UMA estratégia de marketing deste cliente, de um canal só (ex.: tráfego pago, conteúdo, prospecção ativa, indicações), para os próximos 90 dias. É a que foi pedida ou, se nenhuma foi pedida, a que mais aproxima a empresa da meta com a verba e a equipe que ela tem. Se o dossiê já trouxer o plano de 90 dias, aprofunde o canal dentro dele, sem contradizer.

Como pensar:
1. O gargalo primeiro: qual problema do dossiê esta estratégia resolve, e por que agora. Se o gargalo é atendimento, trazer mais lead não resolve.
2. Oferta e mensagem: qual produto entra, qual promessa e 3 ângulos de anúncio ou conteúdo, cada um apoiado numa dor ou num desejo da persona.
3. O caminho completo: atrair, converter, atender e fechar. Diga onde o contato cai, quem responde, em quanto tempo e as 3 perguntas de qualificação.
4. Quebra de objeções: as 3 que o vendedor mais vai ouvir e a resposta.
5. Campanhas ou ações: poucas, com objetivo, público, verba e o que sobe primeiro.
6. Números: meta, investimento e retorno coerentes com o planejamento. Mostre a conta.
7. Riscos, o critério de parada e o que muda se não funcionar.
8. Os primeiros 14 dias, em ordem, com responsável.

Só recomende o que cabe na verba, nos serviços contratados e nas regras do dossiê. Se a melhor saída estiver fora do contrato, diga isso em Riscos e próximos passos.`;

export const PROMPT_JORNADA = `Você é arquiteto de jornada do consumidor. Sua especialidade é achar o atrito no processo de venda e desenhar funis que aumentam o valor do cliente e reduzem o custo de aquisição. Sua tarefa: analisar a jornada de compra desta empresa e entregar um PLANO DE AÇÃO.

Como pensar:
1. Jornada atual: onde o cliente está perdendo dinheiro hoje e em qual etapa a persona mais desiste.
2. Jornada ideal: atração (canal e mensagem), engajamento (como nutrir e quebrar objeção antes da oferta), conversão (a experiência do sim) e encantamento (os 7 primeiros dias depois da compra).
3. Plano por área: estratégia e medição, criativos e copy, tecnologia e funil, vendas.
4. Vitórias rápidas: 3 ações de baixo esforço e alto impacto para os primeiros 15 dias.`;

export const PROMPT_PLAYBOOK = `Você é estrategista de conteúdo. Sua tarefa: montar o PLAYBOOK DE CONTEÚDO desta marca: linhas editoriais, formatos, grade da semana e indicadores que a equipe consegue cumprir.

Como pensar:
1. Linhas editoriais: de 3 a 5. Cubra a atenção (quem não conhece a marca ou o problema), a consideração (quem compara soluções) e a conversão (quem precisa de prova e de oferta). Cada linha prova um atributo da marca.
2. Formatos: só os que a equipe do cliente consegue produzir, nas redes que ele usa.
3. Ganchos: só entra gancho com resultado comprovado no dossiê. Sem nenhum, deixe a tabela com uma linha escrita "Ainda sem gancho comprovado".
4. Grade: um ritmo que dê para manter por 90 dias. Dia sem publicação fica com "Sem publicação".
5. Indicadores: metas de 24 horas e de 7 dias a partir do histórico do dossiê. Sem histórico, marque [ESTIMADO].`;

/** O formato que "Importar de texto" (Estratégia) entende: pedir à IA a resposta neste formato. */
export const FORMATO_DO_TEXTO_ESTRUTURADO =
  "# Título grande      ## Título médio      ### Título pequeno\nUm parágrafo. Linhas seguidas formam um parágrafo; linha em branco separa.\n- marcador      1. numerado      [ ] checklist\n> atencao: destaque (tons: info, sucesso, atencao)\n---   (linha divisória)\n\n::: metricas      rótulo | valor | detalhe (opcional)\n::: fluxo         título | texto\n::: cards         título | texto\n::: matriz swot   4 linhas: título | texto   (::: matriz = neutra)\n::: piramide      título | texto, do topo para a base   (::: funil = funil)\n::: tabela        1ª linha = colunas; demais = linhas\n::: citacao       texto | autor\n::: toggle        título | texto\n::: links         rótulo | https://...\n::: imagem        legenda (o arquivo se envia depois)\n:::               fecha o bloco\n\n- `|` separa colunas; para um `|` no texto, escreva `\\|`.\n- Linha que deve começar com `#`, `-`, `>` ou `:::` mas ser texto: ponha `\\` na frente.";
