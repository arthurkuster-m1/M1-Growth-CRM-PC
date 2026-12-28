"use client";
import { AnotacaoRapida } from "@/components/anotacoes/AnotacaoRapida";
import { AlertsBell } from "./AlertsBell";
import { MobileSidebar } from "./MobileSidebar";
import { TenantSwitcher } from "./TenantSwitcher";
import { SearchTrigger } from "./SearchTrigger";
import { Button } from "@/components/ui/button";
import { useT } from "@/hooks/i18n/useT";
import { List } from "@/lib/ui/icons";

/** `aoAbrirMenu` só vem quando o menu do computador está recolhido: é o botão que o traz de volta. */
export function TopBar({ aoAbrirMenu }: { aoAbrirMenu?: () => void }) {
  const t = useT();
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b bg-background/95 px-3 backdrop-blur md:gap-4 md:px-6">
      <div className="flex min-w-0 items-center gap-2">
        <MobileSidebar />
        {aoAbrirMenu ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden h-11 w-11 md:inline-flex"
            onClick={aoAbrirMenu}
            title={t("Abrir o menu")}
            aria-label={t("Abrir o menu")}
          >
            <List size={22} aria-hidden />
          </Button>
        ) : null}
        <TenantSwitcher />
      </div>
      <div className="flex min-w-0 flex-1 justify-center md:max-w-md">
        <SearchTrigger />
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <AnotacaoRapida />
        <AlertsBell />
      </div>
    </header>
  );
}
