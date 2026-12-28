# PLANO — Finanças do CRM (réplica do app de Finanças da Família Kuster, adaptada à empresa)

> **Andamento (21/11/2026): M0 e F1–F9 feitos** (ver `CONTEXTO-M1.md`). Escrito a partir da leitura do app `familia-kuster` (`src/pages/financas`, `src/lib/financas`, `supabase/migrations/*financas*`, `docs/plano-financas.md`) e do que o CRM já tem. **Nada disto foi construído ainda.** O Arthur escolhe a ordem; uma fase de cada vez, testada.

## 1. O que vem da família (igual, tela por tela)

| Tela | O que tem |
|---|---|
| **Visão geral** | patrimônio (dinheiro nas contas) com variação, evolução de 12 meses (gráfico + tabela Mês/Entradas/Saídas/Resultado/Patrimônio), médias dos 4 meses, "podemos gastar no débito/crédito", maiores gastos, alertas, contas com saldo e rendimento, faturas em aberto, **Conferir saldo** |
| **Mês** | "Ainda podemos gastar" (teto do mês, ritmo por dia até virar o cartão), "Ainda falta ganhar" (meta), Entradas/Saídas/Resultado/Previsão de patrimônio, alertas recolhíveis, pizza por categoria clicável, tabela de lançamentos (Todos/Previstos/Pagos, filtro, busca, ordenar, editar vários, botão Pagar), lançar entrada/saída já para aquele mês |
| **Ano** | cartões do ano, barras entradas × saídas (listrado = previsto), tabela mês a mês, renda por fonte, gasto por categoria, comparar anos |
| **Faturas** | por cartão e mês: total do app × total do banco ("bate / diferença de R$ X"), faturas em aberto, **Pagar fatura** (cria a transferência conta → cartão) |
| **Lançamentos** | Lista e **Em massa** (grade estilo Excel: cola do Google Sheets e CSV, prévia por linha, não duplica ao reimportar, "Caixa" vira saldo de abertura) |
| **Lançar** | entrada, saída, transferência; previsto/pago; compra **parcelada** com prévia das parcelas; categoria criada na hora |
| **Configurações** | contas (saldo de abertura, rendimento % CDI ou % ao ano), cartões (fechamento, vencimento, conta de pagamento), categorias e grupos (ordem, cor, meta de ganho), teto do mês, meta de ganhos |

**Regras que ficam como estão** (já testadas lá, e a maior parte é TypeScript puro que será copiado com os testes): transferência não é entrada nem saída; `pendente` não mexe no saldo mas entra na previsão; `cancelado` não conta; compra no cartão cai no mês da **fatura** (mês em que é paga); patrimônio = só o dinheiro nas contas; pagar fatura = transferência para o cartão; conferência de saldo vira rendimento, ajuste ou só registro; teto do mês é o único orçamento de gastos.

## 2. O que muda para a empresa

1. **Cada empresa (organização) tem as suas finanças**, com RLS por `organization_id` (no lugar do `household_id` da família). A agência (Assessoria M1) é uma organização como as outras.
2. **Entradas vêm das vendas, sozinhas** (seção 4). Entradas manuais continuam existindo (outras receitas, aportes).
3. **Categorias iniciais de empresa** (no lugar de For Art/Baby/Pet…): Vendas, Tráfego pago, Ferramentas, Equipe/Comissões, Impostos, Aluguel… (editáveis).
4. **Fatura do cartão da Meta puxada da Meta** (seção 5).
5. **Saem do escopo da família**: repasse mensal / Salário Duda, backup por aparelho (o CRM já tem backup), metas de longo prazo e planejamento de renda por clientes (pode voltar depois como "meta de faturamento").
6. A tela atual **Finanças** (faturamento por forma/pessoa/produto/cliente + catálogo financeiro) **não é apagada**: vira abas "Vendas" e "Catálogo" ao lado das telas novas.

## 3. Dados (migrations a partir da 0700, cada uma também no fim do `baseline.sql`)

Tabelas novas `fin_*` (**não** reaproveitam `financial_entries`, que é o livro-razão das comandas: não tem transferência, cartão nem fatura):

