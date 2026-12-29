import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { RespostaDaTrilha } from "@/hooks/guia/useTrilhaDoGuia";
import { OBRIGATORIAS } from "@/lib/guia/onboarding";

const get = vi.fn();
const put = vi.fn();
vi.mock("@/lib/api/client", () => ({
  apiClient: { get: (...a: unknown[]) => get(...a), put: (...a: unknown[]) => put(...a) },
}));

import { Fase0DoGuia } from "./_fase0";

const vazia: RespostaDaTrilha = {
  disponivel: true,
  respostas: {},
  liberadoEm: null,
  exigida: false,
  feitas: [],
  tarefasDisponivel: true,
  tarefas: {},
  inicios: {},
  motoresDisponivel: true,
  motores: [],
  faltando: OBRIGATORIAS.map((p) => p.id),
  alvo: {
    cacCents: null,
    vendasNecessarias: null,
    leadsNecessarios: null,
    investimentoNecessarioCents: null,
  },
};

function montar() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <Fase0DoGuia />
    </QueryClientProvider>,
  );
}

async function abrirBloco(nome: string) {
  const bloco = await screen.findByRole("region", { name: nome });
  await userEvent.click(within(bloco).getByRole("button", { name: new RegExp(nome) }));
  return bloco;
}

const rolar = vi.fn();
beforeEach(() => {
  rolar.mockReset();
  Element.prototype.scrollIntoView = function (this: Element) {
    rolar(this.id);
  };
  get.mockReset();
  put.mockReset();
  put.mockResolvedValue({ data: { liberadoEm: null, faltando: [] } });
});

