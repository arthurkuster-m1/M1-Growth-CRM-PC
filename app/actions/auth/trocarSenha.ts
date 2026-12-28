"use server";

import { headers } from "next/headers";

import { audit } from "@/lib/audit";
import { trocarSenhaSchema, type TrocarSenhaInput } from "@/lib/auth/schemas";
import { conferirSenhaAtual } from "@/lib/auth/senha-atual";
import { mfaEmDivida } from "@/lib/auth/server";
import { ipDoCliente } from "@/lib/http/ip-do-cliente";
import { createClient } from "@/lib/supabase/server";

export type TrocarSenhaResult =
  | { ok: true }
  | {
      ok: false;
      error:
        | "dados_invalidos"
        | "sessao_expirada"
        | "segunda_etapa"
        | "senha_errada"
        | "bloqueada"
        | "indisponivel"
        | "senha_igual"
        | "senha_fraca"
        | "falhou";
    };

/**
 * Troca a senha de quem está logado (Meu perfil). Esta sessão continua aberta; as dos outros
 * aparelhos são encerradas, porque quem troca a senha por desconfiança quer justamente isso.
 */
export async function trocarSenha(input: TrocarSenhaInput): Promise<TrocarSenhaResult> {
  const lido = trocarSenhaSchema.safeParse(input);
  if (!lido.success) return { ok: false, error: "dados_invalidos" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, error: "sessao_expirada" };
  if (await mfaEmDivida()) return { ok: false, error: "segunda_etapa" };

  const hdrs = await headers();
  const contexto = {
    actorUserId: user.id,
    requestId: hdrs.get("x-request-id"),
    ip: ipDoCliente(hdrs),
    userAgent: hdrs.get("user-agent") ?? null,
  };

  const conferencia = await conferirSenhaAtual(user.email, lido.data.senha_atual);
  if (conferencia !== "ok") {
    await audit({
      ...contexto,
      action: "auth.password_change_failed",
      metadata: { reason: conferencia },
    });
    return { ok: false, error: conferencia };
  }

  const { error } = await supabase.auth.updateUser({
    password: lido.data.senha_nova,
    // Só é lido quando o Supabase está configurado para exigir a senha atual; senão é ignorado.
    current_password: lido.data.senha_atual,
  });
  if (error) {
    await audit({
      ...contexto,
      action: "auth.password_change_failed",
      metadata: { reason: error.code ?? error.message },
    });
    if (error.code === "same_password") return { ok: false, error: "senha_igual" };
    if (error.code === "weak_password") return { ok: false, error: "senha_fraca" };
    return { ok: false, error: "falhou" };
  }

  const { error: erroAoSair } = await supabase.auth.signOut({ scope: "others" });
  await audit({
    ...contexto,
    action: "auth.password_changed",
    metadata: { outras_sessoes_encerradas: !erroAoSair },
  });
  return { ok: true };
}
