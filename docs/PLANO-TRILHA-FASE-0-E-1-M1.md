# Trilha do Guia: Fase 0 e Fase 1 (fonte da verdade)

Continua em `docs/PLANO-TRILHA-FASE-2-M1.md` (Fase 2). Consolidado em 28/11/2026, **aprovado pelo Arthur** nas conversas de revisão (uma fase por vez). Substitui as tabelas de Fase 1 do `docs/PLANO-GUIA-MAQUINA-M1.md`. O visual aprovado está no artefato "Guia · M1 Growth CRM". As lacunas do app estão em `docs/PLANO-LACUNAS-DO-APP-M1.md`.

## 1. Princípios
- **Ciência e arte.** Ciência = o que precisa existir e dá para verificar (checklist). Arte = decisão que depende da empresa e se prova por resultado (etiqueta "Decisão"). A trilha tem sempre as duas.
- **O app nunca limita a estratégia.** Toda ação tem selo de suporte do app (Completo, Parcial ou Lacuna). Lacuna não trava: usa o **motor genérico** e entra no plano de lacunas.
- **IA só gera rascunho.** Nada publicado sem revisão. Cada página mostra "gerado por IA em tal data".
- **LTV contra CAC** é a régua do Financeiro e Metas em todas as fases.
- **Alinhamento com o Hormozi:** oferta antes de mídia, um motor testado por janela fixa antes de julgar, LTV e CAC como régua, esteira dentro de Produto e Oferta. (Conferir os pontos específicos nas fontes dele.)

## 2. Fase 0: Perguntas iniciais

> **Revisada em 22/12/2026 com o Arthur: de 113 para 43 perguntas** (11 obrigatórias), em três momentos (antes, na reunião, depois). A lista em vigor é `ATIVAS` em `lib/guia/onboarding.ts`; a lista abaixo é a original, de histórico. O que mudou:
> - As que saíram foram para `ANTIGAS`: não aparecem mais, mas a resposta dada continua guardada, no Raio-X e no Dossiê. **Nunca apagar um id que já foi ao ar.**
> - Perguntas com vários campos usam `parteDe` (contam como uma).
> - Canais aceitam "Não temos, mas queremos" (oportunidade) e "Não é interesse" (fora do plano).
> - P1 é a lista de produtos (preço, cobrança, margem, vendas por mês, carro-chefe) e cadastra rascunhos em Produtos e Ofertas.
> - Acessos (M1 a M5) são feitos na reunião, com botão para a tela de conexão, e marcam F1.ON.06 na trilha.
> - Obrigatórias: A1, A2, C2, C6, D1, D2, D3a, D7, D9, K9, S1. Empresa já liberada não volta a ser trancada.
> - Todas as respostas vão para o Dossiê completo e preenchem o Perfil do negócio.
> - Modo guia: uma pergunta por vez, em tela cheia (`app/app/guia/_modo-guia.tsx`).
A única coisa liberada no app até serem respondidas. As respostas formatam o app (abas, módulos, padrões). Feitas com o cliente em reunião, com **Modo reunião** (ordem da call, salva sozinho, aceita "Não sei" que vira a tarefa "Levantar X").

Etiquetas: **[MOLDA]** muda o app · **[DOSSIÊ]** alimenta o Dossiê e a Estratégia · **[TAREFA]** vira tarefa.

**A. Antes da reunião** (o cliente preenche ou o Arthur preenche; cada campo mostra quem preencheu)
A1 nome da empresa [DOSSIÊ] · A2 WhatsApp de atendimento [MOLDA] · A3 site · A4 Instagram, YouTube, LinkedIn, TikTok, Facebook, Google Meu Negócio · A5 até 3 concorrentes ou inspirações com link [pré-preenche a concorrência] · A6 link da pasta de materiais [TAREFA].
**A senha do Instagram foi removida:** o acesso é pelo Business Manager.

**B. Visão e expectativas:** B1 visão em 12 meses · B2 lead qualificado ou volume [MOLDA] · B3 metas (seguidores, faturamento, ticket) · B4 como quer ser visto · B5 rotina, empresa e equipe imaginadas.

**C. Sobre a empresa:** C1 resumo · C2 nicho [MOLDA] · C3 momento financeiro [MOLDA] · C4 tempo e tamanho · C5 região de atuação [MOLDA].

