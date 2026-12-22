import { describe, expect, it } from "vitest";

import {
  edicaoDoGanchoSchema,
  edicaoDoPlaybookSchema,
  importacaoSchema,
  importarDasTabelas,
  importarDoTexto,
  pedidoDoPlaybook,
  lerPlaybook,
  novoGanchoSchema,
  numeroDoTexto,
  tabelasDoDocumento,
  totalDaImportacao,
} from "./playbook";
import { lerDocumento } from "@/lib/anotacoes/documento";
import { playbookDeConteudo } from "@/lib/marketing/modelos-conteudo";

const DO_COFRE = `# Playbook
## Linhas editoriais
| Linha | Atributo da marca que prova | Objetivo | Formatos |
|---|:---:|---|---|
| **Bastidores** | Transparência | Aquecer | Vídeo curto, carrossel |
| Provas | Resultado | Atrair, vender | Reels |
| bastidores | repetida | | |

## Ganchos que funcionam
| Gancho | Linha | Resultado | Link |
|---|---|---|---|
| "O erro que custa [valor]" | Provas | 120 mil de alcance | https://instagram.com/p/x |
| Ninguém te conta isto | | | perfil da marca |

::: tabela
Dia | Linha | Formato | Redes
Segunda-feira | Bastidores | Carrossel | Instagram e LinkedIn
Terça | | |
:::

| Indicador | Meta em 24 h | Meta em 7 dias |
|---|---|---|
| Alcance | 1.200 | 12 mil |
| Engajamento | 3,5% | a definir |`;

describe("trazer o Playbook de um texto", () => {
  const lido = importarDoTexto(DO_COFRE);

  it("cada tabela vai para o seu cadastro", () => {
    expect(lido.linhas).toEqual([
      {
        nome: "Bastidores",
        atributo: "Transparência",
        objetivo: "aquecer",
        formatos: ["video_curto", "carrossel"],
        observacao: "",
      },
      expect.objectContaining({ nome: "Provas", objetivo: null, formatos: [] }),
    ]);
    expect(lido.ganchos[0]).toMatchObject({
      texto: "O erro que custa [valor]",
      situacao: "venceu",
      linha: "Provas",
      link: "https://instagram.com/p/x",
    });
    expect(lido.grade).toEqual([
      { dia: 1, linha: "Bastidores", formato: "carrossel", canais: ["instagram", "linkedin"] },
    ]);
    expect(lido.metas).toEqual({
      alcance: { h24: 1200, d7: 12000 },
      engajamento: { h24: 3.5, d7: null },
    });
  });

  it("o que não cabe num campo vira observação, em vez de sumir", () => {
    expect(lido.linhas[1]!.observacao).toBe("Objetivo: Atrair, vender\nFormatos: Reels");
    expect(lido.ganchos[1]!.observacao).toBe("Link: perfil da marca");
  });

  it("passa na validação que grava", () => {
    expect(importacaoSchema.safeParse(lido).success).toBe(true);
  });

  it("sem tabela, cada linha é um gancho, sem marcador nem repetição", () => {
    const { ganchos } = importarDoTexto(
      "# Ganchos\n- Um\n2) Dois\n\n* um\n3 erros que você comete",
    );
    expect(ganchos.map((g) => g.texto)).toEqual(["Um", "Dois", "3 erros que você comete"]);
  });

  it("o modelo antigo em branco não tem nada para trazer", () => {
    let i = 0;
    const antiga = lerDocumento(playbookDeConteudo(() => `b${++i}`));
    expect(tabelasDoDocumento(antiga).length).toBeGreaterThan(0);
    expect(totalDaImportacao(importarDasTabelas(tabelasDoDocumento(antiga)))).toBe(0);
    expect(totalDaImportacao(importarDoTexto("  \n "))).toBe(0);
  });
});

describe("as tabelas de uma página do editor", () => {
  it("a primeira linha dá as colunas, mesmo com a tabela dentro de uma coluna da página", () => {
    const celula = (type: string, text: string) => ({
      type,
      content: [{ type: "paragraph", content: [{ type: "text", text }] }],
    });
    const tabela = {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [celula("tableHeader", "Gancho"), celula("tableHeader", "Tipo")],
        },
        {
          type: "tableRow",
          content: [celula("tableCell", "Você erra nisto"), celula("tableCell", "Erro")],
        },
      ],
    };
    const lidas = tabelasDoDocumento([
      { type: "colunas", content: [{ type: "coluna", content: [tabela] }] },
    ]);
    expect(lidas).toEqual([{ colunas: ["Gancho", "Tipo"], linhas: [["Você erra nisto", "Erro"]] }]);
    expect(importarDasTabelas(lidas).ganchos[0]!.texto).toBe("Você erra nisto");
  });
});

describe("validação", () => {
  it("gancho precisa de texto, link seguro e só os campos conhecidos", () => {
    expect(novoGanchoSchema.safeParse({ texto: "  " }).success).toBe(false);
    expect(edicaoDoGanchoSchema.safeParse({ link: "javascript:alert(1)" }).success).toBe(false);
    expect(edicaoDoGanchoSchema.parse({ link: "" })).toEqual({ link: null });
    expect(edicaoDoGanchoSchema.safeParse({ organization_id: "x" }).success).toBe(false);
    expect(edicaoDoPlaybookSchema.safeParse({}).success).toBe(false);
  });
  it("lê números como se escreve aqui", () => {
    expect(["1.200", "3,5%", "12 mil", "1.5", "muito"].map(numeroDoTexto)).toEqual([
      1200,
      3.5,
      12000,
      null,
      null,
    ]);
  });
  it("dado estragado no banco vira vazio, e o Playbook nasce escondido do cliente", () => {
    expect(lerPlaybook(null).visivel).toBe(false);
    expect(lerPlaybook({ metas: 3, formatos: { sms: {} } })).toMatchObject({
      metas: {},
      formatos: {},
    });
  });
});

describe("pedido do playbook para a IA", () => {
  it("as tabelas do pedido, preenchidas, são todas reconhecidas", () => {
    const linha: Record<string, string> = {
      "| Linha editorial | Atributo": "| Provas | Resultado real | Atrair | Vídeo curto |  |",
      "| Gancho |": "| Você perde venda aqui | Erro comum | Provas |  |",
      "| Formato |": "| Carrossel | Passo a passo | Instagram |",
      "| Dia da semana |": "| Terça | Provas | Vídeo curto | Instagram |",
    };
    const resposta = pedidoDoPlaybook()
      .split("\n")
      .map((l) => {
        const k = Object.keys(linha).find((i) => l.startsWith(i));
        return k ? `${l}\n${linha[k]}` : l;
      })
      .join("\n");
    const lido = importarDoTexto(resposta);
    expect(lido.linhas).toHaveLength(1);
    expect(lido.linhas[0]).toMatchObject({ nome: "Provas", objetivo: "atrair" });
    expect(lido.ganchos).toEqual([expect.objectContaining({ tipo: "erro", linha: "Provas" })]);
    expect(Object.keys(lido.formatos)).toEqual(["carrossel"]);
    expect(lido.grade).toEqual([expect.objectContaining({ dia: 2, linha: "Provas" })]);
  });
});
