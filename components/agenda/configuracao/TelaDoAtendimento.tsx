"use client";

import * as React from "react";

import { Pilula, Rotulo } from "@/components/agenda/essencial/Partes";
import { Button } from "@/components/ui/button";
import { SeletorEmPopup } from "@/components/ui/SeletorEmPopup";
import { ApresentacaoDoTipo } from "@/components/vendas/apresentacao/ApresentacaoDoTipo";
import { JanelaDoRoteiro } from "@/components/vendas/roteiros/JanelaDoRoteiro";
import { PreviaDaReuniao } from "@/components/vendas/treino/ModoReuniao";
import { useRoteiros, type TelaDoTipo } from "@/hooks/vendas/useRoteiros";
import { ROTULO_DO_MODELO, modeloDoAtendimento } from "@/lib/agenda/atendimentos";
import { padraoDoModelo } from "@/lib/agenda/modelos-de-atendimento";
import { PencilSimple, Play, Plus } from "@/lib/ui/icons";
import { ROTEIRO_BASICO } from "@/lib/vendas/roteiros-prontos";
import { roteirosNaTela, type RoteiroNaTela } from "@/lib/vendas/roteiros";

import { BlocoRecolhivel } from "../BlocoRecolhivel";

const telaPadrao = (modelo: TelaDoTipo["modelo"]): TelaDoTipo => ({
  modelo,
  blocos: padraoDoModelo(modelo).blocos,
  roteiro_id: modelo === "vendas" ? ROTEIRO_BASICO : null,
});

/**
 * A TELA DO ATENDIMENTO, dentro do tipo de agendamento: qual roteiro aparece na reunião e o que mais a pessoa vê.
 * O roteiro é o de Vendas › Roteiro: aqui se escolhe, se edita e se cria, sem cópia.
 */