`fin_accounts` (tipo corrente/investida/emprestada/bem/cartao, fechamento, vencimento, conta de pagamento, rendimento) · `fin_category_groups` · `fin_categories` (cor, ordem, meta de ganho) · `fin_transactions` (tipo entrada/saida/transferencia, status pendente/pago/cancelado, `fatura_mes`, parcelas, `import_hash`, **`origem`** manual/venda/meta/importacao e **`ref_externa`** com índice único por organização) · `fin_balance_snapshots` · `fin_reconciliations` · `fin_invoice_checks` · `fin_orcamento_config` + `fin_teto_mensal` + `fin_meta_mensal` · `fin_cobrancas_meta` (seção 5).
Funções/visões: saldo por conta, fluxo mensal, `fin_saldos_na_data`, `fin_patrimonio_mensal`, totais de fatura, gatilho `fn_fin_tx_fatura` — portadas das migrations 0002/0007/0008/0011/0016 da família, com `organization_id`. Função nova em `public`: `revoke execute ... from public, anon`.

Leitura/escrita pelas rotas `/api/v1/financas/*` (`requireRole` + `requireSupportWrite` antes de gravar, `ok()/fail()`, `audit()`, Zod). Ações novas em `lib/audit/actions.ts`.

## 4. Vendas → entradas automáticas

- Fonte: `crm_sale_payments` (parcelas das vendas, ligadas ao lead; é o que a tela Finanças atual já usa).
- `recebida` → entrada **paga** na data `paid_on`; `prevista` → entrada **pendente** em `due_on`; `cancelada` → `cancelado`. Venda perdida some das previstas (mesma regra de `fn_relatorio_financas`).
- Um lançamento por parcela, `origem = 'venda'`, `ref_externa = 'venda:<id da parcela>'` → **não duplica nunca** e acompanha mudanças (valor, data, status) por gatilho em `crm_sale_payments` (o gatilho só escreve em `fin_transactions`; nada de HTTP).
- Conta de destino: a conta ligada à forma de pagamento da parcela; sem forma, a "conta padrão de vendas" escolhida em Configurações. Categoria: **Vendas** (do sistema).
- Lançamento vindo de venda mostra o selo "Venda" e o nome do cliente; valor/data/status são da venda (editar é na venda); conta e anotação podem ser ajustadas.
- Na ativação, **preenchimento retroativo** de todas as parcelas existentes (idempotente).
- Vendas que ainda estão em "comprometida/interesse" sem parcela **não** viram entrada (continuam sendo previsão de vendas, não de caixa).

## 5. Fatura do cartão puxada da Meta — o que sabemos e o que falta provar

**Pedido:** somar exatamente o que foi cobrado no cartão (não o gasto das campanhas, que difere por imposto), com a data da cobrança, e avisar no app quando a cobrança falhar.

**O que a documentação oficial da Meta indica** (lido nos resultados de busca que citam a documentação; **não consegui abrir developers.facebook.com a partir desta sessão**, então nada abaixo é conferido contra a API viva):
- **Atividades da conta de anúncio** (`/act_<ID>/activities`): registram eventos de cobrança — **cobranças, recusas, estornos (chargeback), reembolsos e troca de forma de pagamento**; por padrão devolve 1 semana, dá para pedir intervalo (`since`/`until`). É a melhor candidata para "cobrança no cartão com data" e para "cobrança recusada".
- **Conta de anúncio**: o campo `account_status` tem o estado "pendente de pagamento" (UNSETTLED, código 3) — serve de **alarme** de falha de pagamento mesmo quando o detalhe do evento não vier; há também dados da forma de pagamento (`funding_source_details`).
- **Faturas mensais (`business_invoices`)**: só existem para contas com faturamento mensal (boleto/crédito estendido), **não** para quem paga com cartão no automático.
- `spend` dos insights **não** entra: é o valor das campanhas, sem imposto — é justamente o que o Arthur não quer.

**O que NÃO está provado** (e decide se dá para fazer 100%): se o token que temos hoje (colado em Conexões › Meta Ads, com `ads_read`) tem permissão para ler essas atividades de cobrança — pode exigir `ads_management` ou `business_management`; se o evento traz **valor exato com imposto, moeda, data e final do cartão**; quanto histórico a Meta devolve.

**Por isso a primeira entrega é uma SONDA, somente leitura:** uma rota de administrador que, com o token já salvo da empresa, chama `activities` (filtrando cobrança), a conta (`account_status`, forma de pagamento) e as faturas, e mostra **o retorno cru** na tela. Com isso decidimos com dado real, sem chute.

