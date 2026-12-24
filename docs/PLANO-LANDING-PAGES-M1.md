# Central de Landing pages

Pedido do Arthur em 24/12/2026: um lugar dentro de **Estratégia › Posicionamento** para gerenciar e planejar todas as landing pages, ligado às campanhas pelo link.

## O que está pronto (migration 0740)
- **Lista:** `/app/marketing/estrategia/posicionamento-zmot/landing-pages`. Todas as páginas da empresa, com ou sem campanha, em cartões ou tabela, com leads, conversão, custo por lead, vendas e faturamento do período.
- **Ficha:** `…/landing-pages/<id>`. Nome, código (LP-001 automático), status, link, resultados, campanhas que usam a página e quatro abas: Planejar (seções com desenho da tela), Anotações (o mesmo editor), Prompts e códigos (seis prontos, preenchidos com os dados da ficha) e Publicação (repositório, projeto, destino dos leads e conferência).
- **Campanha:** botão "Escolher uma que já existe" e "Abrir a ficha" na aba Landing pages.
- **Quem vê:** só a agência (gerente ou acima), na tela, na API e no banco.

## Como a ligação funciona
- O **link é a identidade**. Protocolo, `www.`, `?parâmetros`, `#` e a barra final não contam (`chaveDoLink` no app = `fn_lp_chave_do_link` no banco; o teste compara as duas).
- Quem liga é o **banco** (gatilhos em `demand_campaign_landing_pages` e `landing_pages`): vale para qualquer caminho que grave uma LP.
- Mudar o link **na ficha** muda em todas as campanhas. Mudar **na campanha** muda a ficha se ela for só daquela campanha; se for dividida, só aquela campanha troca de página.
- Página em campanha não se apaga nem fica sem link: marca-se como Encerrada.

## De onde vêm os números
`fn_lp_resultados` (só o servidor chama): leads, qualificados, vendas e recebido vêm do CRM; investido e visitas, dos anúncios cujo destino é o link. A mesma pessoa ou o mesmo anúncio em duas campanhas conta uma vez no total. Sem dado de anúncio, a tela mostra um traço, nunca zero.

## Para depois
1. Biblioteca de prompts da agência, igual para todos os clientes.
2. Prompts já preenchidos com persona, oferta e Branding da empresa.
3. As landing pages de todos os clientes juntas no Modo agência.

## Arquivos
`lib/marketing/landing-pages-central.ts` (tipos e validação), `-modelos.ts` (seções e prompts prontos), `-servidor.ts`; `app/api/v1/marketing/landing-pages/`; `components/marketing/lps/`; `hooks/marketing/useLandingPages.ts`; `tests/invariants/landing-pages-liga-pelo-link.test.ts`.