export function TelaDoAtendimento({
  tipoId,
  nome,
  valor,
  aoMudar,
}: {
  /** `null` = o tipo ainda não foi salvo. */
  tipoId: string | null;
  nome: string;
  /** `null` = ninguém mexeu: vale o que está gravado ou, no tipo novo, o que o nome sugere. */
  valor: TelaDoTipo | null;
  aoMudar: (t: TelaDoTipo) => void;
}) {
  const consulta = useRoteiros();
  const [janela, setJanela] = React.useState<{ roteiro: RoteiroNaTela | null } | null>(null);
  const [vendo, setVendo] = React.useState(false);

  if (consulta.isPending)
    return (
      <Rotulo titulo="Tela do atendimento">
        <span className="text-base text-muted-foreground">Carregando…</span>
      </Rotulo>
    );
  if (!consulta.data)
    return (
      <Rotulo titulo="Tela do atendimento">
        <span className="text-base">Não foi possível abrir os roteiros.</span>
        <Button
          type="button"
          variant="outline"
          className="h-11 w-fit rounded-full"
          onClick={() => void consulta.refetch()}
        >
          Tentar de novo
        </Button>
      </Rotulo>
    );

  const { meus, prontos } = roteirosNaTela(consulta.data);
  const gravado = tipoId ? consulta.data.modelos[tipoId] : undefined;
  const tela: TelaDoTipo =
    valor ??
    (gravado
      ? { modelo: gravado.modelo, blocos: gravado.blocos, roteiro_id: gravado.roteiro_id ?? null }
      : telaPadrao(modeloDoAtendimento({ nome })));
  const roteiro = [...meus, ...prontos].find((r) => r.id === tela.roteiro_id) ?? null;
  const usar = (id: string | null) =>
    aoMudar({ ...tela, roteiro_id: id, blocos: { ...tela.blocos, roteiro: id !== null } });
  const caixas = [
    roteiro && {
      id: "roteiro" as const,
      rotulo: "Modo reunião",
      dica: "O botão que passa o roteiro, uma etapa por vez.",
    },
    {
      id: "anotacoes" as const,
      rotulo: "Anotações",
      dica: "O espaço para escrever o que foi falado.",
    },
    {
      id: "oportunidade" as const,
      rotulo: "Oportunidade e venda",
      dica: "A oportunidade, a venda e as parcelas.",
    },
    tela.modelo === "vendas" && {
      id: "ia" as const,
      rotulo: "Responder objeções",
      dica: "O que responder ao que o cliente falou.",
    },
  ].filter((x) => x !== null && x !== false);

  return (
    <section
      aria-label="Tela do atendimento"
      data-testid="tela-do-atendimento"
      className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5 rounded-2xl border border-border p-4"
    >
      <div>
        <h3 className="text-base font-semibold">Tela do atendimento</h3>
        <p className="text-sm text-muted-foreground">
          O que aparece para quem atende, na hora da reunião.
        </p>
      </div>
      <Rotulo titulo="Que atendimento é este">
        <div className="flex flex-wrap gap-2">
          {(["vendas", "padrao"] as const).map((id) => (
            <Pilula
              key={id}
              ligada={tela.modelo === id}
              aoClicar={() => id !== tela.modelo && aoMudar(telaPadrao(id))}
            >
              {ROTULO_DO_MODELO[id]}
            </Pilula>
          ))}
        </div>
      </Rotulo>
      <Rotulo titulo="Roteiro">
        <SeletorEmPopup
          rotulo="Roteiro"
          className="min-h-11 text-base"
          valor={tela.roteiro_id ?? ""}
          rotuloVazio="Sem roteiro"
          opcoes={[
            ...meus.map((r) => ({ id: r.id, rotulo: r.nome })),
            ...prontos.map((r) => ({ id: r.id, rotulo: `${r.nome} (modelo pronto)` })),
          ]}
          aoEscolher={(id) => usar(id || null)}
        />
        {roteiro && roteiro.etapas.length > 0 ? (
          <ol className="flex flex-wrap gap-1.5" aria-label="Etapas do roteiro">
            {roteiro.etapas.map((e, i) => (
              <li key={i} className="rounded-lg bg-secondary px-2.5 py-1 text-sm">
                {i + 1}. {e.titulo || "Sem título"}
              </li>
            ))}
          </ol>
        ) : null}
        <div className="flex flex-wrap gap-2">
          {roteiro ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 gap-2 rounded-full"
              onClick={() => setJanela({ roteiro })}
            >
              <PencilSimple size={16} aria-hidden />
              {roteiro.pronto ? "Adaptar este modelo" : "Editar roteiro"}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            className="h-11 gap-2 rounded-full"
            onClick={() => setJanela({ roteiro: null })}
          >
            <Plus size={16} aria-hidden />
            Criar roteiro
          </Button>
          {roteiro && roteiro.etapas.length > 0 && tela.blocos.roteiro ? (
            <Button
              type="button"
              variant="outline"
              className="h-11 gap-2 rounded-full"
              onClick={() => setVendo(true)}
            >
              <Play size={16} aria-hidden />
              Ver como fica
            </Button>
          ) : null}
        </div>
      </Rotulo>
      <Rotulo titulo="O que mais aparece">
        <ul className="grid gap-2 sm:grid-cols-2">
          {caixas.map((b) => (
            <li key={b.id}>
              <label className="flex h-full min-h-14 cursor-pointer items-center gap-3 rounded-xl border border-border px-3 py-2">
                <input
                  type="checkbox"
                  className="size-5 shrink-0"
                  checked={tela.blocos[b.id]}
                  onChange={(e) =>
                    aoMudar({ ...tela, blocos: { ...tela.blocos, [b.id]: e.target.checked } })
                  }
                />
                <span className="text-sm">
                  <span className="block text-base font-medium">{b.rotulo}</span>
                  <span className="text-muted-foreground">{b.dica}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </Rotulo>
      {roteiro && tela.blocos.roteiro ? (
        tipoId ? (
          <BlocoRecolhivel
            titulo="Slides da reunião"
            resumo="O que o cliente vê enquanto você fala"
          >
            <ApresentacaoDoTipo tipo={tipoId} etapas={roteiro.etapas} />
          </BlocoRecolhivel>
        ) : (
          <p className="rounded-xl bg-secondary/50 px-3 py-2 text-sm">
            Quer mostrar slides? Salve o tipo e abra de novo para enviar o PDF.
          </p>
        )
      ) : null}
      {janela ? (
        <JanelaDoRoteiro
          roteiro={janela.roteiro}
          meus={meus}
          prontos={prontos}
          aoFechar={() => setJanela(null)}
          aoSalvar={(id) => {
            setJanela(null);
            if (id !== tela.roteiro_id) usar(id);
          }}
        />
      ) : null}
      {vendo && roteiro ? (
        <PreviaDaReuniao
          tipo={tipoId}
          titulo={nome.trim() || "Reunião"}
          etapas={roteiro.etapas}
          vendas={tela.modelo === "vendas" && tela.blocos.ia}
          aoFechar={() => setVendo(false)}
        />
      ) : null}
    </section>
  );
}
