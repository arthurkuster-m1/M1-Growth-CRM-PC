import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { ValorConta, ValorInput } from "@/components/financas/kit";
import { CampoDeMoeda } from "./CampoDeMoeda";

afterEach(cleanup);
const visto = () => (screen.getByRole("textbox") as HTMLInputElement).value.replace(/\u00a0/g, " ");

function ComTexto({ inicial = "" }: { inicial?: string }) {
  const [v, setV] = useState(inicial);
  return <CampoDeMoeda valor={v} aoMudar={setV} ariaLabel="Preço" />;
}
function ComCentavos({ Campo }: { Campo: typeof ValorInput }) {
  const [v, setV] = useState(0);
  return (
    <>
      <Campo value={v} onChange={setV} permitirNegativo />
      <output>{v}</output>
      <button onClick={() => setV(0)}>zerar</button>
    </>
  );
}

describe("campo de dinheiro", () => {
  it("formata a cada tecla", async () => {
    render(<ComTexto />);
    const campo = screen.getByRole("textbox");
    await userEvent.type(campo, "1");
    expect(visto()).toBe("R$ 1,00");
    await userEvent.type(campo, "000", { initialSelectionStart: 4 });
    expect(visto()).toBe("R$ 1.000,00");
    await userEvent.type(campo, "{Backspace}{Backspace}");
    expect(visto()).toBe("R$ 10,00");
    await userEvent.clear(campo);
    expect(visto()).toBe("");
  });
  it("mostra formatado o valor que já existia e troca tudo ao selecionar", async () => {
    render(<ComTexto inicial="1500,5" />);
    expect(visto()).toBe("R$ 1.500,50");
    const campo = screen.getByRole("textbox") as HTMLInputElement;
    await userEvent.tripleClick(campo);
    await userEvent.keyboard("249,9");
    expect(visto()).toBe("R$ 249,90");
    fireEvent.change(campo, { target: { value: "2000,00" } });
    expect(visto()).toBe("R$ 2.000,00");
  });
  it("Finanças: guarda centavos, aceita negativo e zera por fora", async () => {
    render(<ComCentavos Campo={ValorInput} />);
    await userEvent.type(screen.getByRole("textbox"), "-1250,75");
    expect(visto()).toBe("-R$ 1.250,75");
    expect(screen.getByRole("status").textContent).toBe("-125075");
    await userEvent.click(screen.getByText("zerar"));
    expect(visto()).toBe("");
  });
  it("Finanças: a conta dentro do campo continua valendo", async () => {
    render(<ComCentavos Campo={ValorConta} />);
    await userEvent.type(screen.getByRole("textbox"), "100+50");
    expect(visto()).toBe("R$ 50,00");
    expect(screen.getByRole("status").textContent).toBe("15000");
    await userEvent.type(screen.getByRole("textbox"), "-20,5{Enter}");
    expect(visto()).toBe("R$ 129,50");
    expect(screen.getByRole("status").textContent).toBe("12950");
  });
});
