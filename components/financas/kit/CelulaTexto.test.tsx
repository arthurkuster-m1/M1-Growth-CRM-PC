import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import type { CellProps } from "react-datasheet-grid";

import { CelulaTexto } from "./CelulaTexto";

type Props = CellProps<string | null | undefined, { valor?: boolean }>;

function Celula({ focus }: { focus: boolean }) {
  const [v, setV] = useState<string | null | undefined>(null);
  const props = { focus, active: true, rowData: v, setRowData: setV, columnData: { valor: true } };
  return (
    <>
      <CelulaTexto {...(props as unknown as Props)} />
      <output>{v}</output>
    </>
  );
}
const digitar = async (teclas: string) => {
  render(<Celula focus />);
  await userEvent.type(screen.getByRole("textbox"), teclas);
  return screen.getByRole("status").textContent;
};
afterEach(cleanup);

describe("valor na tabela em massa", () => {
  it("escreve os reais e o ,00 vem sozinho; a vírgula leva aos centavos", async () => {
    expect(await digitar("1000")).toBe("1.000,00");
    cleanup();
    expect(await digitar("121,8")).toBe("121,80");
  });
  it("negativo e conta", async () => {
    expect(await digitar("-61,78")).toBe("-61,78");
    cleanup();
    expect(await digitar("=16+105,80")).toBe("=16+105,80");
  });
});
