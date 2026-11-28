import { describe, expect, it } from "vitest";

import { itemDaTrilhaExiste } from "./trilha";
import { mesclarRespostas, respostasDoBanco } from "./trilha-guardado";

describe("respostas que vêm do banco", () => {
  it("descarta pergunta que não existe mais e valor que não vale", () => {
    const r = respostasDoBanco({
      A1: { valor: "Aurora", por: "agencia" },
      Z99: { valor: "fantasma" },
      C2: { valor: "padaria" },
      E3: { naoSei: true },
    });
    expect(r).toEqual({ A1: { valor: "Aurora", por: "agencia" }, E3: { naoSei: true } });
  });

  it("lixo vira mapa vazio", () => {
    expect(respostasDoBanco(null)).toEqual({});
    expect(respostasDoBanco([1, 2])).toEqual({});
    expect(respostasDoBanco("x")).toEqual({});
  });
});

describe("juntar respostas novas às atuais", () => {
  const atuais = { A1: { valor: "Aurora" }, C2: { valor: "clinica" } };

  it("soma e substitui sem perder o que já estava", () => {
    const m = mesclarRespostas(atuais, {
      A1: { valor: "Aurora Odonto" },
      C3: { valor: "crescendo" },
    });
    expect(m).toMatchObject({ ok: true });
    if (m.ok) {
      expect(m.respostas).toEqual({
        A1: { valor: "Aurora Odonto" },
        C2: { valor: "clinica" },
        C3: { valor: "crescendo" },
      });
      expect(m.ids.sort()).toEqual(["A1", "C3"]);
    }
  });

  it("null apaga a resposta", () => {
    const m = mesclarRespostas(atuais, { C2: null });
    expect(m.ok && m.respostas).toEqual({ A1: { valor: "Aurora" } });
  });

  it("ou grava tudo ou nada: uma inválida segura o lote inteiro", () => {
    const m = mesclarRespostas(atuais, {
      A1: { valor: "ok" },
      C2: { valor: "padaria" },
      Z1: { valor: "x" },
    });
    expect(m).toEqual({ ok: false, invalidas: ["C2", "Z1"] });
  });

  it("não aceita 'Não sei' numa obrigatória", () => {
    expect(mesclarRespostas({}, { D1: { naoSei: true } })).toEqual({
      ok: false,
      invalidas: ["D1"],
    });
  });
});

describe("itens da trilha", () => {
  it("reconhece ação e configuração que existem, e só elas", () => {
    expect(itemDaTrilhaExiste("F1.ON.01")).toBe(true);
    expect(itemDaTrilhaExiste("F1.ON.01.c1")).toBe(true);
    expect(itemDaTrilhaExiste("F1.ON.01.c99")).toBe(false);
    expect(itemDaTrilhaExiste("F9.XX.01")).toBe(false);
  });
});
