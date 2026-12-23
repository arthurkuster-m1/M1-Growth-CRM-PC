/** As ações do assistente escrevem com service role: o cargo tem de ser conferido no contexto. */
import { beforeEach, describe, expect, it, vi } from "vitest";

const mundo = vi.hoisted(() => ({ role: "viewer", divida: false }));
const ORG = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/auth/server", () => ({
  loadAuthUser: async () => ({
    id: "u",
    email: "u@x.test",
    full_name: null,
    support: null,
    organizations: [
      { organization_id: ORG, organization_name: "A", role: mundo.role, org_status: "active" },
    ],
  }),
  resolveActiveOrg: async () => ({ orgId: ORG, name: "A", role: mundo.role }),
  mfaEmDivida: async () => mundo.divida,
}));

import { requireOnboardingCtx } from "@/app/actions/onboarding/_shared";

describe("requireOnboardingCtx", () => {
  beforeEach(() => {
    mundo.role = "admin";
    mundo.divida = false;
  });

  it.each(["viewer", "agent", "manager", "cargo-desconhecido"])("recusa %s", async (role) => {
    mundo.role = role;
    await expect(requireOnboardingCtx()).rejects.toMatchObject({ code: "forbidden" });
    await expect(requireOnboardingCtx(ORG)).rejects.toMatchObject({ code: "forbidden" });
  });

  it("recusa administrador com a segunda etapa pendente", async () => {
    mundo.divida = true;
    await expect(requireOnboardingCtx()).rejects.toMatchObject({ code: "forbidden" });
  });

  it("aceita administrador", async () => {
    await expect(requireOnboardingCtx()).resolves.toMatchObject({ orgId: ORG });
  });
});
