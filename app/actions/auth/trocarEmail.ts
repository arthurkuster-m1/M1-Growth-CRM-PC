"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";

import { audit, hashEmail } from "@/lib/audit";
import { AUTH_LIMITS, authRateLimited } from "@/lib/auth/rate-limit";
import { escreveComoPlatformAdmin } from "@/lib/auth/types";
import { trocarEmailSchema, type TrocarEmailInput } from "@/lib/auth/schemas";
import { conferirSenhaAtual } from "@/lib/auth/senha-atual";
import { loadAuthUser, mfaEmDivida } from "@/lib/auth/server";
import {
  codigoConfere,
  COOKIE_DA_TROCA_DE_EMAIL,
  criarPedidoDeTroca,
  lerPedidoDeTroca,
  VALIDADE_DA_TROCA_SEGUNDOS,
} from "@/lib/auth/troca-de-email";
import { marcaDaSaida } from "@/lib/branding/saida";
import { emailConfigurado, sendEmail } from "@/lib/email/roteador";
import { emailDeAvisoDaTroca, emailDoCodigoDeTroca } from "@/lib/email/templates/troca-de-email";
import { ipDoCliente } from "@/lib/http/ip-do-cliente";
import { createAdminClient } from "@/lib/supabase/admin";
import { cookieSecure } from "@/lib/supabase/cookie-secure";
import { createClient } from "@/lib/supabase/server";

type Recusa =
  | "dados_invalidos"
  | "sessao_expirada"
  | "segunda_etapa"
  | "senha_errada"
  | "bloqueada"
  | "indisponivel"
  | "mesmo_email"
  | "email_em_uso"
  | "email_nao_configurado"
  | "muitos_pedidos"
  | "envio_falhou"
  | "codigo_errado"
  | "codigo_vencido"
  | "falhou";

export type TrocarEmailResult =
  { ok: true; etapa: "codigo_enviado" | "trocado"; email: string } | { ok: false; error: Recusa };

type Contexto = {
  actorUserId: string;
  requestId: string | null;
  ip: string | null;
  userAgent: string | null;
};

/** A conta logada, com o e-mail lido do Supabase agora (o do cookie pode estar velho). */
async function contaLogada(): Promise<
  | { ok: true; id: string; email: string; contexto: Contexto }
  | { ok: false; error: "sessao_expirada" | "segunda_etapa" }
> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.email) return { ok: false, error: "sessao_expirada" };
  // A troca é gravada com o cliente de serviço, que não confere a segunda etapa: confere-se aqui.
  if (await mfaEmDivida()) return { ok: false, error: "segunda_etapa" };
  const hdrs = await headers();
  return {
    ok: true,
    id: user.id,
    email: user.email.trim().toLowerCase(),
    contexto: {
      actorUserId: user.id,
      requestId: hdrs.get("x-request-id"),
      ip: ipDoCliente(hdrs),
      userAgent: hdrs.get("user-agent") ?? null,
    },
  };
}

/**
 * Passo 1: confere a senha e manda o código para o endereço NOVO.
 *
 * O código prova que a pessoa lê aquela caixa. Sem a prova, um erro de digitação trancaria a conta,
 * e alguém poderia tomar para si o endereço de outra pessoa. Só há uma exceção: enquanto a
 * instalação não tem envio de e-mail, o DONO dela (administrador da plataforma com acesso total)
 * troca só com a senha, porque ele já administra todas as contas.
 */
