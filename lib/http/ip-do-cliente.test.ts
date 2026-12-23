import { describe, expect, it } from "vitest";

import { ipDoCliente } from "./ip-do-cliente";
import { contemOTermo } from "./termo-de-busca";

describe("ipDoCliente", () => {
  it("prefere o que o Nginx escreveu a qualquer coisa que o cliente mande", () => {
    const h = new Headers({
      "x-forwarded-for": "1.1.1.1, 203.0.113.9",
      "x-real-ip": "203.0.113.9",
    });
    expect(ipDoCliente(h)).toBe("203.0.113.9");
  });
  it("sem x-real-ip, usa o último salto, nunca o primeiro (que é forjável)", () => {
    expect(ipDoCliente(new Headers({ "x-forwarded-for": "1.1.1.1, 203.0.113.9" }))).toBe(
      "203.0.113.9",
    );
    expect(ipDoCliente(new Headers())).toBeNull();
  });
});

describe("contemOTermo", () => {
  it("o texto da busca não vira condição da consulta", () => {
    expect(contemOTermo('a%,id.not.is.null)"\\')).toBe('"%a%,id.not.is.null)%"');
    expect(contemOTermo("  Clínica São João ")).toBe('"%Clínica São João%"');
  });
});
