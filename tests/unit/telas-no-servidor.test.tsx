// @vitest-environment node
/**
 * Três telas que quebravam só no servidor (o teste em jsdom, que tem `window`, não via):
 *   - o quadro do Modo agência lia `window` ao renderizar e ainda guardava o cliente num módulo que o
 *     servidor divide entre pedidos;
 *   - a permissão de notificação hidratava com um valor diferente do HTML do servidor;
 *   - a tela "IA da agência" pedia uma coluna que não existe em `organizations`.
 */
import { renderToString } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));

import { EmbutidoDaAgencia } from "@/components/agencia/EmbutidoDaAgencia";
import { useNotificationPermission } from "@/hooks/notifications/useNotificationPermission";
import { clienteDaAgenciaParaUrl } from "@/lib/agencia/cliente-da-aba";
import { listarClientes } from "@/lib/ia-da-agencia/servidor";

describe("telas no servidor", () => {
  it("o quadro do Modo agência renderiza sem janela e não deixa o cliente guardado", () => {
    expect(() => renderToString(<EmbutidoDaAgencia clienteId="cliente-a" />)).not.toThrow();
    expect(clienteDaAgenciaParaUrl("/api/v1/tasks")).toBeNull();
  });

  it("a permissão de notificação nasce 'unsupported', como a hidratação espera", () => {
    function Tela() {
      return <p>{useNotificationPermission().permission}</p>;
    }
    expect(renderToString(<Tela />)).toBe("<p>unsupported</p>");
  });

  it("a IA da agência lê o nome da empresa pela coluna que existe", async () => {
    const pedidas: string[] = [];
    const admin = {
      from: (tabela: string) => {
        const resposta = {
          data: tabela === "organizations" ? [{ id: "o1", display_name: "Clínica Prova" }] : [],
          error: null,
        };
        const consulta = {
          select: (colunas: string) => {
            if (tabela === "organizations") pedidas.push(colunas);
            return consulta;
          },
          order: () => consulta,
          gte: () => consulta,
          then: (seguir: (r: typeof resposta) => unknown) => Promise.resolve(resposta).then(seguir),
        };
        return consulta;
      },
    };
    const clientes = await listarClientes(admin as unknown as Parameters<typeof listarClientes>[0]);
    expect(pedidas).toEqual(["id, display_name"]);
    expect(clientes[0]?.nome).toBe("Clínica Prova");
  });
});