export async function pedirTrocaDeEmail(input: TrocarEmailInput): Promise<TrocarEmailResult> {
  const lido = trocarEmailSchema.safeParse(input);
  if (!lido.success) return { ok: false, error: "dados_invalidos" };
  const para = lido.data.email_novo;

  const conta = await contaLogada();
  if (!conta.ok) return conta;
  if (para === conta.email) return { ok: false, error: "mesmo_email" };

  const enviaEmail = await emailConfigurado();
  if (!enviaEmail) {
    const pessoa = await loadAuthUser();
    if (!pessoa || !escreveComoPlatformAdmin(pessoa)) {
      return { ok: false, error: "email_nao_configurado" };
    }
  }

  const conferencia = await conferirSenhaAtual(conta.email, lido.data.senha_atual);
  if (conferencia !== "ok") {
    await audit({
      ...conta.contexto,
      action: "auth.email_change_failed",
      metadata: { reason: conferencia },
    });
    return { ok: false, error: conferencia };
  }

  if (!enviaEmail) return gravarTroca(conta, para, "sem_codigo");

  if (await authRateLimited("email_change", conta.id, AUTH_LIMITS.email_change)) {
    return { ok: false, error: "muitos_pedidos" };
  }

  const { codigo, cookie } = criarPedidoDeTroca({ usuario: conta.id, de: conta.email, para });
  const marca = await marcaDaSaida(null);
  const envio = await sendEmail({
    to: para,
    ...emailDoCodigoDeTroca({ codigo, minutos: VALIDADE_DA_TROCA_SEGUNDOS / 60, marca }),
    fromName: marca.nome,
    tags: [{ name: "kind", value: "email_change" }],
  });
  if (!envio.ok) {
    await audit({
      ...conta.contexto,
      action: "auth.email_change_failed",
      metadata: { reason: envio.error ?? "send_failed", via: envio.via ?? null },
    });
    return { ok: false, error: "envio_falhou" };
  }

  (await cookies()).set(COOKIE_DA_TROCA_DE_EMAIL, cookie, {
    httpOnly: true,
    sameSite: "strict",
    secure: cookieSecure(),
    path: "/",
    maxAge: VALIDADE_DA_TROCA_SEGUNDOS,
  });
  await audit({
    ...conta.contexto,
    action: "auth.email_change_requested",
    metadata: { new_email_hash: hashEmail(para) },
  });
  return { ok: true, etapa: "codigo_enviado", email: para };
}

/** Passo 2: o código digitado confirma o endereço novo, e a troca acontece. */
export async function confirmarTrocaDeEmail(codigo: string): Promise<TrocarEmailResult> {
  if (typeof codigo !== "string") return { ok: false, error: "dados_invalidos" };
  const conta = await contaLogada();
  if (!conta.ok) return conta;

  const pedido = lerPedidoDeTroca((await cookies()).get(COOKIE_DA_TROCA_DE_EMAIL)?.value, {
    usuario: conta.id,
    email: conta.email,
  });
  if (!pedido) return { ok: false, error: "codigo_vencido" };

  if (await authRateLimited("email_change_code", conta.id, AUTH_LIMITS.email_change_code)) {
    return { ok: false, error: "muitos_pedidos" };
  }
  if (!codigoConfere(pedido, codigo.replace(/\s/g, ""))) {
    await audit({
      ...conta.contexto,
      action: "auth.email_change_failed",
      metadata: { reason: "codigo_errado" },
    });
    return { ok: false, error: "codigo_errado" };
  }
  return gravarTroca(conta, pedido.para, "codigo");
}

/** Desiste do pedido em andamento (ou volta para corrigir o endereço). */
export async function cancelarTrocaDeEmail(): Promise<void> {
  (await cookies()).delete(COOKIE_DA_TROCA_DE_EMAIL);
}

async function gravarTroca(
  conta: { id: string; email: string; contexto: Contexto },
  para: string,
  prova: "codigo" | "sem_codigo",
): Promise<TrocarEmailResult> {
  // `conta.id` vem da sessão conferida, nunca do que a tela mandou.
  const { error } = await createAdminClient().auth.admin.updateUserById(conta.id, {
    email: para,
    email_confirm: true,
  });
  if (error) {
    const emUso = error.code === "email_exists" || /already.*registered/i.test(error.message);
    await audit({
      ...conta.contexto,
      action: "auth.email_change_failed",
      metadata: { reason: error.code ?? error.message },
    });
    return { ok: false, error: emUso ? "email_em_uso" : "falhou" };
  }

  (await cookies()).delete(COOKIE_DA_TROCA_DE_EMAIL);
  await audit({
    ...conta.contexto,
    action: "auth.email_changed",
    metadata: {
      old_email_hash: hashEmail(conta.email),
      new_email_hash: hashEmail(para),
      prova,
    },
  });

  // O e-mail que as telas mostram vem dentro do token: sem renovar, o antigo apareceria por até 1 h.
  await (await createClient()).auth.refreshSession();

  if (prova === "codigo") {
    // O aviso ao endereço antigo não pode desfazer uma troca que já aconteceu.
    try {
      const marca = await marcaDaSaida(null);
      await sendEmail({
        to: conta.email,
        ...emailDeAvisoDaTroca({ novoEmail: para, marca }),
        fromName: marca.nome,
        tags: [{ name: "kind", value: "email_changed" }],
      });
    } catch {
      /* A troca já está gravada e auditada. */
    }
  }

  revalidatePath("/app", "layout");
  return { ok: true, etapa: "trocado", email: para };
}
