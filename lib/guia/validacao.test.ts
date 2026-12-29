import { describe, expect, it } from "vitest";

import { limparResposta, perguntaPorId } from "./onboarding";
import {
  comConversa,
  comRodadaNova,
  limparValidacao,
  objecaoQueSeRepete,
  resumoDaRodada,
  resumoDasRodadas,
  semConversa,
  validacaoEmMarkdown,
  VAZIA,
  vereditoDaRodada,
  type ConversaDeValidacao,
  type Validacao,
} from "./validacao";

type Nova = Omit<ConversaDeValidacao, "id" | "rodada">;
const conversa = (c: Partial<Nova> = {}): Nova => ({
  em: "2026-12-29",
  nome: "Bruna",
  temProblema: true,
  resposta: "nao",
  ...c,
});
const com = (v: Validacao, ...cs: Array<Partial<Nova>>) =>
  cs.reduce<Validacao>((x, c) => comConversa(x, conversa(c)), v);
const vezes = (n: number, c: Partial<Nova>) => Array.from({ length: n }, () => c);

describe("conversas de validação", () => {
  it("quem não tem o problema fica registrado, mas não entra na conta nem avalia a oferta", () => {
    const v = limparValidacao(com(VAZIA, { temProblema: false, resposta: "nao" }, {}))!;
    expect(v.conversas[0]).not.toHaveProperty("resposta");
    expect(resumoDaRodada(v)).toMatchObject({ contam: 1, semProblema: 1, compraram: 0 });
  });

  it("'quer pensar' não conta como venda", () => {
    const v = com(VAZIA, ...vezes(10, { resposta: "pensar" }));
    expect(resumoDaRodada(v)).toMatchObject({ pensando: 10, compraram: 0 });
    expect(vereditoDaRodada(v).tipo).toBe("voltar");
  });

  it("o veredito: em andamento, ajustar com a objeção que se repete, e aprovada antes das 10", () => {
    const seis = com(VAZIA, { resposta: "comprou" }, ...vezes(5, { objecao: "preco" }));
    expect(vereditoDaRodada(seis)).toMatchObject({
      tipo: "andamento",
      titulo: "Faltam 4 conversas",
    });
    const dez = com(seis, ...vezes(4, { objecao: "tempo" }));
    expect(vereditoDaRodada(dez).tipo).toBe("ajustar");
    expect(vereditoDaRodada(dez).texto).toContain('"preço"');
    expect(vereditoDaRodada(com(seis, ...vezes(2, { resposta: "comprou" }))).tipo).toBe("aprovada");
  });

  it("com empate, o app não escolhe uma objeção", () => {
    const v = com(VAZIA, ...vezes(2, { objecao: "preco" }), ...vezes(2, { objecao: "tempo" }));
    expect(objecaoQueSeRepete(resumoDaRodada(v))).toBeNull();
  });

  it("a regra da pessoa vale, e vendas acima das conversas não valem", () => {
    const v = { ...com(VAZIA, { resposta: "comprou" }), regra: { conversas: 5, vendas: 1 } };
    expect(vereditoDaRodada(v).tipo).toBe("aprovada");
    expect(limparValidacao({ ...v, regra: { conversas: 2, vendas: 3 } })).toBeNull();
  });

  it("rodada nova zera a contagem e guarda a anterior; editar não muda a conversa de rodada", () => {
    const antes = com(VAZIA, { objecao: "preco" });
    const v = com(comRodadaNova(antes, "garantia de 7 dias"), { resposta: "comprou" });
    expect(resumoDasRodadas(v)).toMatchObject([
      { rodada: 1, contam: 1, compraram: 0, mudou: null },
      { rodada: 2, contam: 1, compraram: 1, mudou: "garantia de 7 dias" },
    ]);
    const editada = comConversa(v, { ...conversa({ resposta: "comprou" }), id: "c1" });
    expect(editada.conversas[0]).toMatchObject({ id: "c1", rodada: 1, resposta: "comprou" });
    expect(comConversa(semConversa(v, "c1"), conversa()).conversas.map((c) => c.id)).toEqual([
      "c2",
      "c3",
    ]);
  });

  it("o banco só recebe o que vale", () => {
    const p = perguntaPorId("K39")!;
    const v = com(VAZIA, { frase: "  Demoro a responder ", objecao: "preco" });
    expect(limparResposta(p, { valor: v })).toMatchObject({
      valor: { conversas: [{ id: "c1", frase: "Demoro a responder" }] },
    });
    expect(limparResposta(p, { valor: VAZIA })).toBeNull();
    const [c] = v.conversas;
    expect(limparResposta(p, { valor: { conversas: [{ ...c, rodada: 2 }] } })).toBeNull();
    expect(limparResposta(p, { valor: { conversas: [c, c] } })).toBeNull();
    expect(limparResposta(p, { valor: { conversas: [{ ...c, objecao: "xis" }] } })).toBeNull();
  });

  it("o dossiê leva as frases e as objeções, sem nome, telefone nem e-mail", () => {
    const md = validacaoEmMarkdown(
      com(VAZIA, {
        nome: "Bruna Reis",
        frase: "Eu, Bruna, perco cliente. Me liga no (11) 98888-7777 ou bruna@exemplo.com",
        objecao: "preco",
        objecaoFrase: "O caixa está apertado",
        precoCents: 150000,
      }),
      10,
    )!;
    expect(md).toContain("perco cliente");
    expect(md).toContain('Preço: "O caixa está apertado"');
    expect(md).toMatch(/Preço oferecido:\*\* R\$\s1\.500,00/);
    expect(md).not.toMatch(/Bruna|98888|exemplo\.com/i);
    expect(validacaoEmMarkdown(VAZIA, 10)).toBeNull();
  });
});
