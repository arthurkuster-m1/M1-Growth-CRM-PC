"use client";

import { BlocoRecolhivel } from "@/components/agenda/BlocoRecolhivel";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Gear } from "@/lib/ui/icons";

import { Bloqueios } from "./Bloqueios";
import { Profissionais } from "./Profissionais";
import { Servicos } from "./Servicos";

const ABAS = [
  ["servicos", "Serviços", Servicos],
  ["profissionais", "Profissionais", Profissionais],
  ["bloqueios", "Bloqueios", Bloqueios],
] as const;

/** A configuração da Agenda no plano Essencial: o que se faz, quem faz e quando não dá. */
export function ConfiguracaoDoEssencial({ aberta = false }: { aberta?: boolean }) {
  return (
    <div id="configuracao-da-agenda" data-testid="configuracao-do-essencial">
      <BlocoRecolhivel
        grande
        inicialmenteAberto={aberta}
        titulo="Configurar a agenda"
        resumo="Serviços, profissionais, horários e bloqueios."
        icone={
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <Gear size={22} weight="bold" aria-hidden />
          </span>
        }
      >
        <Tabs defaultValue="servicos">
          <TabsList className="grid h-auto w-full grid-cols-3 rounded-2xl sm:max-w-lg">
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