**D. Como vende** (todas as opções aparecem, **marca quantas quiser**)
D1 como fecha: reunião ou ligação, checkout ou link de pagamento, WhatsApp direto, presencial, loja online [MOLDA] · D2 como o lead chega hoje [MOLDA] · D3 quem atende e em quanto tempo responde · D4 time comercial [MOLDA] · D5 ciclo de venda [MOLDA] · D6 CRM ou planilha atual [MOLDA e TAREFA] · D7 recompra, recorrência ou indicação · D8 quer IA no atendimento? [MOLDA] · D9 motores que topa usar [MOLDA] · **D10 alguém aceita aparecer e produzir conteúdo toda semana?** · **D11 quantos compradores em potencial dá para listar pelo nome?**

**E. Ponto de partida:** fonte atual de clientes · fluxo de compra por área (Advertising, Oferta e Branding, Posicionamento, Vendas, Customer Success) · o que mais deu retorno · o que deu errado · **maior gargalo** (marcar e explicar) [MOLDA e DOSSIÊ].

**F. SWOT** com as perguntas de apoio de cada quadrante.

**G. Produtos e oferta** (repete por produto): produtos, maior margem, carro-chefe, esteira; por produto: inclui, ticket, preço e condições, margem, vendas por mês, peso no faturamento e lucro; análise de oferta (promessa, problemas, tempo até sentir o benefício, vitórias rápidas, o que continua fazendo, o que deixa de fazer).
**G0 (nova):** qual produto já vende com regularidade? Define a trilha da Fase 1 (tabela na seção 6).

**H. Autoridade e provas:** clientes atendidos, com resultado, depoimentos (texto e vídeo), tempo de empresa, estudo de caso, garantia, método próprio, por que funciona.

**I. Público-alvo e qualificação:** demografia, medos, dor visceral, objetivos, ganho oculto, onde busca informação, 3 objeções, o que já testou, gatilho e jornada, confiança; **BANT** (orçamento mínimo, quem decide, necessidade, prazo) [MOLDA: formulário e etapa MQL].

**J. Oportunidades e metrificação:** problema não resolvido; como medem; pesquisa com clientes.

**K. Números e orçamento:** vendas e faturamento em 12 meses, margem de contribuição, melhor mês, meta de 90 dias, taxa de conversão, CPL atual. **O app calcula:** CAC (**CPL ÷ taxa de conversão**, não vezes), vendas, leads e investimento necessários. Orçamento: quanto investe hoje e verba disponível [MOLDA: sem verba, o pago fica fora].

**L. Requisitos e restrições** (inclui órgãos reguladores) [MOLDA: regras de compliance dos criativos].

**M. Acessos e materiais:** Business Manager (tem? acesso concedido à agência?), conta de anúncios, Página, Instagram ligado pelo BM, domínio e DNS, identidade visual, referências. Cada pendência vira tarefa do **cliente**.

**Obrigatórias para liberar o app (as que moldam):** A1, A2, B2, C2, C3, D1, D2, D3, D4, D6, D7, D8, D9 e orçamento. No código são 15 campos, porque D3 tem duas perguntas (D3a quem atende e D3b em quanto tempo responde) e o orçamento é a K9 (verba disponível por mês). O resto pode ficar pendente e vira "Levantar X" na Fase 1.

## 3. O que cada resposta forma no app
- **D1 reunião:** Agenda; Google Agenda, tipos de reunião, horários de cada atendente, anti no-show, etapas "Reunião agendada" e "Reunião realizada".
- **D1 checkout:** escolher e testar a plataforma, instalar no funil, página de obrigado, venda no CRM e evento de compra para a Meta (checkout próprio do app é só plano).
- **D1 WhatsApp direto:** conexão, respostas rápidas, resposta em minutos, follow-up.
- **D1 presencial:** agenda de visita, Google Meu Negócio, pedido de avaliação.
- **D1 loja online:** conectar a loja (conferir plataformas aceitas).
- **D2:** página de captura contra fluxo de WhatsApp, com rastreio de origem.
- **D4:** convites, distribuição de leads, treinamento, metas por pessoa.
- **D6:** importar a base atual.
- **D8:** mostra ou esconde o Agente de IA (hoje pausado).
- **D9, D10, D11, orçamento:** definem e recomendam os motores.
- **C2:** carrega funil, follow-ups e scripts do nicho. **L:** regras de compliance.
- **Menu:** Início, Tarefas, Guia, Estratégia, Cronograma, Campanhas e Dashboards sempre; Agenda, Inbox, Prospecção e Agente de IA conforme as respostas.
- **Mecanismos existentes:** interface por empresa (`lib/navigation/interface.ts`, só apresentação) e capacidades da organização (`lib/organizacao/capacidades.ts`, hoje só `propostas`, a ampliar). A trava da Fase 0 é redirecionamento mais menu escondido; a autorização real continua como é.

