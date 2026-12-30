# Central de Landing pages

Pedido do Arthur em 24/12/2026: um lugar para gerenciar e planejar todas as landing pages, ligado às campanhas pelo link. Desde 29/12/2026 ela é a página **Meu site** (`/app/site`); o atalho em Estratégia › Posicionamento continua e leva para lá.

## Meu site e os estilos (29/12/2026, sem migration)
- **Quem vê o quê em `/app/site`:** a agência vê esta central nos dois planos. No Completo, agência = gerente ou acima. No Essencial, agência = só a equipe da plataforma (`podeMontarOSite` em `lib/marketing/so-agencia.ts`; `autorizarCampanhas` barra as APIs), porque o dono do negócio costuma ser o administrador da empresa: ele e a equipe dele veem só a prévia do que está no ar (`_previa-do-site.tsx`). Sem campanhas no plano, a central esconde campanha, funil e números de anúncio. No Completo, quem não é da agência segue com o site de uma página (`_site-simples.tsx`). Se o site de uma página já está no ar, um aviso no fim leva a `/app/site/pagina-simples` para editar ou desligar. Os endereços antigos redirecionam.
- **Estilo do site** (`lib/marketing/estilos-de-lp.ts`, guardado em `tecnico.estilo`): normal, Typeform, agendamento direto, Typeform com agendamento, conversa de WhatsApp e outro (texto livre). O estilo dá a estrutura pronta e entra em todos os prompts: como construir, como escrever, o que mandar ao CRM e o que conferir. Trocar o estilo troca a estrutura só se ninguém mexeu nela; prompt já guardado não muda.
- **Estilo novo ou ajuste:** só nesse arquivo (e o rabisco em `EstiloDaLp.tsx`). As regras saíram dos três modelos do Arthur (quiz com agenda, conversa e página normal), inclusive os nomes dos eventos do GTM. Onde o modelo falhava, a regra pede o certo: conversa que só pedia o nome, contato perdido de quem desistia ou não se encaixava, horário de exemplo com a agenda fora do ar.
- **Ver o site:** aba da ficha com a página dentro do app, na largura do celular ou do computador.
- **Capa e perguntas** são definidas na estrutura da página (com ou sem capa; texto exato ou só a ideia; tipo de resposta e opções, com "Fora do perfil") e saem assim nos prompts.

## Ligação com o CRM
- **Webhook próprio.** Toda página nova nasce com um (`lib/marketing/entrada-da-pagina.ts`), o mesmo objeto de Conexões › Webhooks. O cartão da ficha (`EntradaDaLp.tsx`, abas Prompts e Publicação) cria, liga e desliga, e escolhe campanha, funil e etapa. `tecnico.webhook_id` é do servidor: o PATCH da ficha nunca aceita o do navegador.
- **Campanha escolhida** = `webhook_sources.demand_campaign_id` + a página na lista de landing pages da campanha. O lead conta nela mesmo antes de a página ter link. Trocar de campanha não tira a página da lista da anterior, para não perder os números.
- **Código pronto no prompt** (`lib/marketing/envio-do-lead.ts`): `functions/api/lead.js` (Cloudflare; guarda o endereço do webhook), `lead.js` (página) e, com agenda, `functions/api/agenda.js`. Só funciona publicado pelo GitHub: arrastar para o Cloudflare não leva a pasta `functions`.
- **Envio parcial.** Com o telefone preenchido, o lead entra se a pessoa para ou sai; o envio final completa o MESMO lead (`atualizar: true`, `lib/webhooks/completar-lead.ts`).

## Agenda na página
- Página com calendário usa a Agenda do CRM: `GET` e `POST /api/v1/webhooks/in/<token>/agenda` (`lib/marketing/agenda-da-pagina-servidor.ts`). O compromisso é o de sempre: vai para o Google de quem atende, se conectado, e fica preso ao lead.
- Regras em `tecnico.agenda` (`lib/marketing/agenda-da-pagina.ts`), editadas em "Agenda da página": tipo (vazio = o primeiro da Agenda), quem atende, quantos dias com vaga, quantos horários e as horas tiradas. São aplicadas no servidor a cada visita, então valem sem publicar de novo, e o `POST` recusa hora escondida.
- Duas pessoas no mesmo horário: a fila por empresa é em memória, então vale para um servidor só.

## O que está pronto (migration 0740)
- **Lista:** `/app/site`. Todas as páginas da empresa, com ou sem campanha, em cartões ou tabela, com leads, conversão, custo por lead, vendas e faturamento do período.
- **Ficha:** `/app/site/<id>`. Nome, código (LP-001 automático), status, link, resultados, campanhas que usam a página e quatro abas: Planejar (seções com desenho da tela), Anotações (o mesmo editor), Prompts e códigos (seis prontos, preenchidos com os dados da ficha) e Publicação (repositório, projeto, destino dos leads e conferência).
- **Campanha:** botão "Escolher uma que já existe" e "Abrir a ficha" na aba Landing pages.
- **Quem vê:** só a agência (gerente ou acima), na tela, na API e no banco.

## Como a ligação funciona
- O **link é a identidade**. Protocolo, `www.`, `?parâmetros`, `#` e a barra final não contam (`chaveDoLink` no app = `fn_lp_chave_do_link` no banco; o teste compara as duas).
- Quem liga é o **banco** (gatilhos em `demand_campaign_landing_pages` e `landing_pages`): vale para qualquer caminho que grave uma LP.
- Mudar o link **na ficha** muda em todas as campanhas. Mudar **na campanha** muda a ficha se ela for só daquela campanha; se for dividida, só aquela campanha troca de página.
- **Nome, link e situação são da página (0749):** mudou na campanha, muda em Meu site e nas outras campanhas, e ao contrário. Página dividida entre campanhas: parar em uma não a tira do ar nas outras; Encerrada em Meu site encerra em todas. Ideia e Em construção só existem na ficha. As observações da campanha são só dela.
- LP criada na campanha tem ficha desde que nasce, mesmo sem link. Se for apagada ainda em branco, a ficha sai junto. Colar o link de uma página que já existe junta as duas, com o nome da que já existia.
- Página em campanha não se apaga nem fica sem link: marca-se como Encerrada.

## De onde vêm os números
`fn_lp_resultados` (só o servidor chama): leads, qualificados, vendas e recebido vêm do CRM; investido e visitas, dos anúncios cujo destino é o link. A mesma pessoa ou o mesmo anúncio em duas campanhas conta uma vez no total. Sem dado de anúncio, a tela mostra um traço, nunca zero.

## Para depois
1. Biblioteca de prompts da agência, igual para todos os clientes.
2. Prompts já preenchidos com persona, oferta e Branding da empresa.
3. As landing pages de todos os clientes juntas no Modo agência.

## Arquivos
`lib/marketing/landing-pages-central.ts` (tipos e validação), `-modelos.ts` (seções e prompts prontos), `-servidor.ts`; `app/api/v1/marketing/landing-pages/`; `components/marketing/lps/`; `hooks/marketing/useLandingPages.ts`; `tests/invariants/landing-pages-liga-pelo-link.test.ts`.
