# Plano da área de Vendas (menu "Vendas")

Criado em 29/12/2026, a pedido do Arthur. Um lugar no menu lateral para o vendedor **aprender, consultar e treinar**: os métodos, o roteiro que a empresa usa, o banco de objeções e os jogos. Tudo ligado à oferta e à agenda.

## A ideia em uma linha

**Um banco de objeções só alimenta tudo:** a oferta, a reunião e os jogos. Escreveu uma resposta boa, ela aparece nos três.

## O que o app já tem (e o plano reaproveita)

| Já existe                            | Onde                                                            | Como entra                                        |
| ------------------------------------ | --------------------------------------------------------------- | ------------------------------------------------- |
| Objeções e respostas de cada oferta  | Bloco Oferta, em Estratégia (`lib/marketing/blocos.ts`)         | Viram itens do banco                              |
| Objeções ouvidas na validação        | Guia › Validar a oferta (`lib/guia/validacao.ts`, resposta K39) | "Mandar para o banco", com a frase da pessoa      |
| Objeções que a IA anota nos contatos | `lib/leads/checkpoint-diff.ts`                                  | Mostram quais aparecem mais na vida real          |
| Motivo da perda                      | CRM                                                             | Diz o que treinar primeiro                        |
| Roteiro por tipo de reunião          | Agenda (`lib/agenda/modelos-de-atendimento.ts`)                 | É o "roteiro atual": o mesmo documento, sem cópia |

Os tipos de objeção já moram num lugar só: `lib/vendas/objecoes.ts`.

## As telas

1. **Início:** o que treinar hoje, a sequência de dias e o que a equipe mais erra.
2. **Objeções:** o banco. Cada item tem a objeção, o tipo, o que a pessoa quer dizer de verdade, a resposta em três passos (reconhecer, aproximar, perguntar), o que não dizer e a oferta a que pertence.
3. **Roteiro:** os roteiros da empresa em cartões, para ler, editar e treinar, e um modelo pronto para cada método (SPIN, CLOSER, Sandler e Challenger). Cada tipo de agendamento aponta para um deles: o que se estuda aqui é o que aparece na reunião. Dá para criar e editar também dentro do tipo de agendamento. Pronto em 30/12/2026.
4. **Métodos:** a teoria, em lições curtas com exemplo e um exercício: SPIN, CLOSER (Hormozi), Sandler e Challenger. Cada lição mostra em que parte do roteiro ela entra.
5. **Técnicas:** jogadas para um momento da conversa (abrir, descobrir, apresentar, falar o preço, tratar a dúvida, fechar, retomar), com a fala pronta, quando usar, quando não usar e um exercício.
6. **Treino:** os três jogos abaixo.
7. **Equipe** (gerente): quem treinou, acerto por tipo de objeção e evolução.

## Os jogos

- **Cartões:** aparece a objeção, a pessoa responde em voz alta, vira o cartão e marca "Sabia", "Quase" ou "Não sabia". O que errou volta antes.
- **Múltipla escolha:** quatro caminhos, um faz mais sentido. Depois de responder, o app explica por que cada um dos outros é pior. As erradas são erros comuns, não absurdos.
- **Situações:** "a pessoa chegou por indicação, tem pressa e já foi enganada antes". Qual método usar? Qual a próxima pergunta? O que oferecer? São 2 ou 3 decisões seguidas, com consequência.

## A ordem de construção

**Prontas em 29/12/2026:** partes 1 e 2 e, da parte 3, a tela Roteiro com o modo "Treinar roteiro" (ler em voz alta e apagar uma palavra por vez até decorar). **Pronta em 30/12/2026:** a tela Métodos, com as lições de SPIN e CLOSER editáveis pela agência, que fecha a parte 3; e a parte 4, com o jogo de situações (dentro do Treino) e a tela Equipe. Da parte 5, está pronto em 30/12/2026 o **cliente com IA** (dentro do Treino): conversa por mensagem e avaliação no fim; e o **Criar com IA**, que escreve cartões (em Objeções) e situações (em Treino) a partir de uma oferta publicada, para o gerente aprovar; e o **Responder objeção**, botão que acompanha o roteiro na página da reunião (Agenda) e mostra a resposta aprovada na hora, ou uma sugestão da IA marcada como não aprovada. Com isso a parte 5 fecha. Também em 30/12/2026 entraram a tela **Técnicas** (35, em `lib/vendas/tecnicas.ts` e `mais-tecnicas.ts`, já com as anotações do Arthur; a agência cria outras pelo aplicativo, à mão ou colando a anotação para a IA escrever) e os métodos **Sandler** e **Challenger**, editáveis pela agência como as lições. O **modo reunião** (guia do roteiro com objeções, técnicas, ditado por microfone e apresentação em PDF controlada pelo guia) está pronto desde 30/12/2026, na página da reunião. Também em 30/12/2026, cada lição dos métodos passou a ter **dez exemplos** (200 ao todo), para ler e treinar em cartões ou múltipla escolha, na lição, no método e em Treino › "Treinar os métodos"; e o jogo de situações foi de 10 para **50**. **Falta** a edição, pelo aplicativo, das objeções, situações e exemplos da agência (hoje em `lib/vendas/base-de-objecoes.ts`, `lib/vendas/situacoes.ts`, `lib/vendas/casos/` e `lib/vendas/exemplos/`).

| Parte                             | O que entra                                                                                                  | Banco |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----- |
| **1. Banco de objeções**          | Menu "Vendas", tela Objeções, ligação com a oferta e com a validação do Guia                                 | Sim   |
| **2. Cartões e múltipla escolha** | Os dois jogos, com repetição do que errou e o progresso de cada um                                           | Sim   |
| **3. Roteiro e Métodos**          | O roteiro atual vindo da Agenda, as lições de SPIN e CLOSER, editáveis                                       | Sim   |
| **4. Situações e Equipe**         | O jogo de situações e o painel do gerente                                                                    | Não   |
| **5. IA**                         | Gerar cartões e situações da oferta, simular o cliente numa conversa e sugerir a resposta na hora da reunião | Não   |

Por que nesta ordem: os jogos precisam de conteúdo, e o conteúdo é o banco. A IA fica por último porque aprende com o que a equipe já aprovou.

## Regras

- **Base da agência + ajuste do cliente.** A agência mantém métodos e objeções comuns, que valem para todas as empresas. Cada empresa acrescenta e ajusta as suas sem mexer na base.
- **Quem faz o quê:** vendedor consulta e treina; gerente edita e vê a equipe.
- **Resposta aprovada:** só o que o gerente aprovou vai para a oferta, para os jogos e para a IA que atende. Na reunião, a aprovada vem primeiro; a da IA só aparece se a pessoa pedir, com o aviso de que ninguém aprovou.
- **Ética na resposta:** esclarecer, não pressionar. Respostas que fazem a pessoa esconder a compra do sócio ou do cônjuge não entram na base.
- **Texto próprio.** As lições são escritas para o app, com as palavras da M1. Material de curso e das skills não é copiado para cá: este repositório é público.
- **Sem nome de cliente** em exemplo nenhum.

## Confirmado pelo Arthur

- "Método do Ramos" é o do **Hormozi** (CLOSER).
