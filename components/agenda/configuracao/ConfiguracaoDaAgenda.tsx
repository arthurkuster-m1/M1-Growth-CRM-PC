"use client";

import { useSearchParams } from "next/navigation";
import * as React from "react";

import { BlocoRecolhivel } from "@/components/agenda/BlocoRecolhivel";
import { CARTAO } from "@/components/agenda/essencial/dados";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Gear } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { Atendentes } from "./Atendentes";
import { GoogleDaAgenda, type ConexaoComGoogle } from "./GoogleDaAgenda";
import { GuiaDaAgenda } from "./GuiaDaAgenda";
import { MaisOpcoes } from "./MaisOpcoes";
import { TiposDeAgendamento } from "./TiposDeAgendamento";

export interface PropsDaConfiguracao {
  /** Gerente ou acima: atendentes, tipos e as regras da empresa. */
  podeGerenciar: boolean;
  /** Administrador: convidar e mudar quem vê a agenda dos colegas. */
  podeAdministrar: boolean;
  colegasPodemMexer: boolean;
  colegasPodemVer: boolean;
  /** `null` = o plano não inclui o Google. */
  google: ConexaoComGoogle | null;
  fuso: string;
}

/**
 * Toda a configuração da Agenda no plano Completo: quem atende, o que dá para marcar, o Google e o
 * resto. O atendente comum só vê o que é dele.
 */
export function ConfiguracaoDaAgenda({
  recolhida = false,
  ...props
}: PropsDaConfiguracao & {
  /** No fim da própria Agenda ela nasce fechada; `?configurar=<aba>` já abre no lugar certo. */
  recolhida?: boolean;
}) {
  const { podeGerenciar, podeAdministrar, google, fuso } = props;
  const [guia, setGuia] = React.useState(false);
  const [aba, setAba] = React.useState<string | null>(null);
  const abas = [
    ...(podeGerenciar
      ? [
          {
            id: "atendentes",
            rotulo: "Atendentes",
            tela: <Atendentes podeConvidar={podeAdministrar} />,
          },
          { id: "tipos", rotulo: "Tipos", tela: <TiposDeAgendamento /> },
        ]
      : []),
    ...(google
      ? [{ id: "google", rotulo: "Google", tela: <GoogleDaAgenda google={google} /> }]
      : []),
    {
      id: "opcoes",
      rotulo: "Mais opções",
      tela: (
        <MaisOpcoes
          podeGerenciar={podeGerenciar}
          podeAdministrar={podeAdministrar}
          colegasPodemMexer={props.colegasPodemMexer}
          colegasPodemVer={props.colegasPodemVer}
          aoAbrirTipos={() => setAba("tipos")}
        />
      ),
    },
  ];
  const configurar = useSearchParams().get("configurar");
  const pedida = abas.find((a) => a.id === configurar)?.id;
  const [vista, setVista] = React.useState(pedida);
  // O endereço pediu outra aba: vale o pedido, e não a que a pessoa tinha aberto.
  if (vista !== pedida) {
    setVista(pedida);
    setAba(null);
  }
  const bloco = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    if (pedida && recolhida) bloco.current?.scrollIntoView();
  }, [pedida, recolhida]);

  const conteudo = (
    <div className="grid gap-4">
      {podeGerenciar ? (
        <div
          className={cn(
            CARTAO,
            "flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between",
          )}
        >
          <p className="text-sm">
            <span className="block font-semibold">Não sabe por onde começar?</span>
            <span className="text-muted-foreground">O guia mostra um passo de cada vez.</span>
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-11 shrink-0 rounded-full px-5"
            data-testid="abrir-guia-da-agenda"
            onClick={() => setGuia(true)}
          >
            Abrir o guia
          </Button>
        </div>
      ) : null}
      <Tabs value={aba ?? pedida ?? abas[0]!.id} onValueChange={setAba}>
        <TabsList className="grid h-auto w-full grid-cols-2 rounded-2xl sm:flex sm:w-fit">
          {abas.map((a) => (
            <TabsTrigger key={a.id} value={a.id} className="min-h-11 rounded-xl px-4 text-sm">
              {a.rotulo}
            </TabsTrigger>
          ))}
        </TabsList>
        {abas.map((a) => (
          <TabsContent key={a.id} value={a.id} className="mt-4">
            {a.tela}
          </TabsContent>
        ))}
      </Tabs>
      {guia ? (
        <GuiaDaAgenda
          google={google}
          podeConvidar={podeAdministrar}
          fuso={fuso}
          aoFechar={() => setGuia(false)}
        />
      ) : null}
    </div>
  );

  return (
    <div
      ref={bloco}
      id="configuracao-da-agenda"
      className="scroll-mt-20"
      data-testid="configuracao-da-agenda"
    >
      {recolhida ? (
        <BlocoRecolhivel
          key={pedida ?? "sem-pedido"}
          grande
          inicialmenteAberto={pedida !== undefined}
          titulo="Configurar a agenda"
          resumo={
            podeGerenciar
              ? "Atendentes, horários, tipos de agendamento e Google."
              : "Google, folgas e horas da tela."
          }
          icone={
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
              <Gear size={22} weight="bold" aria-hidden />
            </span>
          }
        >
          {conteudo}
        </BlocoRecolhivel>
      ) : (
        conteudo
      )}
    </div>
  );
}