## 4. Preenchimento dos estudos
Por estudo, o Arthur escolhe: **Manual**, **Com prompt** (o app monta o prompt com as respostas; copia, roda na IA preferida e cola o resultado no formato de texto da página) ou **Com IA no app** (botão "Preencher estudos com IA").
- **Escolhe quais estudos** entram na IA, por cliente (nem todo cliente tem todos).
- **Rascunho nunca publicado**; selo "gerado por IA em tal data".
- **Trabalhos de uma vez**, não agentes permanentes: prompt do método + respostas = rascunho da página.
- **Raio-X do cliente** (Dossiê): gerado das respostas, editável. Campo editado vira "manual" e não é sobrescrito. A IA **complementa com o estado do mercado e do nicho** quando as respostas forem pobres, com **selo próprio** ("sugerido pela IA"), separado do que veio do cliente.
- **Web na concorrência**, em 3 níveis: (1) trabalho no app com busca na web, se o provedor aceitar; (2) prompt pronto com os links dos concorrentes para rodar no Claude; (3) skill para o Claude Code pesquisar e gravar o rascunho (como o `marketing-preencher`).
- **Cronograma inicial por regras**; a IA só ajusta prioridade pelo gargalo.
- **Chaves de IA** (Modo agência › Configurações): várias, cada uma com provedor, modelo, teto mensal, status ativa ou não e clientes atribuídos; custo por cliente registrado.

## 5. Motores de aquisição
- Lista: tráfego pago, orgânico, prospecção fria, prospecção quente (indicações), busca e Google Meu Negócio, blog e SEO, influenciadores, afiliados, co-marketing e parcerias, e-mail marketing, YouTube e podcast, eventos e webinars, grupos e comunidade, marketplaces, reativação da base.
- O app **recomenda** (respostas da Fase 0) e **deixa ligar quantos quiser**. Cada motor ligado exige **responsável e meta**; aviso (não bloqueio) quando houver muitos.
- **Ciclo:** decidir, preparar, lançar, medir (janela fixa, padrão 30 dias, **a testar**), decidir de novo.
- **Começa com o motor genérico**; módulos próprios ficam no plano de lacunas.

## 6. Fase 1: Estruturação
**Trilha por G0.** Já vende com regularidade = **rápida** (5 a 7 dias, revisa e afina, foca em captação, vendas e métricas); senão = **completa** (7 a 15 dias, estudo inteiro, termina com oferta pronta).
Corte de "regularidade", por ticket médio, em 2 dos últimos 3 meses: até R$ 500, 10 ou mais vendas por mês · R$ 500 a 3 mil, 6 ou mais · R$ 3 mil a 10 mil, 3 ou mais · acima de R$ 10 mil, 2 ou mais.

**Critério de saída:** oferta pronta para vender · rastreamento e origem por motor ligados · funil e processo de vendas prontos · alvo e CAC máximo definidos · plano e cronograma enviados ao cliente.

Notação: **Quem · Dias · tipo (C ciência, A arte)**; App: Completo, Parcial ou Lacuna; Rápida: o que muda.

### Área 1: Onboarding (dia 1)
1. Revisar o Raio-X do cliente (Dossiê) · Agência · dia 1 · C.
2. Escolher como preencher os estudos (manual, prompt ou IA) · Agência · dia 1.
3. Mapear funil atual e estratégia de vendas · Agência · dia 1 · C números (conversão, CPL, CAC, ticket) e A ler o gargalo.
4. Mapear posicionamento atual · Agência · dia 1 · C canais e A como o mercado vê.
5. Mapear identidade da marca · Agência e cliente · dias 1 a 3 · C materiais, A tom de voz.
6. Confirmar acessos e materiais · Cliente · dias 1 a 3 · C.
7. Analisar gargalos e definir prioridades · Agência · dia 1 · C ordem pelo gargalo, A o que vem primeiro.
8. Gerar e enviar plano e cronograma (link público) · Agência · dia 1.
Essencial: números antes de opinião; um gargalo principal; acessos no dia 1; feito no dia 1, não perfeito.

