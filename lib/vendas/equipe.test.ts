import { describe, expect, it } from "vitest";

import { painelDaEquipe, type TreinoDaPessoa } from "./equipe";
import { licaoPorId } from "./metodos";
import { SITUACOES, itemDaSituacao, opcoesDoMomento, resultadoDaSituacao } from "./situacoes";
import { escolherRodada, resumoDoTreino, sorteador } from "./treino";

describe("situações", () => {
  it("cada uma tem texto em tudo, uma certa por decisão e uma lição que existe", () => {
    expect(new Set(SITUACOES.map((s) => s.id)).size).toBe(SITUACOES.length);
    for (const s of SITUACOES) {
      expect(licaoPorId(s.licao), s.id).toBeDefined();
      expect(JSON.stringify(s), s.id).not.toMatch(/—|""/);
      expect(s.momentos).toHaveLength(3);
      for (const m of s.momentos) {
        const opcoes = opcoesDoMomento(m, 7);
        expect(opcoes.filter((o) => o.certa)).toHaveLength(1);
        expect(new Set(opcoes.map((o) => o.texto)).size).toBe(3);
        // Ou todas têm reação (o cliente responde), ou nenhuma (decisão de método).
        expect(new Set(opcoes.map((o) => Boolean(o.reacao))).size, m.pergunta).toBe(1);
      }
      // A conversa termina com o cliente falando, senão não há desfecho para contar.
      expect(s.momentos[2].certa.reacao, s.id).toBeTruthy();
    }
  });

  it("três certas = sabia; duas = quase; menos = não sabia; e a errada volta antes", () => {
    expect([3, 2, 1, 0].map(resultadoDaSituacao)).toEqual([2, 1, 0, 0]);
    const chaves = SITUACOES.map((s) => ({ chave: itemDaSituacao(s.id) }));
    const errada = chaves[4]!.chave;
    const em = "2026-12-30T12:00:00-03:00";
    const [vez] = escolherRodada(
      chaves,
      [{ jogo: "situacoes", item: errada, tipo: null, resultado: 0, em }],
      Date.parse(em),
      sorteador(3),
      1,
    );
    expect(vez!.chave).toBe(errada);
    expect(
      resumoDoTreino(
        [{ jogo: "situacoes", item: errada, tipo: null, resultado: 2, em }],
        Date.parse(em),
      ),
    ).toMatchObject({ hoje: 1, acerto: 100, treinarMais: null });
  });
});

describe("painel da equipe", () => {
  const HOJE = "2026-12-30";
  const t = (
    user_id: string,
    ha: number,
    resultado: 0 | 1 | 2,
    extra: Partial<TreinoDaPessoa> = {},
  ): TreinoDaPessoa => ({
    user_id,
    jogo: "cartoes",
    item: "base:esta-caro",
    tipo: "preco",
    resultado,
    em: new Date(Date.parse(`${HOJE}T12:00:00Z`) - ha * 86_400_000).toISOString(),
    ...extra,
  });
  const vezes = (n: number, x: TreinoDaPessoa) => Array.from({ length: n }, () => x);
  const montar = (treinos: TreinoDaPessoa[], feitas: { user_id: string; item: string }[] = []) =>
    painelDaEquipe({
      membros: [
        { user_id: "ana", nome: "Ana", vendedor: true },
        { user_id: "bia", nome: "Bia", vendedor: true },
        { user_id: "dono", nome: "Dono", vendedor: false },
      ],
      treinos,
      feitas,
      objecoes: new Map([["base:esta-caro", "Está caro."]]),
      hoje: HOJE,
      diaDe: (iso) => iso.slice(0, 10),
    });

  it("vendedor que não treinou aparece no fim; dono sem treino e quem saiu não aparecem", () => {
    const p = montar([t("bia", 0, 2), t("saiu", 0, 0)]);
    expect(p.pessoas.map((x) => x.nome)).toEqual(["Bia", "Ana"]);
    expect(p.pessoas[1]).toMatchObject({ parado: null, acerto: null, respostas: 0 });
    expect(p).toMatchObject({ naSemana: 1, acerto: 100 });
    expect(montar([t("dono", 8, 2)]).pessoas.map((x) => x.nome)).toEqual(["Dono", "Ana", "Bia"]);
    expect(montar([t("dono", 8, 2)]).naSemana).toBe(0);
  });

  it("a evolução compara com os 30 dias de antes, e só com respostas bastantes", () => {
    const antes = [...vezes(3, t("ana", 40, 0)), ...vezes(3, t("ana", 40, 2))];
    const agora = [...vezes(8, t("ana", 2, 2)), ...vezes(2, t("ana", 3, 0))];
    const [ana] = montar([...antes, ...agora]).pessoas;
    expect(ana).toMatchObject({ dias: 2, respostas: 10, acerto: 80, evolucao: 30, parado: 2 });
    expect(montar([...antes.slice(0, 2), ...agora]).pessoas[0]!.evolucao).toBeNull();
  });

  it("aponta o tipo fraco e as mais erradas; “quase” não é erro; decorar o roteiro não dá nota", () => {
    const p = montar(
      [
        ...vezes(2, t("ana", 1, 0)),
        t("ana", 1, 1),
        t("ana", 1, 2, { jogo: "roteiro", item: "roteiro:x", tipo: null }),
      ],
      [
        { user_id: "ana", item: "licao:a" },
        { user_id: "ana", item: "licao:a" },
        { user_id: "ana", item: "licao:b" },
      ],
    );
    expect(p.pessoas[0]).toMatchObject({ acerto: 0, fraco: "preco", licoes: 2, respostas: 4 });
    expect(p.maisErradas).toEqual([{ objecao: "Está caro.", erros: 2, respostas: 3 }]);
    expect(p.porTipo).toEqual([{ tipo: "preco", acerto: 0, respostas: 3 }]);
  });
});
