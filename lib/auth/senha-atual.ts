import { createClient as criarClienteSupabase } from "@supabase/supabase-js";

import {
  AUTH_LIMITS,
  authRateLimited,
  contaBloqueadaPorFalhas,
  registrarFalhaDeLogin,
} from "@/lib/auth/rate-limit";
import { env } from "@/lib/env";
import { fetchDoServidor } from "@/lib/supabase/fetch-do-servidor";
import { urlDoSupabaseNoServidor } from "@/lib/supabase/url-do-servidor";

export type ConferenciaDaSenha = "ok" | "senha_errada" | "bloqueada" | "indisponivel";

/**
 * Confere a senha atual de quem já está logado, antes de trocar a senha ou o e-mail.
 *
 * O Supabase só confere senha entrando com ela. A entrada acontece num cliente descartável, sem
 * cookie, para não mexer na sessão da pessoa (que pode já ter provado a segunda etapa), e a sessão
 * criada é encerrada em seguida.
 *
 * Senha errada aqui gasta o MESMO orçamento do login: senão esta tela seria um segundo lugar para
 * adivinhar a senha de graça.
 */
export async function conferirSenhaAtual(
  email: string,
  senha: string,
): Promise<ConferenciaDaSenha> {
  if (
    (await authRateLimited("login", null, AUTH_LIMITS.login)) ||
    (await contaBloqueadaPorFalhas(email, AUTH_LIMITS.login))
  ) {
    return "bloqueada";
  }

  const descartavel = criarClienteSupabase(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
      global: {
        fetch: fetchDoServidor(
          urlDoSupabaseNoServidor(env.SUPABASE_SERVER_URL, env.NEXT_PUBLIC_SUPABASE_URL),
          env.NEXT_PUBLIC_SUPABASE_URL,
        ),
      },
    },
  );

  const { data, error } = await descartavel.auth.signInWithPassword({ email, password: senha });
  if (error || !data.user) {
    // Só recusa de credencial conta: servidor fora do ar não pode trancar a conta de ninguém.
    // Supabase antigo não manda `code`: aí vale o 400.
    const recusada = error?.code ? error.code === "invalid_credentials" : error?.status === 400;
    if (!recusada) return "indisponivel";
    await registrarFalhaDeLogin(email, AUTH_LIMITS.login);
    return "senha_errada";
  }

  await descartavel.auth.signOut({ scope: "local" });
  return "ok";
}
