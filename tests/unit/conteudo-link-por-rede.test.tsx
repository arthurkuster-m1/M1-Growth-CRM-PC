import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { PostDaPeca } from "@/components/conteudo/posts/PostDaPeca";
import type { PecaResumida } from "@/lib/conteudo/pecas";

const ligarPeloLink = vi.fn().mockResolvedValue({ id: "p1" });
vi.mock("@/hooks/conteudo/usePosts", () => ({
  usePosts: () => ({ posts: [], carregando: false, erro: null, tentarDeNovo: vi.fn() }),
  useAcoesDosPosts: () => ({ ligar: vi.fn(), ligarPeloLink }),
}));

const peca = (canais: string[]) => ({ id: "a1", status: "aprovado", canais }) as PecaResumida;
const linha = (nome: string) => within(screen.getByRole("group", { name: nome }));
const colar = (nome: string, url: string) =>
  fireEvent.change(linha(nome).getByRole("textbox"), { target: { value: url } });

describe("um link para cada rede da peça", () => {
  beforeEach(() => ligarPeloLink.mockClear());

  it("cada rede marcada tem o seu campo", () => {
    render(<PostDaPeca peca={peca(["instagram", "youtube", "tiktok"])} />);
    expect(screen.getAllByRole("textbox")).toHaveLength(3);
    // a lista só existe onde o app lê a conta
    expect(linha("TikTok").queryByRole("button", { name: "Escolher da lista" })).toBeNull();
  });

  it("recusa o link de outra rede e liga o da rede certa", () => {
    render(<PostDaPeca peca={peca(["instagram", "youtube"])} />);
    colar("Instagram", "https://youtu.be/abcdefghijk");
    expect(linha("Instagram").getByRole("alert").textContent).toContain("não é do Instagram");
    colar("YouTube", "https://youtu.be/abcdefghijk");
    fireEvent.click(linha("YouTube").getByRole("button", { name: "Ligar" }));
    expect(ligarPeloLink).toHaveBeenCalledWith("https://youtu.be/abcdefghijk", "a1", "youtube");
  });

  it("sem rede marcada há um campo só, que aceita qualquer rede", () => {
    render(<PostDaPeca peca={peca([])} />);
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
  });
});
