"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import { BlocoRecolhivel } from "@/components/agenda/BlocoRecolhivel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Gear } from "@/lib/ui/icons";

import { Bloqueios } from "./Bloqueios";
import { Mensagens } from "./Mensagens";
import { Profissionais } from "./Profissionais";
import { Servicos } from "./Servicos";

const ABAS = [
  ["servicos", "Serviços", Servicos],
  ["profissionais", "Profissionais", Profissionais],
  ["bloqueios", "Bloqueios", Bloqueios],
  ["mensagens", "WhatsApp", Mensagens],
] as const;

/** A configuração da Agenda no plano Essencial: o que se faz, quem faz e quando não dá. */
export function ConfiguracaoDoEssencial({ aberta = false }: { aberta?: boolean }) {
  // "/app/agenda?configurar=mensagens" (o aviso de WhatsApp desconectado) já abre na aba certa.
  const configurar = useSearchParams().get("configurar");
  const pedida = ABAS.find(([id]) => id === configurar)?.[0];
  const bloco = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (pedida) bloco.current?.scrollIntoView();
  }, [pedida]);
  return (
    <div
      ref={bloco}
      id="configuracao-da-agenda"
      className="scroll-mt-20"
      data-testid="configuracao-do-essencial"
    >
      <BlocoRecolhivel
        // Um atalho ("?configurar=…") clicado com a tela já aberta também abre o bloco.
        key={pedida ?? "sem-pedido"}
        grande
        inicialmenteAberto={aberta || pedida !== undefined}
        titulo="Configurar a agenda"
        resumo="Serviços, profissionais, bloqueios e mensagens no WhatsApp."
        icone={
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Gear size={22} weight="bold" aria-hidden />
          </span>
        }
      >
        <Tabs defaultValue={pedida ?? "servicos"}>
          <TabsList className="grid h-auto w-full grid-cols-2 rounded-2xl sm:max-w-2xl sm:grid-cols-4">
            {ABAS.map(([id, rotulo]) => (
              <TabsTrigger key={id} value={id} className="min-h-11 rounded-xl px-1 text-sm">
                {rotulo}
              </TabsTrigger>
            ))}
          </TabsList>
          {ABAS.map(([id, , Conteudo]) => (
            <TabsContent key={id} value={id} className="mt-4">
              <Conteudo />
            </TabsContent>
          ))}
        </Tabs>
      </BlocoRecolhivel>
    </div>
  );
}