**Desenho, se a sonda confirmar:**
- Em Configurações › Cartões, o cartão "da Meta" (qual cartão a Meta cobra) fica ligado à conexão da Meta.
- Rotina (cron `financas-meta`, junto de `campanhas-meta`; **linha nova no crontab da VPS**, à mão) lê as cobranças e grava em `fin_cobrancas_meta` (id da Meta, data/hora, valor cobrado, moeda, estado: paga/recusada/estornada, JSON cru).
- Cobrança **paga** → `fin_transactions` saída no cartão da Meta, `origem = 'meta'`, `ref_externa = 'meta:<id>'`, categoria "Tráfego pago", `fatura_mes` pelo fechamento do cartão (a fatura do cartão passa a somar **o que foi cobrado**).
- Cobrança **recusada** ou conta em `UNSETTLED` → **alerta** na Visão geral/Mês/Faturas (faixa vermelha) **e notificação** na central de notificações do CRM (push), para quem administra as finanças. Estorno entra como entrada no cartão.
- Conferência de fatura: o botão existente compara o total do app com o total do banco; diferença aponta cobrança que a Meta não mostrou.
- Se a Meta **não** der esses dados pela API: plano B = lançar a cobrança à mão/importar o CSV do extrato de cobranças do Gerenciador, com o mesmo `ref_externa` para não duplicar.

## 6. Fases (cada uma termina testada e com o Arthur vendo)

| # | Entrega | Pronto quando |
|---|---|---|
| **M0** | **Sonda da Meta** (só leitura, só admin) | retorno cru das cobranças aparece na tela; decidimos o desenho da seção 5 |
| **F1** | **Base**: migrations `fin_*` + RLS + funções, portar `lib/financas` com os testes, rotas de leitura | testes verdes; tela vazia carrega sem erro |
| **F2** | **Configurações + Lançar + Lançamentos (lista)**: contas, cartões, categorias/grupos, lançar entrada/saída/transferência/parcelado, editar, pagar, cancelar | lança e vê a lista do mês |
| **F3** | **Vendas → entradas automáticas** (seção 4) + retroativo | venda recebida/prevista aparece sozinha como entrada |
| **F4** | **Visão do mês** | teto, meta, pizza, tabela, alertas |
| **F5** | **Visão geral + Conferir saldo** | patrimônio, evolução, conferência |
| **F6** | **Faturas + Pagar fatura** (+ conferência com o banco) | fatura bate/diferença; pagar cria a transferência |
| **F7** | **Ano + Comparar anos** | tabelas e gráficos do ano |
| **F8** | **Em massa** (planilha/CSV) | cola e importa sem duplicar |
| **F9** | **Cobranças da Meta** (seção 5, conforme a sonda) + alerta de falha | fatura do cartão da Meta soma as cobranças reais |

Ordem sugerida: **M0 → F1 → F2 → F3 → F4 → F5 → F6 → F9 → F7 → F8** (o que dá valor ao caixa da empresa vem primeiro).

## 7. Como será portado (decisões técnicas)

- **`src/lib/financas/*.ts` da família** (cálculo puro: mês, ano, faturas, parcelas, ritmo, teto, histórico, tabela do ano, comparar anos, importação) vão para `lib/financas/` quase literais, **com os testes deles** — é aí que está a regra de negócio, e já está provada.
- **Telas**: mesmo método das Anotações — o CSS da família (`.mes-*`, `.ano-*`, `.fat-*` + peças `ds-*`) vira `app/financas-visual.css` com as **mesmas classes**, tudo dentro de `.fi-raiz`; só a cor de marca vem do tema do CRM. Componentes copiados com ajustes: `react-router` → `next/navigation`; acesso direto ao Supabase → rotas `/api/v1/financas/*` + React Query.
- **Grade em massa**: `react-datasheet-grid` (o CRM já usa em Importar leads). **Cuidado com o aviso da família:** o `react-resize-detector` precisa do `override` para React 19 (verificar se o CRM já tem).
- **Gráficos**: os da família são SVG próprios (`graficos.tsx`), vão junto.
- Tela nova precisa de porta em `lib/navigation/catalogo.ts`; texto em `t("português")`; sem `console.log`; env nova em `.env.example` + `lib/env.ts`.
- Dinheiro sempre em centavos (`bigint`), moeda BRL (a moeda da organização fica como está na tela de Vendas).

