import { beforeEach, describe, expect, it, vi } from "vitest";

const ORG = "aaaaaaaa-0000-4000-8000-000000000001";
const OUTRA = "bbbbbbbb-0000-4000-8000-000000000001";
const estado = vi.hoisted(() => ({
  linhas: [] as Record<string, unknown>[],
  apagados: [] as string[],
  gravados: [] as Record<string, unknown>[],
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({ limit: async () => ({ data: estado.linhas, error: null }) }),
        }),
      }),
      update: (v: Record<string, unknown>) => ({
        eq: async () => {
          estado.gravados.push(v);
          return { error: null };
        },
      }),
    }),
    storage: {
      from: () => ({
        remove: async (caminhos: string[]) => {
          estado.apagados.push(...caminhos);
          return { error: null };
        },
      }),
    },
  }),
}));

import { drainStorageRedactionQueue } from "./storage-redaction-queue";

const linha = (object_path: string) => ({
  id: object_path,
  organization_id: ORG,
  bucket: "whatsapp-media",
  object_path,
  attempts: 0,
});

describe("fila de exclusão de arquivos", () => {
  beforeEach(() => {
    estado.apagados = [];
    estado.gravados = [];
  });

  it("apaga o arquivo da própria empresa", async () => {
    estado.linhas = [linha(`${ORG}/conversa/foto.jpg`)];
    expect(await drainStorageRedactionQueue()).toMatchObject({ deleted: 1, failed: 0 });
    expect(estado.apagados).toEqual([`${ORG}/conversa/foto.jpg`]);
  });

  it("recusa caminho de outra empresa, inclusive com `..`", async () => {
    estado.linhas = [linha(`${OUTRA}/foto.jpg`), linha(`${ORG}/../${OUTRA}/foto.jpg`)];
    expect(await drainStorageRedactionQueue()).toMatchObject({ deleted: 0, failed: 2 });
    expect(estado.apagados).toEqual([]);
    expect(estado.gravados.every((g) => g.error_message === "path_outside_organization")).toBe(
      true,
    );
  });
});
