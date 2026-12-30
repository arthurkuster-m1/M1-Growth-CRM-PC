# Plano do CRM simples e da simplificação do CRM

## 1. O que foi feito (28/12/2026, sem migration)

**Dois tipos de CRM, escolhidos por empresa pelo admin master** (Empresas › a empresa › Configurações › "Tipo de CRM", ou ao criar a empresa):

- **Completo** (padrão; toda empresa que já existia continua nele): Oportunidades, Vendas, Clientes e Lixeira, como antes.
- **Simples** (barbearia, clínica de estética): só clientes. A venda entra direto no cliente, com última visita, visitas, quanto já gastou, o que falta pagar e todo o histórico de pagamentos. Nenhuma tela fala de oportunidade, funil ou ciclo de vida.

**O que se liga e desliga por empresa:** aba Vendas, quem entrou em contato, clientes sumidos (com o prazo em dias), pagar depois e parcelar, quem atendeu, importar planilha e, no completo, o modo prospecção.

### Como funciona por baixo
- A escolha mora em `organizations.settings.crm_modelo` (`lib/crm/modelo.ts`; ausente = completo com tudo ligado). Só o admin master grava, por `PATCH /api/v1/admin/tenants/[id]`. É **apresentação, não permissão**: cargo e RLS seguem mandando.
- A venda do simples é a **mesma** oportunidade do completo (`crm_leads` + itens + parcelas). Trocar de tipo não apaga nem converte nada, e Finanças, dashboards e automações leem os mesmos dados. `aproveitar_aberta` em `POST /api/v1/vendas` usa o card vazio que a conversa criou, em vez de abrir outro.
- Lista: `GET /api/v1/clientes/simples` (`lib/crm/clientes-simples.ts`). Dinheiro só para atendente ou acima.
- Telas: `components/crm-simples/`. Ficha, painel do Inbox e Agenda trocam sozinhos (`useModeloDeCrm`). Na Agenda, "Compareceu e comprou" abre o Registrar venda do cliente (`pedirVendaDoCliente`).

### O olho (CRM completo)
Botão ao lado de "Nova oportunidade" e de "Novo lead". Fechado, esconde os números, o ciclo de vida e a barra de funis e campanhas; ficam Ligar hoje, Próximos 5 dias, Modo prospecção e a lista. Vale por aparelho e por tela (`hooks/crm/usePaineisDoCrm.ts`). Se um filtro do que ficou escondido continua valendo, uma linha avisa e deixa limpar.

## 2. Análise do CRM completo (28/12/2026)

O que pesa para quem usa, medido no código:

| Onde | O que se vê hoje |
|---|---|
| Nomes | A mesma pessoa é "lead", "cliente" e "contato"; o mesmo negócio é "oportunidade", "negócio" e "venda" |
| Oportunidades e Vendas | Duas abas para a mesma coisa (a venda é a oportunidade com pagamento) |
| Listas | 38 colunas em Oportunidades, 22 em Clientes, cerca de 50 filtros |
| Janela da venda | Mais de dez blocos (funil, responsável, próximos passos, previsão, produtos, pagamento, origem…) |
| Inbox | A conversa cria a oportunidade sozinha, mas a ficha ao lado abre muitos blocos antes da ação |
| Agenda | Pede cliente **e** oportunidade para marcar; o resultado pode abrir mais uma janela |
| Automações | 24 gatilhos e 15 passos num editor em branco; já existem 9 modelos prontos |
| Campanhas | Até 9 abas por campanha; o funil do CRM pertence à campanha |

## 3. Proposta, do maior ganho ao menor (aguardando o Arthur escolher)

1. **Venda em três perguntas:** o que vendeu, quanto, como pagou. O resto da janela atual fica em "Mais detalhes", fechado.
2. **Um nome para cada coisa:** pessoa = Cliente; negócio = Oportunidade. "Lead", "contato" e "negócio" saem das telas.
3. **Abrir em "Hoje":** quem responder, para quem ligar, quem está marcado, quem deve. O CRM diz o próximo passo.
4. **Listas enxutas de fábrica:** seis colunas (nome, etapa, valor, próxima ação, última conversa, responsável). As outras continuam em "Colunas".
5. **Inbox com três botões no alto da ficha:** Registrar venda, Agendar, Próximo passo.
6. **Agenda pede só o cliente:** a oportunidade é escolhida sozinha e só aparece quando houver mais de uma aberta.
7. **Automações por receita:** os modelos prontos como chaves de liga e desliga; o editor completo em "Avançado".
8. **Campanha só como origem no CRM:** "Veio de: campanha X". A montagem do funil fica em Campanhas.
9. **Visual compacto:** linhas mais baixas no computador, uma cor por etapa, números numa faixa única.

Tudo aproveita a escolha por empresa que já existe, então dá para ligar num cliente antes de valer para todos.

## 4. Lista única e Ficha única (29/12/2026, sem migration, desligado por padrão)

Pedido do Arthur: cliente e oportunidade numa coisa só no dia a dia, sem perder nenhuma propriedade; o que for complexo fica em "Avançado". Liga por empresa em Empresas › a empresa › Configurações › Tipo de CRM › **"Lista única de clientes (novo)"** (`crm_modelo.lista_unica`; só `true` liga). Desligar volta às telas de antes; os dados são os mesmos.

**Abas com ela ligada:** Clientes (abre primeiro), Vendas, Avançado (a tela de Oportunidades inteira) e Lixeira. Link antigo `?visao=oportunidades` cai em Avançado. A agência pode desligar a aba em "Tipo de CRM" (`recursos.avancado`, 30/12/2026); aí o link antigo abre Clientes.

**Lista (`ClientesCRM modo="unica"`):**
- Uma linha por pessoa, com o **negócio atual** (`lib/clientes/negocio-atual.ts`): o que casa com o filtro de campanha ou funil; entre os abertos, o da próxima ação mais próxima; sem aberto, o último. O "+1" abre os outros embaixo.
- Sem negócio aberto, marcar a etapa ou a próxima ação cria um sozinho (`lib/clientes/criar-negocio.ts`). Quem já comprou ganha um negócio novo, e a compra fica como está.
- Um responsável só: com até um negócio, trocar o responsável troca o do negócio e o da pessoa.
- Busca sempre `funil=todos` e filtra na tela, para a ficha e o "+1" conhecerem todos os negócios da pessoa.

**Ficha (`components/clientes/FichaUnica.tsx`):** pop-up largo com quatro abas (Atendimento, Vendas, Dados, Histórico) e os botões de ação no alto; o que se usa pouco fica em blocos fechados e no "Mais" (`MenuDaFichaUnica.tsx`). Os campos do negócio são os do `DialogoDaVenda`, que entrega as partes prontas pela prop `embutir`: mesma conta e mesma gravação automática. **Campo novo do negócio entra em `PartesDaOportunidade`**, nunca duplicado na ficha.