## 8. Decisões que dependem do Arthur

1. **Quem vê e quem lança as finanças da empresa?** (sugestão: ver e lançar = gerente ou acima; operador/visualizador não veem.)
2. **Uma conta/cartão por empresa ou várias?** (a família suporta várias; sugestão: várias, com "conta padrão de vendas".)
3. **Qual cartão a Meta cobra** em cada empresa (cadastrado em Configurações › Cartões, com dia de fechamento e vencimento).
4. **Autorizar a sonda da Meta** (M0): ela só lê, usa o token que já está salvo, e mostra o resultado só para administradores.

## 10. Igual ao app da família (F12, 22/12/2026)

Pedido do Arthur: deixar as Finanças do CRM "extremamente parecidas" com o app Família Kuster (referência: commit `20b919c` da família), com o menu lateral abrindo as páginas.

- **Menu:** "Financeiro" virou um grupo que abre e fecha na barra lateral: Visão geral, Mês, Ano, Faturas, Lançamentos, Configurações, Lançar (`lib/navigation/menu-das-financas.ts`, desenhado em `components/shell/Sidebar.tsx`). As abas do alto da tela saíram.
- **Telas:** refeitas a partir do código atual da família, mantendo o que é do CRM (vendas que viram entradas, cobranças da Meta, capa colorida, nada solto no fundo). `app/financas-visual.css` = CSS da família com o bloco "ajustes do CRM" no fim.
- **Novidades que vieram junto:** recorrentes (cria os previstos do mês atual e do seguinte), reservas de gasto (o previsto diminui conforme se gasta), orçamento por categoria (por mês ou anual, com redistribuição), planejamento de renda, maiores rendas/gastos por categoria, grupos separados em entradas e saídas, edição em massa, colunas ajustáveis, conta dentro do campo de valor ("=16+105,80").
- **Banco: migration `0720` — aplicada na VPS em 22/12/2026 (pelo Arthur).** Numa instalação sem ela, tudo o que já existia continua funcionando (testado com um banco sem a 0720); só Recorrentes, Reservas, orçamento por categoria e planejamento de renda avisam que falta a atualização.
- **Diferenças de propósito em relação à família:** sem aba de backup, sem repasse; na lista "Todos" de Lançamentos o total é o resultado (entradas − saídas; na família sai com o sinal trocado).
- **Continua pausado:** a parte do cartão da Meta (abaixo).

## 9. Para retomar (estado em 22/11/2026)

**Feito e no ar (main):** M0 e F1–F9. Migrations **0700, 0701 e 0705 aplicadas na VPS** (a 0705 trouxe a tabela das cobranças da Meta). Linha do cron `financas-meta` **instalada** no crontab de `ubuntu` (minuto 37, de hora em hora; cópia do crontab antigo em `~/crontab-antes-financas-meta.txt`).

**Pausado a pedido do Arthur — a parte do cartão da Meta (só falta ligar, o código está pronto):**
1. Conectar a Meta em Conexões › Meta Ads (se ainda não estiver) com a conta de anúncios padrão.
2. Finanças › Configurações › Cartões: cadastrar o cartão que a Meta cobra (dia de fechamento e vencimento, conta que paga a fatura).
3. No mesmo lugar, escolher esse cartão em **"Cartão que a Meta cobra"** (sem isso nada é lançado).
4. Abrir `/api/v1/financas/meta/sonda` logado como administrador e colar o resultado na conversa.
5. Com o resultado, conferir/ajustar **em um lugar só**, `lib/plataformas-de-anuncio/meta/cobrancas-interpretar.ts`: (a) os nomes dos eventos (`ad_account_billing_charge`, `…_charge_failed`, `…_decline`, `…_chargeback`, `…_refund`); (b) de qual campo de `extra_data` vem o valor (`new_value`, `amount`…) e se está em centavos; (c) se há id da cobrança (`transaction_id`) para não duplicar. Se a Meta não entregar nada pela API: **plano B** = importar o CSV de cobranças em Lançamentos › Em massa.
6. Clicar em **Atualizar agora** em Faturas, ver as cobranças e a saída no cartão; conferir a fatura contra o banco. Testar o alerta de recusada (faixa vermelha + notificação) quando houver um caso real.

