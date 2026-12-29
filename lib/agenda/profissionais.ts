import { randomBytes, randomUUID } from "node:crypto";

import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * O PROFISSIONAL SEM ACESSO — quem atende e aparece na agenda, mas não entra no sistema.
 *
 * A agenda inteira (horários, bloqueios, compromissos) aponta para `auth.users`. Em vez de uma segunda
 * espécie de dono, ele é uma conta que não abre: e-mail de domínio reservado (`.invalid`, que por
 * norma nunca existe), senha sorteada que ninguém recebe e bloqueio de entrada. Na equipe fica com o
 * papel `viewer`, o mesmo que já fica fora da distribuição de clientes e conversas.
 *
 * A marca mora em `app_metadata`, que só o servidor grava.
 */
const DOMINIO = "sem-acesso.invalid";
const CEM_ANOS = "876000h";

export function ehProfissionalSemAcesso(user: Pick<User, "app_metadata"> | null | undefined) {
  return user?.app_metadata?.profissional_sem_acesso === true;
}

export async function criarProfissionalSemAcesso(
  admin: SupabaseClient,
  args: { organizationId: string; nome: string; convidadoPor: string },
): Promise<string> {
  const { data, error } = await admin.auth.admin.createUser({
    email: `profissional-${randomUUID()}@${DOMINIO}`,
    password: randomBytes(32).toString("base64url"),
    email_confirm: true,
    ban_duration: CEM_ANOS,
    user_metadata: { full_name: args.nome },
    app_metadata: { profissional_sem_acesso: true },
  });
  if (error || !data.user) throw new Error(error?.message ?? "conta não criada");
  const agora = new Date().toISOString();
  const { error: erroDoVinculo } = await admin.from("user_organizations").insert({
    organization_id: args.organizationId,
    user_id: data.user.id,
    role: "viewer",
    invited_by: args.convidadoPor,
    invited_at: agora,
    accepted_at: agora,
  });
  if (erroDoVinculo) {
    // Sem o vínculo a conta não serve para nada: não deixa sobra.
    await admin.auth.admin.deleteUser(data.user.id);
    throw new Error(erroDoVinculo.message);
  }
  return data.user.id;
}
