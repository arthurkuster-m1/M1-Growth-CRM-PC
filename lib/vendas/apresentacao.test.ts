import { expect, it } from "vitest";

import {
  arquivosQueSairam,
  lerApresentacao,
  marcarEtapa,
  slideDaEtapa,
  trocarSlides,
} from "./apresentacao";

const arq = (n: number, fim = "webp") =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}-slide-${String(n).padStart(3, "0")}.${fim}`;
const slides = [
  { arquivo: arq(1), etapa: "Abertura" },
  { arquivo: arq(2), etapa: null },
  { arquivo: arq(3), etapa: "Investimento" },
];
const ap = { nome: "Proposta", slides };

it("a etapa leva ao slide em que ela começa; sem ligação, o slide não muda", () => {
  expect(slideDaEtapa(slides, "investimento ")).toBe(2);
  expect(slideDaEtapa(slides, "Fechamento")).toBeNull();
  expect(slideDaEtapa(slides, "")).toBeNull();
});

it("uma etapa começa num slide só", () => {
  expect(marcarEtapa(slides, 1, "Abertura").map((s) => s.etapa)).toEqual([
    null,
    "Abertura",
    "Investimento",
  ]);
  expect(marcarEtapa(slides, 2, null).map((s) => s.etapa)).toEqual(["Abertura", null, null]);
});

it("trocar os slides mantém a ligação pela posição e diz quais arquivos saíram", () => {
  const nova = trocarSlides(ap, "  ", [arq(4), arq(2)]);
  expect(nova).toEqual({
    nome: "Apresentação",
    slides: [
      { arquivo: arq(4), etapa: "Abertura" },
      { arquivo: arq(2), etapa: null },
    ],
  });
  expect(arquivosQueSairam(ap, nova)).toEqual([arq(1), arq(3)]);
  expect(arquivosQueSairam(ap, null)).toHaveLength(3);
  expect(arquivosQueSairam(null, nova)).toEqual([]);
});

it("só entra arquivo que subiu como slide: o de uma anotação não pode ser apagado por aqui", () => {
  expect(lerApresentacao(ap)).toEqual(ap);
  const com = (arquivo: string) => ({ nome: "x", slides: [{ arquivo, etapa: null }] });
  expect(lerApresentacao(com(arq(1, "jpg")))).not.toBeNull();
  for (const ruim of [arq(1, "pdf"), arq(1).replace("slide-001", "contrato"), `../${arq(1)}`])
    expect(lerApresentacao(com(ruim))).toBeNull();
  expect(lerApresentacao({ nome: "x", slides: [] })).toBeNull();
  expect(lerApresentacao(undefined)).toBeNull();
});