**O que ainda falta para considerar as Finanças fechadas (além do cartão):**
- ~~**Textos em português/espanhol (F10).**~~ **Descartada (22/11/2026):** o espanhol já tinha saído do produto (11/10/2026); o texto é só português, direto na tela.
- ~~**Limpar o fluxo antigo (F11).**~~ **Feita (22/11/2026):** saíram a tela e as rotas das comandas, fidelidade, lançamentos antigos e catálogo financeiro antigo; o handler que abria comanda ao ganhar um negócio (e a opção no funil); as telas de comissão e recorrências do antigo Financeiro. **Ficaram:** as taxas de pagamento (`/api/v1/financeiro/taxas`, `lib/financeiro/taxas.ts`, tela em Configurações › Taxas de pagamento), porque o diálogo da venda e os dashboards usam o valor líquido. **Tabelas e funções do banco das comandas NÃO foram apagadas** (comandas, itens, `financial_entries`, `loyalty_ledger`, catálogo antigo, `fn_finalizar_comanda`…): estão sem uso, e a cascata de LGPD (exportar/anonimizar) ainda as cobre. Apagá-las é uma etapa à parte, só com autorização do Arthur e SQL passado a ele (F11b).
- **F11b — análise feita em 22/11/2026, NADA apagado (decisão pendente do Arthur).** Tabelas antigas: `financial_accounts`, `payment_methods`, `account_plans`, `sales`, `sale_items`, `commission_rules`, `commissions`, `financial_entries`, `loyalty_ledger` (+ `fn_finalizar_comanda`, `fn_estornar_comanda`, `fn_proximo_numero_de_comanda`, `fn_saldo_de_fidelidade`, `fn_relatorio_financeiro`). **Não é só apagar:** (1) `fn_lgpd_cascade_redact_contact` (anonimização) e `lib/lgpd/export-collector.ts` ainda citam `sales`/`sale_items` — tirar encolhe a cascata de LGPD, e há testes de proteção feitos para barrar isso (`cascata-lgpd-nao-encolhe`, `lgpd-redact-unificado-alcanca-pelo-catalogo`); (2) o módulo de honorários (`fn_honorarios_provisionar`, `fn_honorarios_parcela_pagar`) escreve em `financial_accounts`/`account_plans`/`financial_entries`; (3) restos vivos: rota `GET /api/v1/reports/financeiro` + `fn_relatorio_financas` (nenhuma tela chama) e o cron `recurring-entries` (linha no crontab da VPS; só gera lançamentos dos moldes antigos); (4) vários testes de invariantes de banco (`rls-isolation`, `platform-admin-full-so-escreve*`, `cron-respeita-org-operante`, `relatorio-financas-pelas-vendas`) listam essas tabelas/rotas. **Recomendação:** antes de qualquer coisa, contar as linhas de cada tabela antiga na VPS (consulta só de leitura); se tudo for zero, tabelas vazias não custam nada e o risco de mexer na LGPD não compensa — deixar como estão. Se o Arthur quiser mesmo apagar: migration única (redefinir a cascata de LGPD sem `sales`, tirar o módulo de honorários ou religá-lo ao novo Finanças, `drop` das tabelas/funções) + ajustar os testes + tirar a rota, a função de relatório e a linha do crontab — como etapa dedicada, com backup antes.
- **Uso real pelo Arthur.** Conferir com dados reais: saldo de abertura das contas (Configurações › Contas), conta que recebe as vendas, teto do mês, e se as vendas de Oportunidades › Vendas aparecem como entradas.
- **Ideias que ficaram de fora de propósito** (voltar só se pedirem): repasse mensal/salário, lembrete de backup. (Planejamento de renda e orçamento por categoria entraram na F12, seção 10.)

**Problemas conhecidos que não são das Finanças:** vários testes de proteção já falhavam na `main` antes (lista em `CONTEXTO-M1.md`/histórico da sessão); `supabase/baseline.sql` tem blocos criados depois da "varredura anon" (vale para todo o fork, não só aqui).


