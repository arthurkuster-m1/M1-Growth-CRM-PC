// @vitest-environment jsdom
/**
 * O TECLADO da tabela: a seta anda pelas células, Enter edita, Enter de novo salva e volta à seleção.
 * O que quebrava: fechado o editor, o teclado ficava solto na página e a seta rolava a tela.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/motor/useCelular", () => ({ useCelular: () => false }));
vi.mock("@/hooks/i18n/useT", () => ({ useT: () => (s: string) => s }));

import { CelulaDeTexto } from "./CelulaDeTexto";
import { SeletorDeOpcao } from "./SeletorDeOpcao";
import { TabelaDoMotor, type ColunaDoMotor } from "./TabelaDoMotor";

type Linha = { id: string; nome: string; etapa?: string };
const linhas: Linha[] = [
  { id: "1", nome: "Ana", etapa: "b" },
  { id: "2", nome: "Beto" },
  { id: "3", nome: "Caio", etapa: "a" },
];
const etapas = [
  { id: "a", rotulo: "Novo", cor: "gray" as const },
  { id: "b", rotulo: "Contato", cor: "gray" as const },
  { id: "c", rotulo: "Proposta", cor: "gray" as const },
];

function montar(grupos?: { chave: string; titulo: string; linhas: Linha[] }[]) {
  const salvar = vi.fn();
  const escolher = vi.fn();
  const colunas: ColunaDoMotor<Linha>[] = [
    {
      id: "nome",
      titulo: "Nome",
      largura: 200,
      celula: (l) => (
        <CelulaDeTexto
          valor={l.nome}
          rotulo={`Nome ${l.id}`}
          podeEditar
          aoSalvar={(v) => salvar(l.id, v)}
        />
      ),
    },
    {
      id: "etapa",
      titulo: "Etapa",
      largura: 200,
      celula: (l) => (
        <SeletorDeOpcao
          opcoes={etapas}
          valorId={l.etapa}
          podeEditar
          rotulo={`Etapa ${l.id}`}
          aoEscolher={(v) => escolher(l.id, v)}
        >
          {l.etapa ?? "—"}
        </SeletorDeOpcao>
      ),
    },
  ];
  render(
    <>
      <p>fora da tabela</p>
      <TabelaDoMotor<Linha>
        planilha
        linhas={linhas}
        grupos={grupos}
        idDe={(l) => l.id}
        colunas={colunas}
        aoReordenar={() => undefined}
        podeReordenar={false}
        rotuloDaTabela="Leads"
      />
    </>,
  );
  return { salvar, escolher };
}

const celula = (l: number, c: number) =>
  document.querySelector<HTMLElement>(`[data-pl="${l}"][data-pc="${c}"]`)!;
const escolhida = () => {
  const el = document.querySelector<HTMLElement>("[data-pl][aria-selected='true']");
  return el ? `${el.dataset.pl},${el.dataset.pc}` : null;
};
/** Escolhe a célula sem abrir o editor (clique no espaço dela, não no botão). */
const marcar = (l: number, c: number) => fireEvent.mouseDown(celula(l, c), { button: 0 });

afterEach(cleanup);

describe("TabelaDoMotor — teclado", () => {
  it("Enter edita, Enter salva e a seta segue da mesma célula", async () => {
    const { salvar } = montar();
    marcar(0, 0);
    await userEvent.keyboard("{Enter}");
    const campo = screen.getByRole("textbox", { name: "Nome 1" });
    expect(document.activeElement).toBe(campo);
    await userEvent.keyboard("Ana Maria{Enter}");
    expect(salvar).toHaveBeenCalledWith("1", "Ana Maria");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(escolhida()).toBe("0,0");
    await userEvent.keyboard("{ArrowDown}");
    expect(escolhida()).toBe("1,0");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByRole("textbox", { name: "Nome 2" })).toBeTruthy();
  });

  it("com o clique do mouse também: fechado o editor, a seta anda e não rola a tela", async () => {
    montar();
    await userEvent.click(screen.getByRole("button", { name: "Nome 2" }));
    await userEvent.keyboard("{Escape}");
    act(() => (document.activeElement as HTMLElement | null)?.blur());
    expect(document.activeElement).toBe(document.body);
    // `false` = a tecla foi usada pela tabela, e o navegador não rola a página.
    expect(fireEvent.keyDown(document.body, { key: "ArrowDown" })).toBe(false);
    expect(escolhida()).toBe("2,0");
  });

  it("Tab salva o campo e vai para a célula ao lado", async () => {
    const { salvar } = montar();
    marcar(0, 0);
    await userEvent.keyboard("{Enter}Bia{Tab}");
    expect(salvar).toHaveBeenCalledWith("1", "Bia");
    expect(escolhida()).toBe("0,1");
    await userEvent.keyboard("{Shift>}{Tab}{/Shift}");
    expect(escolhida()).toBe("0,0");
  });

  it("na lista, abre na opção atual: as setas escolhem e um Enter a mais não troca nada", async () => {
    const { escolher } = montar();
    marcar(0, 1);
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Contato"));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByText("Proposta")).toBeNull());
    expect(escolher).not.toHaveBeenCalled();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(document.activeElement?.textContent).toBe("Contato"));
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(escolher).toHaveBeenCalledWith("1", "c");
    expect(escolhida()).toBe("0,1");
    await userEvent.keyboard("{ArrowDown}");
    expect(escolhida()).toBe("1,1");
  });

  it("lista sem valor: Enter duas vezes abre e fecha, sem escolher a primeira", async () => {
    const { escolher } = montar();
    marcar(1, 1);
    await userEvent.keyboard("{Enter}");
    await screen.findByText("Proposta");
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.queryByText("Proposta")).toBeNull());
    expect(escolher).not.toHaveBeenCalled();
  });

  it("clicar fora solta a célula, e a seta volta a rolar a página", () => {
    montar();
    marcar(1, 0);
    fireEvent.mouseDown(screen.getByText("fora da tabela"));
    expect(escolhida()).toBeNull();
    expect(fireEvent.keyDown(document.body, { key: "ArrowDown" })).toBe(true);
  });

  it("passa por cima das linhas de um grupo recolhido", () => {
    montar(linhas.map((l) => ({ chave: l.id, titulo: `Grupo ${l.id}`, linhas: [l] })));
    fireEvent.click(screen.getByRole("button", { name: /Grupo 2/ }));
    marcar(0, 0);
    fireEvent.keyDown(screen.getByRole("table").parentElement!, { key: "ArrowDown" });
    expect(escolhida()).toBe("2,0");
  });
});
