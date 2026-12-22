import { describe, expect, it } from "vitest";
import { ehEnderecoDeImagem, ehImagemDeNota, formatarTamanho, formatoDoArquivo, limitarLargura, nomeSeguro, tamanhoReduzido } from "@/lib/anotacoes/midia/regras";

describe("regras de mídia", () => {
  it("reduz o lado maior a 2000 px mantendo a proporção, e nunca aumenta", () => {
    expect(tamanhoReduzido(4000, 3000)).toEqual({ largura: 2000, altura: 1500 });
    expect(tamanhoReduzido(1000, 4000)).toEqual({ largura: 500, altura: 2000 });
    expect(tamanhoReduzido(800, 600)).toEqual({ largura: 800, altura: 600 });
    expect(tamanhoReduzido(0, 10)).toEqual({ largura: 0, altura: 0 });
  });
  it("faz um nome seguro para o caminho", () => {
    expect(nomeSeguro("Relatório Final (1).PDF")).toBe("relatorio-final-1.pdf");
    expect(nomeSeguro("../../etc/passwd")).toBe("passwd");
    expect(nomeSeguro("???")).toBe("arquivo");
    expect(nomeSeguro("foto.JPEG")).toBe("foto.jpeg");
  });
  it("mostra o tamanho em português", () => {
    expect(formatarTamanho(512)).toBe("512 B");
    expect(formatarTamanho(1536)).toBe("1,5 KB");
    expect(formatarTamanho(2.5 * 1024 * 1024)).toBe("2,5 MB");
    expect(formatarTamanho(40 * 1024 * 1024)).toBe("40 MB");
  });
  it("reconhece o formato do arquivo", () => {
    expect(formatoDoArquivo("a.pdf")).toBe("pdf");
    expect(formatoDoArquivo("a.XLSX")).toBe("planilha");
    expect(formatoDoArquivo("a.docx")).toBe("documento");
    expect(formatoDoArquivo("a.zip")).toBe("compactado");
    expect(formatoDoArquivo("sem-extensao", "image/png")).toBe("imagem");
    expect(formatoDoArquivo("a.xyz")).toBe("outro");
  });
  it("só trata como imagem as de foto (SVG fica como arquivo)", () => {
    expect(ehImagemDeNota("image/png")).toBe(true);
    expect(ehImagemDeNota("image/svg+xml")).toBe(false);
    expect(ehImagemDeNota("", "x.jpg")).toBe(true);
    expect(ehImagemDeNota("application/pdf")).toBe(false);
  });
  it("só aceita endereço http(s) para imagem por link", () => {
    expect(ehEnderecoDeImagem("https://x.com/a.png")).toBe(true);
    expect(ehEnderecoDeImagem("javascript:alert(1)")).toBe(false);
    expect(ehEnderecoDeImagem("data:image/png;base64,AAA")).toBe(false);
  });
  it("limita a largura entre 10% e 100%", () => {
    expect(limitarLargura(5)).toBe(10);
    expect(limitarLargura(250)).toBe(100);
    expect(limitarLargura(Number.NaN)).toBe(100);
    expect(limitarLargura(55.4)).toBe(55);
  });
});
