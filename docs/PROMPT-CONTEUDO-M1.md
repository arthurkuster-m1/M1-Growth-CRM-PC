# Prompt para iniciar a área de Conteúdo do M1 Growth CRM

> Cole o bloco abaixo numa sessão nova do Claude Code, aberta neste repositório (`M1-Growth-CRM-PC`).
> Escrito em 22/12/2026, a partir da conversa sobre como o cofre (Agency Machine) e o CRM trabalham juntos.

````
Leia primeiro CONTEXTO-M1.md e CLAUDE.md. Depois faça a tarefa abaixo, UM PASSO DE CADA VEZ, testando cada passo e me explicando em português simples (eu não sou programador).

## O que vamos construir
A área de CONTEÚDO do M1 Growth CRM, dentro do grupo Marketing. É um app de GESTÃO de conteúdo: guardar, aprovar, agendar e medir. NÃO é um editor de copy nem uma IA de roteiro. A criação acontece no meu cofre (Agency Machine, no meu PC / GitHub) e chega ao CRM por texto colado, usando o "Importar de texto" que já existe no editor de blocos (lib/marketing/texto-estruturado.ts).

## Como o método de conteúdo funciona no cofre (o CRM espelha isto)
1. Base: a Ficha-DNA da marca define os ATRIBUTOS (o que a marca prova) e o tom de voz. A COP da oferta define a Big Idea, o mecanismo e o inimigo, para o conteúdo aquecer a venda.
2. Playbook de Conteúdo: tabela de LINHAS EDITORIAIS. Cada linha prova um atributo da DNA e tem objetivo e formatos. Também guarda formatos, ganchos que funcionam (com link do resultado), grade da semana e indicadores.
3. Banco de Pautas: ideias que ainda não são roteiro (nascem de radar de tendências, reapresentação de tema batido, tese contrária e ganchos que venceram no pago).
4. Peça: um arquivo por peça, com gancho nos 3 primeiros segundos. A pasta é o FORMATO (Vídeo curto, Vídeo longo, Carrossel, Imagem, Texto, Stories) e a REDE vai num campo `canais`. Um vídeo para 3 redes é uma peça só, com o resultado de cada rede dentro.
5. Status da peça: rascunho → em revisão → aprovado → no ar → pausado, e "validado" quando o número prova. Revisão antes do ok do dono.
6. Produção e publicação: aprovada, a peça vai para vídeo ou imagem e depois para o social media, que mede o resultado em 24 h e 7 dias.
7. Aprendizado: o resultado volta e vira regra no playbook.

## As telas (nesta ordem de construção)
1. PLAYBOOK — página de blocos como a Estratégia. Sem tela nova: vem pelo "Importar de texto". Só criar o módulo/porta na navegação (lib/navigation/catalogo.ts) e um modelo padrão com: Linhas editoriais (tabela: linha | atributo da marca que prova | objetivo | formatos), Formatos, Ganchos que funcionam, Grade da semana, Indicadores.
2. BANCO DE PAUTAS — tabela estilo Notion no motor que já existe (components/motor, como Tarefas). Colunas: ideia, linha editorial, origem (radar, gancho que venceu, cliente), prioridade. Arrastar para ordenar (posição numeric, lib/motor/ordem.ts), edição em massa, edição otimista, Ctrl+Z (lib/motor/desfazer.ts), botão "virar peça".
3. FILA DE APROVAÇÃO — a tela mais importante para o cliente. Lista de peças em "em revisão". O cliente (papel viewer) vê roteiro/legenda + criativo e tem os botões Aprovar e Pedir ajuste (com comentário). Aprovar muda o status e põe a peça no calendário. Celular primeiro: botões de 44px, letra mínima 16px nos campos e 14px nos textos, campos de largura total.
4. CALENDÁRIO — visão de calendário no mesmo motor das Tarefas. Cada cartão é uma peça: cor por status, ícone da rede, formato. Arrastar muda a data. Filtros por cliente, rede e linha editorial.
5. RESULTADOS — por último. Alcance, salvamentos e engajamento por peça (24 h e 7 dias) e ranking das linhas editoriais. Depende de docs/PLANO-REDES-SOCIAIS-M1.md (hoje só plano; a fase 1 dele é a análise de dados). NÃO começar por esta.

## Regras que valem (do CLAUDE.md, não negociar)
- Multi-tenant: organization_id + RLS em toda tabela nova; admin client sempre filtra organization_id de fonte confiável.
- Rota mutante: requireRole + requireSupportWrite( antes do efeito, ok()/fail(), audit() com ação em lib/audit/actions.ts, Zod no input.
- Migration: arquivo em supabase/migrations/<timestamp>_<NNNN>_<slug>.sql (com -- manifest:) E apêndice idempotente no fim de supabase/baseline.sql. NNNN = próximo sequencial.
- Texto da tela só em português. Tela nova precisa de porta em lib/navigation/catalogo.ts.
- Visual: NUNCA texto solto no fundo cinza. Título, descrição, aviso, carregando/vazio/erro ficam DENTRO de um bloco (cartão rounded-2xl border bg-card p-4) ou da capa colorida PaginaDeMarketing. Título de página = capa colorida.
- Telas existentes ficam intactas; só se cria em cima. Sem console.log. Nunca ação destrutiva em nuvem/banco sem pedir permissão. Nunca tocar no Supabase gyskfoxsltgjhagxkbhg.
- Antes de commitar: tsc zerado, eslint sem erros, prettier só nos arquivos tocados, testes dos arquivos tocados.

## O que fazer agora
PASSO 1 só: me proponha, ANTES de escrever código, (a) o desenho do modelo de dados da peça de conteúdo (campos: título, formato, canais[], linha editorial, status, data prevista, roteiro/legenda em blocos, criativo, resultado 24 h/7 d, quem aprovou e quando, comentários do cliente) reaproveitando o que já existe (marketing_pages, crm_tasks e o motor) em vez de criar tabela nova sem necessidade, e (b) onde cada uma das 5 telas se encaixa no menu Marketing. Espere o meu ok antes de seguir para o Passo 2 (Playbook).
````

## Observações para quem for usar
- O Playbook e o Banco de Pautas podem ser alimentados pelo cofre. Peça ao Claude do cofre "manda o playbook para o CRM"; hoje a skill `para-crm` cobre persona e oferta, e o playbook entraria como a próxima extensão dela.
- Nada deste prompt toca em produção: cada passo termina em commit na branch de trabalho.
