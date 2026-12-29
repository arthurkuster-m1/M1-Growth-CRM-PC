"use client";

import { AgendaDosColegas } from "@/components/agenda/AgendaDosColegas";
import { AntiNoShowNasAutomacoes } from "@/components/agenda/AntiNoShowNasAutomacoes";
import { BlocoRecolhivel } from "@/components/agenda/BlocoRecolhivel";
import { DiasBloqueados } from "@/components/agenda/DiasBloqueados";
import { EditorDasPaginasDeAtendimento } from "@/components/agenda/EditorDaPaginaDeAtendimento";
import { Bloqueios } from "@/components/agenda/essencial/Bloqueios";
import { HorasDaGrade } from "@/components/agenda/HorasDaGrade";
import { PrazosDePresenca } from "@/components/agenda/PrazosDePresenca";

/** O que a agenda faz sem ninguém mexer: cada ajuste fica fechado até alguém precisar. */
export function MaisOpcoes({
  podeGerenciar,
  podeAdministrar,
  colegasPodemMexer,
  colegasPodemVer,
}: {
  podeGerenciar: boolean;
  podeAdministrar: boolean;
  colegasPodemMexer: boolean;
  colegasPodemVer: boolean;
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
            <EditorDasPaginasDeAtendimento podeEditar />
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