describe("Fase 0 do Guia", () => {
  it("mostra quantas obrigatórias faltam e o que segura a liberação", async () => {
    get.mockResolvedValue({ data: vazia });
    montar();
    expect(await screen.findByRole("heading", { name: "Perguntas iniciais" })).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(`0 de ${OBRIGATORIAS.length}\\s+obrigatórias`)),
    ).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(`Faltam ${OBRIGATORIAS.length} obrigatórias`)),
    ).toBeInTheDocument();
  });

  it("sem a migration 0708 avisa e não quebra", async () => {
    get.mockResolvedValue({ data: { ...vazia, disponivel: false } });
    montar();
    expect(await screen.findByRole("alert")).toHaveTextContent(/migration 0708/);
  });

  it("'Não sei' aparece nas perguntas comuns e some nas obrigatórias", async () => {
    get.mockResolvedValue({ data: vazia });
    montar();
    const bloco = await abrirBloco("Dados do cliente");
    const cartao = (id: string) => bloco.querySelector(`#pergunta-${id}`) as HTMLElement;
    expect(within(cartao("A1")).queryByLabelText("Não sei")).not.toBeInTheDocument();
    expect(within(cartao("K2")).getByLabelText("Não sei")).toBeInTheDocument();
  });

  it("marcar um modelo de venda salva só essa resposta (D1 aceita vários)", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    const bloco = await abrirBloco("Como vende");
    await user.click(within(bloco).getByRole("checkbox", { name: "Reunião ou ligação" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
        respostas: { D1: { valor: ["reuniao"] } },
      }),
    );
  });

  it("escolha única salva o valor da opção", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    const bloco = await abrirBloco("A empresa");
    await user.click(within(bloco).getByRole("radio", { name: "Clínica ou saúde" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
        respostas: { C2: { valor: "clinica" } },
      }),
    );
  });

  it("os dados do cliente gravam quem respondeu (agência ou cliente)", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    const bloco = await abrirBloco("Dados do cliente");
    await user.click(within(bloco).getByRole("radio", { name: "Cliente" }));
    const campo = within(bloco).getByRole("textbox", { name: /nome da empresa/ });
    await user.type(campo, "Aurora");
    await user.tab();
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
        respostas: { A1: { valor: "Aurora", por: "cliente" } },
      }),
    );
  });

  it("dinheiro digitado em reais vai em centavos", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    const bloco = await abrirBloco("Metas e problemas");
    await user.type(
      within(bloco).getByRole("textbox", { name: /investir em anúncios/ }),
      "1.500,50",
    );
    await user.tab();
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
        respostas: { K9: { valor: 150_050 } },
      }),
    );
  });

  it("quando tudo o que molda foi respondido, diz que o app está liberado", async () => {
    get.mockResolvedValue({ data: { ...vazia, faltando: [], liberadoEm: "2026-11-28T12:00:00Z" } });
    montar();
    expect(await screen.findByText(/obrigatórias estão respondidas/)).toBeInTheDocument();
  });

  it("o botão de exigir as perguntas liga a trava", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    const caixa = await screen.findByRole("checkbox", {
      name: /Exigir estas perguntas antes de liberar o app/,
    });
    expect(caixa).not.toBeChecked();
    await user.click(caixa);
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/exigida", { exigida: true }),
    );
  });

  it("mostra o alvo do período com o CAC calculado", async () => {
    get.mockResolvedValue({
      data: {
        ...vazia,
        alvo: {
          cacCents: 40_000,
          vendasNecessarias: 50,
          leadsNecessarios: 1000,
          investimentoNecessarioCents: 2_000_000,
        },
      },
    });
    montar();
    const alvo = await screen.findByLabelText("O alvo de cada mês");
    expect(within(alvo).getByText(/400,00/)).toBeInTheDocument();
    expect(within(alvo).getByText("1.000")).toBeInTheDocument();
  });

  it("abrir um bloco rola até ele; com respostas, até a primeira que falta", async () => {
    get.mockResolvedValue({
      data: { ...vazia, respostas: { C1: { valor: "Clínica" }, C2: { valor: "clinica" } } },
    });
    montar();
    await abrirBloco("Como vende");
    await waitFor(() => expect(rolar).toHaveBeenLastCalledWith("bloco-vende"));
    await abrirBloco("A empresa");
    await waitFor(() => expect(rolar).toHaveBeenLastCalledWith("pergunta-C6"));
  });

  it("canal que não existe: guarda se querem ter ou se não é interesse", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    const bloco = await abrirBloco("Dados do cliente");
    get.mockResolvedValue({ data: { ...vazia, respostas: { A4d: { naoTem: "nao" } } } });
    const tiktok = within(bloco).getByRole("group", { name: "TikTok: não temos" });
    await user.click(within(tiktok).getByRole("button", { name: "Não é interesse" }));
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
        respostas: { A4d: { naoTem: "nao", por: "agencia" } },
      }),
    );
    expect(await screen.findByText("Fora do plano: sem interesse")).toBeInTheDocument();
  });

  it("produtos: nome, preço, margem e carro-chefe viram a lista", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup();
    montar();
    const bloco = await abrirBloco("Produtos e oferta");
    await user.type(within(bloco).getByLabelText("Produto ou serviço 1 do produto 1"), "Consulta");
    await user.type(within(bloco).getByLabelText("Preço do produto 1"), "150");
    await user.type(within(bloco).getByLabelText("Margem (%) do produto 1"), "60");
    await user.click(within(bloco).getByRole("button", { name: "Carro-chefe: produto 1" }));
    await waitFor(() =>
      expect(put).toHaveBeenLastCalledWith("/api/v1/guia/trilha/onboarding", {
        respostas: {
          P1: {
            valor: [
              {
                nome: "Consulta",
                cobranca: "unico",
                precoCents: 15_000,
                margem: 60,
                vendasMes: null,
                chefe: true,
              },
            ],
          },
        },
      }),
    );
  });

  it("produtos: digitar direto, com Enter entre os campos, não perde letra", async () => {
    get.mockResolvedValue({ data: vazia });
    const user = userEvent.setup({ delay: null });
    montar();
    const bloco = await abrirBloco("Produtos e oferta");
    within(bloco).getByLabelText("Produto ou serviço 1 do produto 1").focus();
    await user.keyboard("Consulta{Enter}1");
    await waitFor(() => expect(put).toHaveBeenCalled());
    await user.keyboard("50{Enter}60{Enter}40");
    expect(within(bloco).getByLabelText("Preço do produto 1")).toHaveValue("R$\u00a0150,00");
    expect(within(bloco).getByLabelText("Margem (%) do produto 1")).toHaveValue("60");
    expect(within(bloco).getByLabelText("Vendas por mês do produto 1")).toHaveValue("40");
  });

  it("duas respostas rápidas são gravadas uma por vez, sem uma apagar a outra", async () => {
    get.mockResolvedValue({ data: vazia });
    let soltar: (v: unknown) => void = () => {};
    put.mockReturnValueOnce(new Promise((ok) => (soltar = ok)));
    const user = userEvent.setup();
    montar();
    const bloco = await abrirBloco("A empresa");
    await user.click(within(bloco).getByRole("radio", { name: "Loja" }));
    await user.click(within(bloco).getByRole("radio", { name: "Online" }));
    expect(put).toHaveBeenCalledTimes(1);
    expect(within(bloco).getByRole("radio", { name: "Online" })).toBeChecked();
    soltar({ data: { liberadoEm: null, faltando: [] } });
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
  });
});

