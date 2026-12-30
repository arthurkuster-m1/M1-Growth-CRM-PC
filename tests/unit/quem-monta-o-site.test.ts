import { describe, expect, it } from "vitest";

import type { AuthUser } from "@/lib/auth/types";
import { podeMontarOSite } from "@/lib/marketing/so-agencia";

type Pessoa = Pick<AuthUser, "is_platform_admin" | "platform_admin_scope" | "support">;
const pessoa = (p: Partial<Pessoa>): Pessoa => ({ is_platform_admin: false, ...p }) as Pessoa;
const suporte = (access_mode: "full" | "support_readonly") =>
  pessoa({ is_platform_admin: true, support: { access_mode } as AuthUser["support"] });

describe("quem monta a landing page da empresa", () => {
  it("no Completo este portão não muda nada: quem decide é o papel", () => {
    expect(podeMontarOSite(pessoa({}), "completo")).toBe(true);
  });

  it("no Essencial, o dono do negócio só vê a prévia", () => {
    expect(podeMontarOSite(pessoa({}), "essencial")).toBe(false);
  });

  it("no Essencial monta a equipe da plataforma, dentro ou fora do acompanhamento", () => {
    expect(podeMontarOSite(pessoa({ is_platform_admin: true }), "essencial")).toBe(true);
    expect(podeMontarOSite(suporte("full"), "essencial")).toBe(true);
  });

  it("quem é da plataforma mas só lê não monta", () => {
    expect(podeMontarOSite(suporte("support_readonly"), "essencial")).toBe(false);
    expect(
      podeMontarOSite(
        pessoa({ is_platform_admin: true, platform_admin_scope: "support_readonly" }),
        "essencial",
      ),
    ).toBe(false);
  });
});
