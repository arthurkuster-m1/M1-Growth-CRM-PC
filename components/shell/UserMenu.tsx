"use client";
import { useTransition } from "react";
import { useUser, useAuth } from "@/hooks/auth/AuthProvider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";
import { useHotkeys } from "react-hotkeys-hook";
import { useT } from "@/hooks/i18n/useT";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { UserCircle, SignOut, ShieldCheck, Sun, Moon, MonitorPlay } from "@/lib/ui/icons";

function initials(name: string | null, email: string): string {
  if (name && name.trim()) {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase();
  }
  return email.slice(0, 2).toUpperCase();
}

/**
 * A pessoa, no pé do menu lateral: foto e nome abrem o menu dela, e o botão ao lado troca o tema.
 * Na faixa de ícones só cabe a foto (o tema continua dentro do menu).
 */
export function UserMenu({
  soIcone = false,
  onNavigate,
}: {
  soIcone?: boolean;
  /** Fecha a gaveta do celular. */
  onNavigate?: () => void;
}) {
  const t = useT();
  const user = useUser();
  const { signOut } = useAuth();
  const [isPending, startTransition] = useTransition();
  const { theme, setTheme } = useTheme();
  const trocarTema = () =>
    setTheme(theme === "light" ? "dark" : theme === "dark" ? "system" : "light");
  // O atalho do tema (Ctrl/⌘+Shift+L) continua valendo, mesmo sem o botão na barra.
  useHotkeys("mod+shift+l", trocarTema, { preventDefault: true }, [theme]);
  const IconeDoTema = theme === "dark" ? Moon : theme === "system" ? MonitorPlay : Sun;
  const nomeDoTema =
    theme === "dark" ? t("Escuro") : theme === "system" ? t("Do sistema") : t("Claro");

  return (
    <div className="flex items-center gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className={cn(
              "h-auto min-h-12 min-w-0 flex-1 justify-start gap-3 rounded-xl px-2 text-[15px] font-semibold",
              soIcone && "justify-center px-0",
            )}
            title={soIcone ? t("Menu do usuário") : undefined}
            aria-label={t("Menu do usuário")}
          >
            <Avatar className="h-9 w-9 shrink-0">
              {user.avatar_url && <AvatarImage src={user.avatar_url} alt="" />}
              <AvatarFallback>{initials(user.full_name, user.email)}</AvatarFallback>
            </Avatar>
            {soIcone ? null : (
              <span className="min-w-0 truncate">{user.full_name?.trim() || user.email}</span>
            )}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="top" align="start" className="min-w-[250px]">
          <DropdownMenuLabel>
            <div className="flex items-center gap-3">
              <Avatar className="h-10 w-10">
                {user.avatar_url && <AvatarImage src={user.avatar_url} alt="" />}
                <AvatarFallback>{initials(user.full_name, user.email)}</AvatarFallback>
              </Avatar>
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium">{user.full_name ?? user.email}</span>
                <span className="truncate text-xs text-muted-foreground">{user.email}</span>
              </div>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem asChild>
            <Link href="/app/settings/profile" data-testid="menu-meu-perfil" onClick={onNavigate}>
              <UserCircle size={16} className="mr-2" aria-hidden />
              {t("Meu perfil")}
            </Link>
          </DropdownMenuItem>
          {/*
            A PORTA DO MODO ADMINISTRADOR.

            Até aqui só se chegava ao painel da instalação digitando /admin na
            barra de endereços, ou por um item chamado "Gerenciar organizações"
            escondido no seletor de organização — que leva a UMA tela do painel e
            não anuncia que existe um painel.

            Ela não entra em `lib/navigation/registry.ts` de propósito: aquele
            registro descreve a navegação do TENANT (`app/app/**`), e o teste de
            completude varre só aquela raiz — uma entrada para /admin reprovaria
            o CI como link morto. Além disso o registro não sabe expressar "só o
            dono do servidor": o campo `platform` que existe lá é um atalho que
            ABRE tudo para quem é dono, não um cadeado que restringe aos outros.
            Mesmo precedente de `VersionFooter`: porta bespoke, gate próprio.

            O rótulo diz MODO, não "admin": para quem instalou o sistema, o que
            ele quer não é "uma área chamada admin", é "ir para onde eu mexo no
            servidor" — e o subtítulo diz de que servidor se trata.
          */}
          {user.is_platform_admin && (
            <>
              <DropdownMenuItem asChild>
                <Link href="/admin" data-testid="porta-modo-administrador">
                  <ShieldCheck size={16} className="mr-2" aria-hidden />
                  <span className="flex flex-col">
                    <span>{t("Modo administrador")}</span>
                    <span className="text-xs text-muted-foreground">
                      {t("Configurar este servidor")}
                    </span>
                  </span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              trocarTema();
            }}
            data-testid="menu-tema"
          >
            <IconeDoTema size={16} className="mr-2" aria-hidden suppressHydrationWarning />
            {t("Tema")}: {nomeDoTema}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={isPending}
            onClick={() =>
              startTransition(async () => {
                await signOut();
              })
            }
          >
            <SignOut size={16} className="mr-2" aria-hidden />
            {t("Sair")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {soIcone ? null : (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0"
          onClick={trocarTema}
          title={`${t("Tema")}: ${nomeDoTema}`}
          aria-label={`${t("Tema")}: ${nomeDoTema}`}
          suppressHydrationWarning
        >
          <IconeDoTema size={20} aria-hidden suppressHydrationWarning />
        </Button>
      )}
    </div>
  );
}
