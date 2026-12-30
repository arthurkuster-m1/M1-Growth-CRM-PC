"use client";

import { AgendaDosColegas } from "@/components/agenda/AgendaDosColegas";
import { AntiNoShowNasAutomacoes } from "@/components/agenda/AntiNoShowNasAutomacoes";
import { BlocoRecolhivel } from "@/components/agenda/BlocoRecolhivel";
import { DiasBloqueados } from "@/components/agenda/DiasBloqueados";
import { Bloqueios } from "@/components/agenda/essencial/Bloqueios";
import { HorasDaGrade } from "@/components/agenda/HorasDaGrade";
import { PrazosDePresenca } from "@/components/agenda/PrazosDePresenca";
import { Button } from "@/components/ui/button";

/** O que a agenda faz sem ninguém mexer: cada ajuste fica fechado até alguém precisar. */
export function MaisOpcoes({
  podeGerenciar,
  podeAdministrar,
  colegasPodemMexer,
  colegasPodemVer,
  aoAbrirTipos,
}: {
  podeGerenciar: boolean;
  podeAdministrar: boolean;
  colegasPodemMexer: boolean;
  colegasPodemVer: boolean;
  aoAbrirTipos: () => void;
}) {
  return (
    <div className="grid gap-3" data-testid="configurar-opcoes">
      <BlocoRecolhivel titulo="Feriados, folgas e dias extras" resumo="Dias diferentes da rotina">
        {podeGerenciar ? <Bloqueios completo /> : <DiasBloqueados podeEditar />}
      </BlocoRecolhivel>
      {podeGerenciar ? (
        <>
          <BlocoRecolhivel titulo="Para o cliente não faltar" resumo="Confirmação e lembrete">
            <AntiNoShowNasAutomacoes podeEditar />
          </BlocoRecolhivel>
          <BlocoRecolhivel
            titulo="Depois do atendimento"
            resumo="Quando perguntar se o cliente veio"
          >
            <PrazosDePresenca podeEditar />
          </BlocoRecolhivel>
          <BlocoRecolhivel
            titulo="Tela do atendimento"
            resumo="O roteiro que o atendente vê em cada tipo"
          >
            <div className="grid gap-3">
              <p className="text-base">
                Agora fica dentro de cada tipo de agendamento: toque em Editar no tipo e escolha o
                roteiro e o que aparece.
              </p>
              <Button
                type="button"
                variant="outline"
                className="h-11 w-fit rounded-full px-5"
                onClick={aoAbrirTipos}
              >
                Abrir os tipos
              </Button>
            </div>
          </BlocoRecolhivel>
          <BlocoRecolhivel titulo="Agenda dos colegas" resumo="Quem vê e quem mexe">
            <AgendaDosColegas
              ligadoInicial={colegasPodemMexer}
              verInicial={colegasPodemVer}
              podeMudar={podeAdministrar}
            />
          </BlocoRecolhivel>
        </>
      ) : null}
      <BlocoRecolhivel titulo="Horas que aparecem na tela" resumo="Só muda o que você vê">
        <HorasDaGrade />
      </BlocoRecolhivel>
    </div>
  );
}
