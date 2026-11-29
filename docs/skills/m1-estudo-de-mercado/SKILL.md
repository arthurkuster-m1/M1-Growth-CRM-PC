---
name: m1-estudo-de-mercado
description: Pesquisa funda de mercado, nicho e concorrência de um cliente da Assessoria M1, a partir do Dossiê do Guia. Use quando o Arthur pedir "estudo de mercado", "analisar concorrentes", "pesquisar o nicho do cliente" ou colar um Dossiê pedindo pesquisa na internet.
---
<!-- Para usar no Claude Code: copie esta pasta para ~/.claude/skills/m1-estudo-de-mercado/ (skill pessoal do Arthur; não vai para .claude/skills do repositório, que só guarda as skills embutidas do produto). -->

# Estudo de mercado do cliente (M1)

Nível 3 da pesquisa na web do Guia: o Claude Code pesquisa a fundo, fora do app, e o resultado volta para o app colado no estudo.

## Como trabalhar
1. Peça o **Dossiê** do cliente (Guia › Dossiê e IA › copiar). Sem dossiê, peça nicho, produto, oferta, ticket, concorrentes (com links) e a meta.
2. Pesquise na web, nesta ordem: (a) os links dos concorrentes do Raio-X (site, Instagram, anúncios na Biblioteca de Anúncios da Meta); (b) o mercado e o nicho (tamanho, tendências, faixas de preço, sazonalidade, canais); (c) como o cliente ideal decide a compra.
3. **Cite a fonte (link) de cada dado.** Sem fonte, escreva "estimativa". Nunca invente número.
4. Entregue em Markdown, em português simples, com estas seções: Mercado e nicho · Concorrentes (oferta, preço, promessa, forte, fraco) · Brecha de posicionamento · O que confirmar com o cliente.
5. Diga ao Arthur: cole o texto na aba **Estudos** do Guia (estudo "Concorrência" ou "Complemento de mercado e nicho"). É um rascunho: ele revisa antes de usar.

## Regras
- Português simples; o Arthur não é programador.
- Não use dados pessoais de leads. Só informação pública.