### Área 2: Produto e Oferta (dias 2 a 7)
1. Planejamento empresarial · dias 2 a 3 · C e A · Completo · Rápida: revisa.
2. Pesquisa de mercado (IA complementa o nicho com selo) · dias 2 a 4 · Parcial · Rápida: pula se já conhece.
3. Persona e público-alvo · dias 3 a 5 · A · Completo · Rápida: valida com conversas reais.
4. Análise de concorrência (3 ou mais) · dias 3 a 5 · Parcial (monitor de anúncios é Lacuna) · Rápida: revisa.
5. Provas e autoridade · dias 3 a 6 · **Lacuna** (banco de provas) · Rápida: só coleta.
6. Oferta magnética (equação de valor, promessa específica, garantia, bônus) · dias 5 a 7 · A · Completo · Rápida: afina.
7. Esteira de produtos · dias 5 a 7 · Completo · Rápida: revisa.
8. Iscas magnéticas · dias 6 a 7 · A · Parcial (quiz é Lacuna) · Rápida: opcional.
9. **Validar a oferta em conversa (opcional, default desligada; testar na prática)** · 5 a 10 conversas com o perfil ideal antes de gastar mídia · Parcial · Rápida: pula.
Preço, margem e CAC máximo ficam na área 5. Essencial: margem antes de preço; sem mídia sem prova mínima; promessa específica; uma oferta principal por campanha.

### Área 3: Marketing (dias 6 a 13)
A produção da landing page fica na Fase 2.
1. Desenhar o funil de vendas (modelo conforme D1) · dias 6 a 8 · Completo.
2. Estratégia de marketing por motor ligado · dias 6 a 8 · Completo.
3. Posicionamento digital (site, link da bio, Google Meu Negócio, redes) · dias 6 a 10 · Parcial.
4. Configurar plataformas (Meta, Pixel e CAPI, WhatsApp, formulário ou webhook, prospecção) · dias 8 a 11 · Completo (Google Ads Parcial).
5. Rastreamento e origem por motor (UTM) · dias 9 a 11 · Completo.
6. Definir "onde o lead entra" e as perguntas qualificadoras (BANT) · dias 8 a 12 · Parcial.
7. Criativos iniciais (3 a 5 ganchos) · dias 9 a 12 · Completo (o arquivo é feito fora).
8. Relatórios ao vivo (painéis e link público) · dias 11 a 13 · Completo.
Essencial: rastreio antes de gastar; funil antes das páginas; acesso ao BM resolvido; nenhum criativo sem persona.

### Área 4: Vendas (dias 8 a 15)
1. Processo de vendas e follow-up (resposta rápida, próximo passo por etapa, follow-up de quem sumiu; módulos por D1: reunião, checkout, WhatsApp direto, presencial, loja online) · dias 8 a 11 · Completo (checkout só externo, Parcial).
2. Sistema de métricas de vendas · dias 10 a 12 · Completo.
3. Scripts de vendas (método CLOSER) · dias 10 a 13 · Parcial (playbook estruturado é Lacuna).
4. Implementar o CRM com os leads atuais · dias 11 a 14 · Completo.
5. Treinamento do time · dias 13 a 15 · Parcial (treinamento e análise de calls são Lacuna). Sem time (D4 = 0) vira "definir quem atende".
Essencial: resposta em minutos; próximo passo em todo lead; registrar toda venda; script antes de treinar; uma pessoa dona do funil.

### Área 5: Financeiro e Metas (dias 2 a 8)
1. Alvo do período (meta de 90 dias vira vendas, leads, investimento) · dias 2 a 3 · Parcial.
2. Margem e ponto de equilíbrio · dias 3 a 5 · Parcial.
3. **CAC máximo e LTV** (referência de partida: LTV ÷ 3, a calibrar) · dias 5 a 7 · A · Parcial.
4. Orçamento de marketing e divisão por motor · dias 6 a 8 · A · Parcial.
5. Metas SMART no Cronograma · dias 6 a 8 · Completo.
6. Controle financeiro da empresa do cliente (opcional, só gerente) · Completo.
Essencial: nenhum gasto sem CAC máximo; LTV conservador; impostos no investimento líquido; meta com prazo e dono.

## 7. Em aberto (a validar na prática)
- Janela padrão do motor (30 dias).
- Validação da oferta em conversa (opcional).
- Prazos de dias.
- Como a chave de IA da agência é usada nas empresas dos clientes (conferir na construção).
- Quais plataformas de loja online o app integra hoje.
- Ordem de construção do app: o que já foi feito e o que falta, do maior ROI ao menor, está em `docs/PLANO-LACUNAS-DO-APP-M1.md` (seção "Plano de execução", 29/11/2026).
