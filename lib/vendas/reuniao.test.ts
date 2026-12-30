import { expect, it } from "vitest";

import { blocosDoModelo, padraoDoModelo } from "@/lib/agenda/modelos-de-atendimento";
import { juntarDitado } from "@/lib/voz/ditado";

import {
  comNome,
  enderecoDaChamada,
  etapasDaReuniao,
  lerAndamento,
  tecnicasDaEtapa,
} from "./reuniao";
import { ROTEIRO_PRONTO } from "./roteiro";
import { TECNICAS } from "./tecnicas";

const padrao = padraoDoModelo("vendas");
const p = (text: string) => ({ type: "paragraph", content: [{ type: "text", text }] });
const h = (text: string) => ({ ...p(text), type: "heading", attrs: { level: 2 } });

it("sem roteiro da empresa, vale o pronto; as dicas nunca aparecem como fala", () => {
  expect(etapasDaReuniao(null, padrao)).toBe(ROTEIRO_PRONTO);
  expect(etapasDaReuniao(blocosDoModelo(padrao), padrao)).toBe(ROTEIRO_PRONTO);
  const comNota = [...blocosDoModelo(padrao).slice(0, 2), p("Perguntar da filha")];
  expect(etapasDaReuniao(comNota, padrao)).toEqual([
    { titulo: "Abertura", falas: [...ROTEIRO_PRONTO[0]!.falas, "Perguntar da filha"] },
  ]);
});

it("o roteiro da empresa vale mais que o pronto, e o adaptado na reunião mais que os dois", () => {
  const daEmpresa = { ...padrao, blocos_do_modelo: [h("Abertura"), p("Bom dia!")] };
  expect(etapasDaReuniao(null, daEmpresa)).toEqual([{ titulo: "Abertura", falas: ["Bom dia!"] }]);
  expect(etapasDaReuniao([h("Preço"), p("São mil.")], daEmpresa)).toEqual([
    { titulo: "Preço", falas: ["São mil."] },
  ]);
});

it("cada etapa do roteiro pronto traz técnicas da hora certa", () => {
  const momentos = (t: string) => [...new Set(tecnicasDaEtapa(TECNICAS, t).map((x) => x.momento))];
  expect(momentos("Abertura")).toEqual(["abrir"]);
  expect(momentos("2. Diagnóstico")).toEqual(["descobrir"]);
  expect(momentos("Resumo")).toEqual(["apresentar"]);
  expect(momentos("Solução")).toEqual(["apresentar"]);
  expect(momentos("Preço e condições")).toEqual(["preco"]);
  expect(momentos("Objeções")).toEqual(["objecao"]);
  expect(momentos("Fechamento")).toEqual(["fechar"]);
  expect(momentos("Café")).toEqual([]);
});

it("põe o primeiro nome na fala e acha o link colado no local", () => {
  expect(comNome("Oi, [nome]! São [valor].", "Ana Souza")).toBe("Oi, Ana! São [valor].");
  expect(comNome("Oi, [nome]!", null)).toBe("Oi, [nome]!");
  expect(enderecoDaChamada("Zoom: https://zoom.us/j/1 senha 2")).toBe("https://zoom.us/j/1");
  expect(enderecoDaChamada("Rua A, 10")).toBeNull();
});

it("continua de onde parou, só na mesma reunião", () => {
  const agora = 1_800_000_000_000;
  const g = (etapa: unknown, inicio: unknown) => JSON.stringify({ etapa, inicio });
  expect(lerAndamento(g(2, agora - 1000), 9, agora)).toEqual({
    etapa: 2,
    inicio: agora - 1000,
    slide: 0,
  });
  expect(lerAndamento(g(8, agora - 1000), 3, agora)?.etapa).toBe(2);
  expect(lerAndamento(g(2, agora - 13 * 3_600_000), 9, agora)).toBeNull();
  for (const ruim of [null, "{", "1", g("x", agora)])
    expect(lerAndamento(ruim, 9, agora)).toBeNull();
});

it("ditado: junta os pedaços, sem repetir os que o Android reenvia inteiros", () => {
  expect(juntarDitado("Oi.", ["então", " então você", "então você disse"], 100)).toBe(
    "Oi. então você disse",
  );
  expect(juntarDitado("", ["achei caro", " vou pensar"], 100)).toBe("achei caro vou pensar");
  expect(juntarDitado("a".repeat(50), ["o fim importa"], 13)).toBe("o fim importa");
});
