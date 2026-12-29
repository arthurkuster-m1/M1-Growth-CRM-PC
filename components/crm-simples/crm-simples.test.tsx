import { act, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TipoDeCrm } from "@/components/admin/tenants/TipoDeCrm";
import { OlhoDosPaineis } from "@/components/clientes/OlhoDosPaineis";
import { telefoneNaTela } from "@/components/crm-simples/pecas";
import { usePaineisDoCrm } from "@/hooks/crm/usePaineisDoCrm";
import { MODELO_PADRAO } from "@/lib/crm/modelo";

describe("Tipo de CRM (admin master)", () => {
  it("escolhe o simples, desliga um recurso e salva de uma vez", () => {
    const salvar = vi.fn();
    render(<TipoDeCrm valor={MODELO_PADRAO} onSalvar={salvar} />);
    expect(screen.queryByRole("switch", { name: "Clientes sumidos" })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: /Simples/ }));
    fireEvent.click(screen.getByRole("switch", { name: "Importar planilha" }));
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "30" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar tipo de CRM" }));
    expect(salvar).toHaveBeenCalledWith(
      {
        tipo: "simples",
        recursos: { ...MODELO_PADRAO.recursos, importar: false },
        dias_para_sumido: 30,
        lista_unica: false,
      },
      MODELO_PADRAO,
    );
  });

  it("não deixa salvar um prazo fora da faixa", () => {
    render(<TipoDeCrm valor={{ ...MODELO_PADRAO, tipo: "simples" }} onSalvar={vi.fn()} />);
    fireEvent.change(screen.getByRole("spinbutton"), { target: { value: "2" } });
    const botao = screen.getByRole("button", { name: "Salvar tipo de CRM" });
    expect((botao as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("o olho dos painéis", () => {
  beforeEach(() => window.localStorage.clear());

  it("lembra a escolha de cada tela separadamente", () => {
    const op = renderHook(() => usePaineisDoCrm("oportunidades"));
    const cl = renderHook(() => usePaineisDoCrm("clientes"));
    expect(op.result.current.visiveis).toBe(true);
    act(() => op.result.current.alternar());
    expect(op.result.current.visiveis).toBe(false);
    expect(cl.result.current.visiveis).toBe(true);
    expect(renderHook(() => usePaineisDoCrm("oportunidades")).result.current.visiveis).toBe(false);
    act(() => op.result.current.alternar());
    expect(op.result.current.visiveis).toBe(true);
  });

  it("diz o que o clique vai fazer", () => {
    const { rerender } = render(<OlhoDosPaineis visiveis aoAlternar={() => undefined} />);
    expect(screen.getByRole("button", { name: "Esconder números e funis" })).toBeTruthy();
    rerender(<OlhoDosPaineis visiveis={false} aoAlternar={() => undefined} />);
    expect(screen.getByRole("button", { name: "Mostrar números e funis" })).toBeTruthy();
  });
});

it("telefone do Brasil sem o +55; de fora, com o código do país", () => {
  expect(telefoneNaTela("+5511988880001")).toBe("(11) 98888-0001");
  expect(telefoneNaTela("+351912345678")).toContain("+351");
});
