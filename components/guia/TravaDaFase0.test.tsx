import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.fn();
let pathname = "/app/inbox";
vi.mock("next/navigation", () => ({
  usePathname: () => pathname,
  useRouter: () => ({ replace }),
}));

let org: { role: string } | null = { role: "admin" };
vi.mock("@/hooks/auth/AuthProvider", () => ({ useActiveOrgSeguro: () => org }));

let trilha: { disponivel: boolean; exigida: boolean; liberadoEm: string | null } | undefined;
let consultaAtiva = true;
vi.mock("@/hooks/guia/useTrilhaDoGuia", () => ({
  useTrilhaDoGuia: (o: { ativo?: boolean }) => {
    consultaAtiva = o.ativo ?? true;
    return { data: consultaAtiva ? trilha : undefined };
  },
}));

import { TravaDaFase0 } from "./TravaDaFase0";

beforeEach(() => {
  replace.mockReset();
  pathname = "/app/inbox";
  org = { role: "admin" };
  trilha = { disponivel: true, exigida: true, liberadoEm: null };
});

describe("TravaDaFase0", () => {
  it("exigida e sem liberar: leva a pessoa que administra à Fase 0 e cobre a tela", () => {
    render(<TravaDaFase0 />);
    expect(replace).toHaveBeenCalledWith("/app/guia?aba=fase0");
    expect(screen.getByRole("status")).toHaveTextContent(/perguntas iniciais/);
  });

  it("na própria Fase 0 (ou numa porta essencial) não faz nada", () => {
    pathname = "/app/guia";
    const { container } = render(<TravaDaFase0 />);
    expect(replace).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
  });

  it("depois de liberada, o app abre", () => {
    trilha = { disponivel: true, exigida: true, liberadoEm: "2026-11-28T12:00:00Z" };
    const { container } = render(<TravaDaFase0 />);
    expect(replace).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
  });

  it("não exigida, ou sem a migration, não trava", () => {
    trilha = { disponivel: true, exigida: false, liberadoEm: null };
    render(<TravaDaFase0 />);
    trilha = { disponivel: false, exigida: true, liberadoEm: null };
    render(<TravaDaFase0 />);
    expect(replace).not.toHaveBeenCalled();
  });

  it("quem não administra (atendente) segue usando o app, e a consulta nem roda", () => {
    org = { role: "agent" };
    const { container } = render(<TravaDaFase0 />);
    expect(consultaAtiva).toBe(false);
    expect(replace).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
  });

  it("enquanto o dado não chega, o app abre (na dúvida, não trava)", () => {
    trilha = undefined;
    const { container } = render(<TravaDaFase0 />);
    expect(replace).not.toHaveBeenCalled();
    expect(container).toBeEmptyDOMElement();
  });
});
