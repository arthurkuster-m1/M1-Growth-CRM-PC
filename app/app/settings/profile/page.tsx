import { cookies } from "next/headers";

import { Capa } from "@/components/marketing/Capa";
import { AcessoDaConta } from "@/components/perfil/AcessoDaConta";
import { escreveComoPlatformAdmin } from "@/lib/auth/types";
import { requireAuth } from "@/lib/auth/server";
import { COOKIE_DA_TROCA_DE_EMAIL, lerPedidoDeTroca } from "@/lib/auth/troca-de-email";
import { emailConfigurado } from "@/lib/email/roteador";
import { traduzir } from "@/lib/i18n/dicionario";
import { normalizarIdioma } from "@/lib/i18n/idiomas";
import { SEM_PREFERENCIA_DE_IDIOMA } from "@/lib/schemas/settings";
import { UserCircle } from "@/lib/ui/icons";
import { ProfileForm } from "./_form";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const user = await requireAuth();
  // `locale` já vem tipado em AuthUser (loadAuthUser lê user_metadata.locale) —
  // o comentário antigo dizia que não vinha; estava desatualizado. `timezone`
  // não está em AuthUser e segue pelo cast do meta, como full_name/avatar_url.
  const meta = user as unknown as {
    full_name: string | null;
    avatar_url: string | null;
    timezone?: string | null;
  };
  // DOIS idiomas nesta tela, e confundi-los seria o defeito:
  //   `user.idioma`  → o que a interface está usando AGORA (já resolvido com a
  //                    organização). É com ele que esta página se traduz.
  //   `user.locale`  → a PREFERÊNCIA da pessoa, que pode estar vazia. É ela que
  //                    o formulário mostra, porque vazio significa "sigo minha
  //                    empresa" e o seletor tem uma opção para isso. Mostrar o
  //                    efetivo aqui faria quem salvasse sem mexer em nada gravar
  //                    uma preferência que ela nunca escolheu — e daí em diante
  //                    a troca de idioma da empresa passaria por cima dela.
  const idioma = user.idioma;

  // Quem saiu do app para ler o código no e-mail volta para o passo do código, não para o começo.
  const pedido = lerPedidoDeTroca((await cookies()).get(COOKIE_DA_TROCA_DE_EMAIL)?.value, {
    usuario: user.id,
    email: user.email,
  });
  // A mesma regra de `pedirTrocaDeEmail`, que é quem decide de verdade.
  const modoDaTroca = (await emailConfigurado())
    ? "com_codigo"
    : escreveComoPlatformAdmin(user)
      ? "sem_codigo"
      : "indisponivel";

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-0 sm:p-6">
      <Capa tom="orange" icone={<UserCircle aria-hidden />} comTexto className="rounded-3xl">
        <div className="relative z-10 flex flex-col gap-2 p-6 sm:p-9">
          <h1 className="text-2xl font-bold tracking-tight sm:text-4xl">
            {traduzir("Meu perfil", idioma)}
          </h1>
          <p className="max-w-2xl text-sm opacity-90 sm:text-base">
            {traduzir("Sua foto, seus dados, seu e-mail e sua senha.", idioma)}
          </p>
        </div>
      </Capa>
      <ProfileForm
        email={user.email}
        initialFullName={meta.full_name}
        initialAvatarUrl={meta.avatar_url}
        initialPhone={user.phone ?? null}
        initialBirthDate={user.birth_date ?? null}
        initialLocale={user.locale ? normalizarIdioma(user.locale) : SEM_PREFERENCIA_DE_IDIOMA}
        initialTimezone={meta.timezone ?? "America/Sao_Paulo"}
      />
      <AcessoDaConta
        email={user.email}
        modoDaTroca={modoDaTroca}
        emailAguardandoCodigo={pedido?.para ?? null}
      />
    </div>
  );
}
