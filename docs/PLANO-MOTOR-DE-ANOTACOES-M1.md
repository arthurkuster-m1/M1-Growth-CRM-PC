# Plano — um editor só: o motor de anotações da Família Kuster no CRM

Aprovado pelo Arthur em 22/12/2026. Objetivo: o CRM usar, em todo lugar onde se escreve em blocos, o
mesmo motor do app Família Kuster (repositório `familia-kuster`, `src/pages/anotacoes`), em que se
clica e já se escreve.

**Combinados:** não trazer o canvas nem o Diagrama da Família; manter os blocos que só o CRM tem
(oferta, calculadora da meta, ficha, paleta, antes e depois, imagem com texto); o conteúdo que existe
hoje pode ser perdido (mesmo assim, o que dá para converter é convertido).

| Fase | Onde | Status |
|---|---|---|
| 1 | Anotações, cartão Notas do Início, anotação rápida, busca, arquivos | **Feita em 22/12/2026** |
| 2 | Produção de conteúdo (peça) e Agenda (página de atendimento, compromisso) | **Feita em 22/12/2026** |
| 3 | Estratégia (páginas dos módulos, link público, slides, central de ofertas, IA) | **Feita em 22/12/2026** |
| 4 | Tarefas (descrição) e Campanhas (análises); depois, apagar os editores antigos | feita (22/12/2026) |

## Como está montado
- `components/anotacoes/EditorDeNotas.tsx` e `components/anotacoes/kit/*`: cópia do motor da Família
  (Tiptap 3). **Não reformatar com o prettier**: assim dá para comparar com o de lá e trazer
  melhorias. O ESLint tem uma exceção só para essa pasta.
- `components/anotacoes/ds.tsx`: as peças do design system de lá (botão, janela, campo, aviso) feitas
  com as do CRM. É o único lugar que muda quando o visual das janelas muda.
- `components/anotacoes/kit/blocoCrm.tsx` + `lib/anotacoes/blocosDoCrm.ts`: os blocos só do CRM, um nó
  só (`blocoCrm`), com o mesmo dado e o mesmo desenho dos blocos da Estratégia (`BlocosRender`,
  `FormularioDoBloco`).
- `lib/anotacoes/documento.ts`: lê, limpa e valida o documento (`notes_pages.blocks`).
  `legado.ts` converte o formato do BlockNote; `converter-blocos.ts`, o da Estratégia (`Bloco[]`).
- `lib/anotacoes/subpaginas.ts`: o que acontece com as subpáginas quando os cartões mudam no texto.
- Arquivos: `POST /api/v1/anotacoes/arquivos` e `GET /api/v1/anotacoes/arquivos/<nome>`, bucket
  privado `notas-arquivos` (migration 0724), até 25 MB. Imagem aparece; o resto só baixa.
- `app/anotacoes-editor.css`: o CSS da Família; no fim, o que é só do CRM.
- **Fora das Anotações, use `components/anotacoes/EditorDeTexto.tsx`** (sem subpáginas nem menções).
  Ele lê `inicial` uma vez: para trocar o conteúdo por fora, mude a `key` ou use `aoControle`
  (`inserir(nos, "inicio" | "fim" | "tudo")`, com Ctrl+Z). Serve também para leitura
  (`editavel={false}`).
- **Rotas que gravam o documento:** `documentoOuBlocosSchema` aceita o formato novo e o `Bloco[]`
  antigo (importar ideias, ganchos, abas abertas). Ler sempre com `lerDocumento`. Vazio se testa com
  `emBranco`, porque o editor sempre deixa uma linha.
- **Anotação interna das peças:** destaque com `attrs.interna`. O SERVIDOR tira com `semAnotacoes`
  antes de mandar ao cliente (`copiaParaOCliente`, `pecaParaOCliente`). Toda saída nova para o
  cliente precisa passar por ela.
- **Arquivos por lugar** (`LugarDosArquivos`): peças em `/api/v1/marketing/conteudo/arquivos` (guarda na
  empresa do Modo agência), compromisso em `POST /api/v1/agenda/arquivos` (atendente envia). O mesmo
  bucket e a mesma lógica (`lib/anotacoes/midia/servidor.ts`). Envio por `fetch` puro usa
  `cabecalhosDoEnvio`, senão o arquivo vai para a empresa errada.
- **Documento como texto:** `lib/anotacoes/documento-em-texto.ts` (copiar a página, arquivo para a IA).

- **Estratégia:** o banco guarda o documento (`marketing_pages.published_blocks`, `marketing_page_drafts.blocks`,
  retratos). Páginas antigas, o Guia, a importação de produtos e os modelos ainda gravam `Bloco[]`:
  quem lê sempre converte. **Rascunho se lê com `lerDocumento`; publicado, com `lerPublicado`**
  (`lib/marketing/blocos-no-documento.ts`), que tira a anotação interna. A oferta de uma página sai de
  `ofertaDoDocumento` e muda com `mudarOfertas`: ela pode estar dentro de uma coluna.
- **Leitura da Estratégia:** `components/marketing/LeituraDaPagina.tsx` (painel, link público, histórico e
  slides). Os slides são partidos em `lib/marketing/slides.ts`.
- **Arquivos no link público:** `/p/<token>/arq/<arquivo>` só entrega o que uma página daquele link usa
  (`linkMostraArquivo`), porque o bucket guarda também os anexos das Anotações e da Agenda.
- **Comparar páginas:** use `mesmoDocumento`; o banco devolve os campos em outra ordem, e
  `JSON.stringify` direto acusa mudança que não houve.

- **Tarefas e campanhas (fase 4):** a coluna continua sendo TEXTO (`crm_tasks.description`,
  `demand_campaigns.description`, `demand_campaign_notes.body`), com o documento dentro:
  `{"v":2,"d":[…]}`. `lib/tarefas/descricao.ts` lê os três formatos (o novo, o `{"v":1}` do editor antigo e
  texto puro, que o Guia e os modelos gravam). O campo pronto é `components/anotacoes/CampoDeDescricao.tsx`:
  grava sozinho, e abrir sem mexer não grava.
- **Editor dentro de gaveta ou pop-up do Radix:** passe `useEditorNaJanela(aberta)` para o `SheetContent`.
  Sem isso, clicar num menu do editor fecha a gaveta e o Esc não fecha só o menu. Menu novo solto no
  `<body>`: ponha a classe dele nesse arquivo e no fim de `app/anotacoes-editor.css`.
- **Colar markdown** (`components/anotacoes/ColarMarkdown.ts`) vale em todos os editores.

## Uso sem internet (22/12/2026, feito)
Mesmo desenho da Família: a tela lê e grava num armazém do aparelho (`lib/anotacoes/local/`,
IndexedDB, um banco por pessoa e empresa) e o sincronizador leva à API. Conflito é visto pelo
`updated_at` (`base` no PATCH → 409 `conflito`); texto mexido nos dois lados vira página-cópia.
O app abre sem internet pelo `public/notify-sw.js` (o único service worker): `/app` e as telas de
Anotações saem da cópia; `/app/*` restante mostra um cartão "Sem internet". Sair da conta apaga a
cópia (menos o que ainda não subiu); acesso de suporte não guarda nada no aparelho.
Sem migration. **Precisa de internet:** anexar arquivo novo e abrir imagem nunca vista no aparelho.

## Não serão feitos (decisão do Arthur, 22/12/2026)
Grafo de ligações entre páginas e limpeza de arquivos sem uso.
