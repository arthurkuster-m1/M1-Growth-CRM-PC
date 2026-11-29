import { describe, expect, it } from "vitest";

import { caminhoDaFotoNaUrl, caminhoNovoDaFoto, prefixoDaFotoDoUsuario } from "./foto";

const BASE = "https://supabase.exemplo.com.br";
const EU = "11111111-1111-4111-8111-111111111111";
const OUTRA = "22222222-2222-4222-8222-222222222222";

describe("foto de perfil", () => {
  it("o caminho novo fica na pasta da própria pessoa e é reconhecido de volta", () => {
    const caminho = caminhoNovoDaFoto(EU, "jpg");
    expect(caminho.startsWith(prefixoDaFotoDoUsuario(EU))).toBe(true);
    const url = `${BASE}/storage/v1/object/public/brand-logos/${caminho}`;
    expect(caminhoDaFotoNaUrl(url, EU, BASE)).toBe(caminho);
    expect(caminhoDaFotoNaUrl(url, EU, `${BASE}/`)).toBe(caminho);
  });

  it("não reconhece foto de outra pessoa, de outro site, nem caminho fora da pasta", () => {
    const meu = caminhoNovoDaFoto(EU, "png");
    const url = `${BASE}/storage/v1/object/public/brand-logos/${meu}`;
    expect(caminhoDaFotoNaUrl(url, OUTRA, BASE)).toBeNull();
    expect(caminhoDaFotoNaUrl(url.replace(BASE, "https://outro.site"), EU, BASE)).toBeNull();
    expect(
      caminhoDaFotoNaUrl(`${BASE}/storage/v1/object/public/brand-logos/platform/abc.png`, EU, BASE),
    ).toBeNull();
    expect(
      caminhoDaFotoNaUrl(
        `${BASE}/storage/v1/object/public/brand-logos/usuarios/${EU}/../platform/x.png`,
        EU,
        BASE,
      ),
    ).toBeNull();
    expect(caminhoDaFotoNaUrl(null, EU, BASE)).toBeNull();
    expect(caminhoDaFotoNaUrl(url, EU, "")).toBeNull();
  });
});
