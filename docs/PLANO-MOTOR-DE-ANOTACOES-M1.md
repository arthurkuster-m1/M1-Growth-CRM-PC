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
| 2 | Produção de conteúdo (peça) e Agenda (página de atendimento, compromisso) | a fazer |
| 3 | Estratégia (páginas dos módulos, link público, slides, IA) | a fazer |
| 4 | Tarefas (descrição) e Campanhas (análises); depois, apagar os editores antigos | a fazer |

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
- `semPaginas` no editor: para textos que não são páginas de Anotações (fases 2 a 4).

## O que as próximas fases precisam resolver
- **Fase 2:** `components/conteudo/PaginaDaPeca.tsx`, `components/agenda/EditorDaPaginaDeAtendimento.tsx`
  e `EditorDoCompromisso.tsx` gravam `Bloco[]`. Passar a gravar o documento do editor, lendo o antigo
  com `lerDocumento`.
- **Fase 3:** a Estratégia usa `Bloco[]` também fora do editor: link público `/p/<token>`, slides,
  central de ofertas e IA. Decidir entre converter na ida e na volta ou ensinar essas telas a
  desenhar o documento novo. Quem lê `oferta` precisa achá-la dentro do `blocoCrm`.
- **Fase 4:** `PainelDaTarefa.tsx` e `DetalheDaCampanha.tsx` usam `components/editor/EditorDeBlocos`.
- **Ficaram de fora** (existem na Família): grafo de ligações entre páginas, uso sem internet e
  limpeza de arquivos sem uso.