describe("modo guia", () => {
  const comecar = async () => {
    const user = userEvent.setup();
    montar();
    await user.click(await screen.findByRole("button", { name: /modo guia/ }));
    return { user, janela: await screen.findByRole("dialog") };
  };

  it("faz uma pergunta por vez: Enter grava e vai para a próxima, já com o foco no campo", async () => {
    get.mockResolvedValue({ data: vazia });
    const { user, janela } = await comecar();
    expect(within(janela).getByText("Antes da reunião · 1 de 43")).toBeInTheDocument();
    expect(within(janela).getByRole("textbox")).toHaveFocus();
    await user.keyboard("Aurora{Enter}");
    expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
      respostas: { A1: { valor: "Aurora", por: "agencia" } },
    });
    expect(within(janela).getByText("Antes da reunião · 2 de 43")).toBeInTheDocument();
    expect(within(janela).getByRole("textbox", { name: /Qual WhatsApp/ })).toHaveFocus();
  });

  it("começa na primeira sem resposta; número escolhe e avança", async () => {
    const ate = ["A1", "A2", "A3", "A5", "A6", "G0a", "K2", "K6", "C1"];
    get.mockResolvedValue({
      data: { ...vazia, respostas: Object.fromEntries(ate.map((id) => [id, { naoSei: true }])) },
    });
    const { user, janela } = await comecar();
    expect(within(janela).getByRole("heading", { name: /Qual é o nicho/ })).toBeInTheDocument();
    await user.keyboard("2");
    expect(put).toHaveBeenCalledWith("/api/v1/guia/trilha/onboarding", {
      respostas: { C2: { valor: "imobiliaria" } },
    });
    expect(
      within(janela).getByRole("heading", { name: /Em que momento está o negócio/ }),
    ).toBeInTheDocument();
  });

  it("o número que escolhe não é digitado no campo da pergunta seguinte", async () => {
    const ate = ["A1", "A2", "A3", "A5", "A6", "G0a", "K2", "K6", "C1", "C2", "C6"];
    get.mockResolvedValue({
      data: { ...vazia, respostas: Object.fromEntries(ate.map((id) => [id, { naoSei: true }])) },
    });
    const { user, janela } = await comecar();
    await user.keyboard("1");
    expect(within(janela).getByLabelText("Produto ou serviço 1 do produto 1")).toHaveValue("");
  });

  it("no campo de dinheiro, letra não entra (e nada ilegível é gravado)", async () => {
    const ate = ["A1", "A2", "A3", "A5", "A6", "G0a"];
    get.mockResolvedValue({
      data: { ...vazia, respostas: Object.fromEntries(ate.map((id) => [id, { naoSei: true }])) },
    });
    const { user, janela } = await comecar();
    expect(
      within(janela).getByRole("heading", { name: /Quanto a empresa fatura/ }),
    ).toBeInTheDocument();
    await user.keyboard("abc");
    expect(document.activeElement).toHaveValue("");
    await user.keyboard("{Enter}");
    expect(put).not.toHaveBeenCalled();
  });

  it("Esc sai e guarda o que foi digitado", async () => {
    get.mockResolvedValue({ data: vazia });
    const { user } = await comecar();
    await user.keyboard("Aurora{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(put).toHaveBeenCalledTimes(1);
  });
});