## 11. Vendas com categoria, produto e funil (migration 0721)
- Configurações › Produtos liga cada produto a uma categoria de receita (sem escolha: "Vendas").
- A entrada automática de cada parcela traz categoria, produto, funil e forma de pagamento na anotação; venda com vários produtos vira uma entrada por produto, valor proporcional.
- CRM › Vendas ganhou a coluna "Categoria de receita" (só preenche para gerente ou acima).
- Categoria ou anotação mudada à mão não é sobrescrita.
- A 0721 foi aplicada na VPS em 22/12/2026.

## 12. Clientes, contrato com prazo e alertas que levam ao lugar certo (25/12/2026)

Pedido do Arthur: "quero que todo alerta leve para algum lugar"; nas Finanças, "uma área de gestão de clientes" com todas as parcelas previstas e pagas de cada um; e "fechei um contrato de 6 meses" gerando sozinho os 6 lançamentos previstos.

**O que já existia:** a venda (a oportunidade) tem parcelas (`crm_sale_payments`) e cada parcela já vira uma entrada das Finanças por gatilho (seção 4). A recorrência existia sem prazo: o cron mantém N meses à frente para sempre.

| Fase | Entrega |
|---|---|
| **C1 — Contrato com prazo** | `crm_leads.recurrence_months` (migration **0741**; vazio = sem prazo). Na venda, "Recorrente" pergunta **Contrato com prazo** (3, 6, 12 ou outro número de meses) ou **Sem prazo**. Escolher os meses gera na hora todas as parcelas, no valor por mês, a partir da primeira cobrança. O cron nunca passa do prazo e encerra a recorrência um mês depois da última parcela, se nada ficou em aberto. Renovar = aumentar o número de meses. |
| **C2 — Finanças › Clientes** | `/app/financas/clientes` (gerente ou acima). Lista de clientes com recebido, a receber e vencido, ou todas as parcelas; busca, situação e mês. Cliente aberto (`?cliente=`): as vendas dele com as parcelas, e em cada parcela receber, mudar valor/vencimento, desfazer e cancelar. "Abrir a venda" abre o mesmo painel do CRM. `?parcela=` abre no cliente dono dela; `?situacao=vencidas` filtra. |
| **C3 — Alertas com destino** | O aviso "Parcelas vencidas" deixa de ser um por empresa e vira **um por cliente**, com a lista das parcelas; o toque abre Finanças › Clientes naquele cliente (atendente, que não vê as Finanças, cai na ficha do contato). Receber, adiar ou cancelar atualiza o aviso na hora. Todo aviso da Central sem um registro para abrir ganha um botão para a página do assunto (`PAGINA_DO_ASSUNTO`, `lib/ai/inbox-destino.ts`). |

**Regras:**
- O dinheiro continua morando nas parcelas da venda. A tela Clientes não tem tabela própria: lê e grava as parcelas pelas mesmas rotas do CRM, e o gatilho atualiza os Lançamentos.
- "A receber" é o que ainda está no prazo; "vencido" é separado. Os três números somam o total.
- Parcela prevista de venda perdida conta como cancelada (mesma regra do gatilho).
- Sem a 0741 aplicada tudo continua funcionando; só o prazo do contrato não fica guardado (as parcelas são geradas do mesmo jeito).

## 13. Finanças como central: a venda lançada como uma entrada, e a entrada com cliente (25/12/2026)

Pedido do Arthur: na oportunidade, "o mesmo formulário, o mesmo estilo de fazer um lançamento de entrada" (com anotação, situação e se é contrato); "o previsto e o comprometido é a mesma coisa"; na entrada das Finanças, "um campo novo de poder selecionar o cliente existente", que pode ficar vazio; e todo campo de valor formatado como moeda ao digitar.

