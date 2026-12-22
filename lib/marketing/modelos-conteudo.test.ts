import { describe, expect, it } from "vitest";

import { nomeDaFase, textosDoModulo } from "@/components/marketing/textos";
import { blocosSchema } from "./blocos";
import { modeloDaPagina, modeloDoModulo } from "./modelos";
import { COLUNAS_DAS_LINHAS_EDITORIAIS } from "./modelos-conteudo";
import {
  lerChaveDePagina,
  MODULO_DO_PLAYBOOK,
  MODULOS_DA_ESTRATEGIA,
  moduloPorChave,
} from "./modulos";
import { lerTextoDaPagina, textoDaPagina } from "./texto-estruturado";

const chave = MODULO_DO_PLAYBOOK.chave;
const novoIdDe = () => {
  let i = 0;
  return () => `b${++i}`;
};
const t = (s: string) => s;

describe("Playbook de Conteúdo", () => {
  it("é uma página válida, com texto próprio, e fica fora da Estratégia", () => {
    expect(lerChaveDePagina(chave)).toEqual({ modulo: chave, tipo: null });
    expect(moduloPorChave(chave)?.fase).toBe("conteudo");
    expect(MODULOS_DA_ESTRATEGIA.some((m) => m.chave === chave)).toBe(false);
    expect(textosDoModulo(t, chave)?.titulo).toBe("Playbook de Conteúdo");
    expect(nomeDaFase(t, "conteudo")).toBe("Conteúdo");
  });

  it("o modelo tem as cinco seções e passa na validação que grava o rascunho", () => {
    const blocos = modeloDoModulo(chave, novoIdDe());
    expect(blocosSchema.safeParse(blocos).success).toBe(true);
    expect(blocos.flatMap((b) => (b.tipo === "titulo" ? [b.texto] : []))).toEqual([
      "Linhas editoriais",
      "Formatos",
      "Ganchos que funcionam",
      "Grade da semana",
      "Indicadores",
    ]);
    const primeira = blocos.find((b) => b.tipo === "tabela");
    expect(primeira?.tipo === "tabela" && primeira.colunas).toEqual(COLUNAS_DAS_LINHAS_EDITORIAIS);
    expect(modeloDaPagina(chave)?.chave).toBe(chave);
  });

  it("sai como texto e volta pelo Importar de texto sem perder nada", () => {
    const blocos = modeloDoModulo(chave, novoIdDe());
    const { texto, ignorados } = textoDaPagina(blocos);
    expect(ignorados).toBe(0);
    const volta = lerTextoDaPagina(texto, novoIdDe());
    expect(volta.problemas).toEqual([]);
    expect(volta.blocos).toMatchObject(blocos.map(({ id: _id, ...b }) => b));
  });
});
