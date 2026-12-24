/**
 * GET /api/v1/guia/prompts — os prompts que a agência editou, por id, e se quem pergunta pode editar.
 * Piso `manager` (quem pode copiar o prompt). Só leitura; a edição é em `/api/v1/admin/guia/prompts`.
 */
import { fail, ok } from "@/lib/api/wrappers";
import { requirePlatformAdminEscrita } from "@/lib/auth/requirePlatformAdmin";
import { lerPromptsEditados } from "@/lib/guia/prompts-guardado";
import { autorizarGuia } from "@/lib/guia/servidor";
import { requireSupportWrite } from "@/lib/impersonate/support";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const a = await autorizarGuia(false);
  if (!a.ok) return a.response;
  const { requestId } = a;
  try {
    const [guardado, podeEditar] = await Promise.all([
      lerPromptsEditados(),
      // Quem não é da agência cai no catch: vê e copia, mas não edita.
      requirePlatformAdminEscrita().then(
        async () => (await requireSupportWrite()) === null,
        () => false,
      ),
    ]);
    return ok({ ...guardado, podeEditar }, { requestId });
  } catch {
    return fail("internal_error", "Não foi possível ler os prompts.", 500, { requestId });
  }
}
