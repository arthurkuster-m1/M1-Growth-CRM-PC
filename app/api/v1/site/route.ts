import { randomUUID } from "node:crypto";

import { fail, ok } from "@/lib/api/wrappers";
import { audit } from "@/lib/audit";
import { requireRole } from "@/lib/auth/require-role";
import { requireSupportWrite } from "@/lib/impersonate/support";
import { trocarSettings } from "@/lib/organizacao/trocar-settings";
import { comSite, mudancaDoSiteSchema } from "@/lib/site/site";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** PATCH — os textos do site da empresa e se ele está no ar. Gerente ou acima. */
export async function PATCH(req: Request) {
  const requestId = randomUUID();
  const denied = await requireSupportWrite();
  if (denied) return denied;
  const auth = await requireRole("manager", { requestId, resource: "site" });
  if (!auth.ok) return auth.response;
  const corpo = mudancaDoSiteSchema.safeParse(await req.json().catch(() => null));
  if (!corpo.success) {
    const doTelefone = corpo.error.issues.find((i) => i.path[0] === "whatsapp");
    return fail(
      "validation_failed",
      doTelefone ? "Confira o WhatsApp, com o DDD." : "Confira os campos e tente de novo.",
      422,
      { requestId },
    );
  }
  const org = auth.org.orgId;
  if (!(await trocarSettings(createAdminClient(), org, (s) => comSite(s, corpo.data))))
    return fail("internal_error", "Não foi possível salvar.", 500, { requestId });
  void audit({
    action: "org.site_alterado",
    actorUserId: auth.user.id,
    organizationId: org,
    resourceType: "organization",
    resourceId: auth.org.orgId,
    requestId,
    metadata: {
      campos: Object.keys(corpo.data),
      ...(corpo.data.ativo === undefined ? {} : { ativo: corpo.data.ativo }),
    },
  });
  return ok({ salvo: true }, { requestId });
}
