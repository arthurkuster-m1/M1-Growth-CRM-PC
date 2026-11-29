// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FotoDaPessoa, iniciaisDaPessoa } from "./FotoDaPessoa";

describe("FotoDaPessoa", () => {
  it("iniciais do nome, ou do e-mail quando não há nome", () => {
    expect(iniciaisDaPessoa("Arthur Kuster", "a@b.com")).toBe("AK");
    expect(iniciaisDaPessoa("Arthur", "a@b.com")).toBe("A");
    expect(iniciaisDaPessoa(null, "maria.silva@x.com")).toBe("MS");
  });

  it("mostra a foto; se ela não carrega, cai nas iniciais", () => {
    render(<FotoDaPessoa nome="Arthur Kuster" email="a@b.com" fotoUrl="https://x.test/f.jpg" />);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.getByText("AK")).toBeTruthy();
  });
});
