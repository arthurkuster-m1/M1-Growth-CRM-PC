// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FotoDaEmpresa, iniciaisDaEmpresa } from "./FotoDaEmpresa";

describe("FotoDaEmpresa", () => {
  it("iniciais: a 1ª letra das duas primeiras palavras", () => {
    expect(iniciaisDaEmpresa("Rio Modelo")).toBe("RM");
    expect(iniciaisDaEmpresa("Assessoria M1 Digital")).toBe("AM");
    expect(iniciaisDaEmpresa("olho claro")).toBe("OC");
    expect(iniciaisDaEmpresa("  dados  ")).toBe("D");
    expect(iniciaisDaEmpresa("")).toBe("?");
  });

  it("com logo mostra a imagem; sem logo, as iniciais", () => {
    const { rerender } = render(<FotoDaEmpresa nome="Rio Modelo" logoUrl="https://x.test/l.png" />);
    expect(screen.getByRole("img", { name: "Rio Modelo" }).getAttribute("src")).toBe(
      "https://x.test/l.png",
    );
    rerender(<FotoDaEmpresa nome="Rio Modelo" logoUrl={null} />);
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByText("RM")).toBeTruthy();
  });

  it("logo que não carrega cai nas iniciais", () => {
    render(<FotoDaEmpresa nome="Dados Teste" logoUrl="https://x.test/quebrada.png" />);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByText("DT")).toBeTruthy();
  });

  it("classeSemLogo vale só sem logo: a logo continua sobre fundo branco", () => {
    const { container, rerender } = render(
      <FotoDaEmpresa
        nome="Assessoria M1"
        logoUrl="https://x.test/l.png"
        classeSemLogo="bg-white/16 text-deep-foreground"
      />,
    );
    const foto = () => container.querySelector("[data-foto-da-empresa]") as HTMLElement;
    expect(foto().className).toContain("bg-white");
    expect(foto().className).not.toContain("bg-white/16");
    rerender(
      <FotoDaEmpresa
        nome="Assessoria M1"
        logoUrl={null}
        classeSemLogo="bg-white/16 text-deep-foreground"
      />,
    );
    expect(foto().className).toContain("bg-white/16");
    expect(screen.getByText("AM")).toBeTruthy();
  });
});
