import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("sonner", () => ({ toast: { custom: vi.fn(), dismiss: vi.fn() } }));
vi.mock("./emit", () => ({ emitNotification: vi.fn() }));

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { toast } from "sonner";
import { entregarAviso } from "./deliver";
import { emitNotification } from "./emit";
import { gravarCanal } from "./prefs";

/** Desenha o pop-up que foi para a tela. */
const desenhar = () => render(vi.mocked(toast.custom).mock.calls.at(-1)![0]("aviso-1"));

describe("entregarAviso", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    window.localStorage.clear();
    vi.clearAllMocks();
  });

  it("manda toast e notificação do navegador quando os dois canais estão ligados", () => {
    entregarAviso({
      category: "lead_atribuido",
      kind: "lead_assigned",
      title: "Lead atribuído",
      body: "Carlos",
    });
    expect(toast.custom).toHaveBeenCalledTimes(1);
    expect(emitNotification).toHaveBeenCalledTimes(1);
  });

  it("omite a notificação do navegador quando o canal está desligado", () => {
    gravarCanal("lead_novo", "push", false);
    entregarAviso({ category: "lead_novo", kind: "lead_new", title: "Novo lead: Ana", body: "ok" });
    expect(toast.custom).toHaveBeenCalledTimes(1);
    expect(emitNotification).not.toHaveBeenCalled();
  });

  it("cada botão leva ao seu destino, o texto leva ao do primeiro e o X fecha", () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { assign, origin: "https://app.teste" });
    entregarAviso({
      category: "lead_novo",
      kind: "lead_new",
      title: "Novo lead: Maria Souza",
      body: "Vendas › Novo",
      tag: "lead:lead-1",
      acoes: [
        { rotulo: "Abrir no CRM", href: "/app/leads/lead-1" },
        { rotulo: "Abrir conversa", href: "/app/inbox?id=conv-1" },
      ],
    });
    desenhar();
    fireEvent.click(screen.getByText("Maria Souza"));
    fireEvent.click(screen.getByRole("button", { name: "Abrir no CRM" }));
    fireEvent.click(screen.getByRole("button", { name: "Abrir conversa" }));
    expect(assign.mock.calls.map((c) => c[0])).toEqual([
      "/app/leads/lead-1",
      "/app/leads/lead-1",
      "/app/inbox?id=conv-1",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Fechar notificação" }));
    expect(toast.dismiss).toHaveBeenCalledWith("aviso-1");
  });

  it("aviso sem destino não ganha botão — botão morto não é conserto", () => {
    entregarAviso({
      category: "lead_atribuido",
      kind: "lead_assigned",
      title: "Lead atribuído",
      body: "Carlos",
    });
    desenhar();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });
});