| Fase | Entrega |
|---|---|
| **D1 — Cliente no lançamento** | `fin_transactions.contact_id` (migration **0742**, opcional). Campo "Cliente (opcional)" em Lançar e em Editar, só nas entradas. Entrada que vem de venda: o banco põe o cliente da venda (gatilho `fn_fin_contato_do_lancamento`), e ele não se muda pelas Finanças. O mesmo gatilho recusa contato de outra empresa. |
| **D2 — Sem contar duas vezes** | Ao escolher um cliente que tem parcela em aberto, Lançar avisa e leva até a parcela. Em Finanças › Clientes, as entradas avulsas aparecem num grupo "Outras entradas" do cliente e entram nos números dele; as de venda continuam vindo das parcelas. |
| **D3 — Pagamento da oportunidade** | O bloco usa as peças do Lançar: valor grande, contrato ou não (com prazo ou sem), à vista ou parcelado, data, forma, **Pago / Previsto / Possível** e anotação. "Possível" é a oportunidade sem parcela: abrir ou editar uma delas não cria mais dinheiro previsto sozinho nas Finanças. A tabela de parcelas aparece quando há mais de uma. A anotação aparece em Finanças › Clientes. Gerente ou acima tem o atalho "Ver este cliente nas Finanças". |
| **D4 — "Comprometido" virou "Previsto"** | Só o texto: por dentro o status continua `comprometida`. A planilha de importação aceita os dois nomes. |
| **D5 — Moeda ao digitar** | Um campo só no app (`components/ui/CampoDeMoeda.tsx`, regras em `lib/moeda-digitada.ts`): "1000" vira "R$ 1.000,00"; a vírgula leva aos centavos. Vale também nas Finanças, que antes entravam pelos centavos. |

**Regras:**
- Tirar o contrato de uma venda já gravada pergunta antes: as parcelas previstas saem das Finanças.
- Venda de um produto só: o valor se digita uma vez, no Pagamento. Com vários, o valor é de cada produto e o Pagamento mostra a soma.
- Sem a 0742 aplicada: tudo funciona, menos salvar uma entrada **com** cliente, que avisa o que falta.

## 14. Clientes em tabela estilo Notion (28/12/2026, sem migration)

Pedido do Arthur: a página Clientes "em formato tabela", com colunas que se alteram, cada cliente como item mãe e as parcelas como itens filhos, filtros iguais aos do CRM, e propriedades que sirvam à agência (mensalidade) e a clínicas, barbearias, veterinárias e dentistas (cliente que volta, sem mensalidade).

- **Peças:** `components/financas/telas/Clientes.tsx` (capa, endereço e modais) e `telas/clientes/` (`TabelaDeClientes`, `TabelaDeParcelas`, `visoes.ts` com as abas prontas, `pecas.tsx`). As contas estão em `lib/financas/clientes.ts` (`fichasDosClientes`), puras e testadas.
- **Peças novas do motor, para qualquer tela:** `TabelaComVisoes` + `useVisoesDaTela` (abas de fábrica e salvas, busca, filtros, colunas, tudo junto) e a prop `filhasDe` da `TabelaDoMotor` (itens dentro do item, nas mesmas colunas). Dentro das Finanças, a tabela do motor vai num bloco `.fi-fora`.
- **Abas prontas:** Todos, Cobrança, Mensalidades (agência) e Retorno (quem volta sem mensalidade). Apagada, uma aba pronta volta pelo "+".

| Propriedade | Como se calcula |
|---|---|
| Status | **Atrasado**: tem parcela vencida. **Em dia**: tem parcela no prazo, mensalidade em vigor, horário marcado, ou pagou há pouco. **Hora de voltar**: sem nada em aberto nem horário marcado, e já passou do retorno esperado. **Inativo**: sem pagar há mais tempo que a janela de cliente ativo do CRM. **Sem pagamento**: nunca pagou e não tem nada combinado. |
| LTV / LTV previsto | Tudo o que já pagou / mais o que está em aberto. |
| Meses ativos | Meses diferentes com pagamento. |
| Ticket médio por mês | LTV dividido pelos meses ativos. |
| Mensalidade (MRR) | Soma do valor mensal dos contratos e mensalidades em vigor. |
| Compras / Valor por compra | Vendas com algum pagamento mais entradas avulsas / LTV dividido por elas. |
| Volta a cada / Retorno esperado | Intervalo médio entre as compras / última compra mais esse intervalo. Só sem mensalidade e com duas compras ou mais. |
| Pagas em dia | Das parcelas de venda pagas, quantas entraram até o vencimento. |

- **Filtro de mês e de situação das parcelas recorta os valores:** Recebido, A receber, Vencido e as parcelas mostradas passam a ser só daquele pedaço. LTV, meses ativos, ticket e o resto são sempre da vida inteira.
- As entradas avulsas ligadas ao cliente contam em tudo isto (o LTV da ficha do CRM conta só vendas, e pode ser menor).
