import { describe, expect, it } from "vitest";

import { nosDosBlocos } from "@/lib/anotacoes/converter-blocos";
import { lerDocumento, type Documento } from "@/lib/anotacoes/documento";
import { blocoEmBranco, type Bloco } from "@/lib/marketing/blocos";
import type { Oferta } from "@/lib/marketing/oferta";

import {
  arquivosDoDocumento,
  lerPublicado,
  mudarOfertas,
  ofertaDoDocumento,
} from "./blocos-no-documento";

const FOTO = "0b5f2a3e-6c1d-4f7a-9d2e-123456789abc.png";
const oferta = {
  ...(blocoEmBranco("oferta", "o") as Oferta),
  resumo: "Assessoria",
  imagens: [FOTO],
};
const textosDoTeste = (d: Documento): string[] =>
  d.flatMap((n) => [...(n.text ? [n.text] : []), ...textosDoTeste(n.content ?? [])]);
const texto: Bloco = { id: "x", tipo: "texto", texto: "Oi" };
const emColuna: Documento = nosDosBlocos([
  { ...texto, linha: "l" },
  { ...oferta, linha: "l" },
]);

describe("a oferta dentro do documento", () => {
  it("é achada em página antiga, em página nova e dentro de uma coluna", () => {
    expect(ofertaDoDocumento(lerDocumento([texto, oferta]))?.resumo).toBe("Assessoria");
    expect(emColuna[0]!.type).toBe("colunas");
    expect(ofertaDoDocumento(emColuna)?.resumo).toBe("Assessoria");
    expect(ofertaDoDocumento(nosDosBlocos([texto]))).toBeNull();
  });
  it("muda só a oferta, e o resto da página fica igual", () => {
    const nova = mudarOfertas(emColuna, (o) => ({ ...o, carroChefe: true }))!;
    expect(ofertaDoDocumento(nova)?.carroChefe).toBe(true);
    expect(textosDoTeste(nova)).toEqual(textosDoTeste(emColuna));
    expect(ofertaDoDocumento(emColuna)?.carroChefe).toBe(false);
    expect(mudarOfertas(nosDosBlocos([texto]), (o) => o)).toBeNull();
  });
});

it("acha todos os arquivos da página, em qualquer bloco", () => {
  const anexo = "0b5f2a3e-6c1d-4f7a-9d2e-123456789abc-contrato.pdf";
  expect(
    arquivosDoDocumento([
      ...emColuna,
      { type: "details", content: [{ type: "arquivo", attrs: { path: anexo } }] },
      { type: "imagem", attrs: { path: "", url: "https://x.com/a.png" } },
    ]),
  ).toEqual([FOTO, anexo]);
});

it("o publicado nunca leva a anotação interna, nem no formato antigo", () => {
  const antigo = [{ id: "a", tipo: "destaque", tom: "anotacao", texto: "SEGREDO" }, texto];
  expect(JSON.stringify(lerPublicado(antigo))).not.toContain("SEGREDO");
  expect(lerPublicado(antigo)).toHaveLength(1);
});
