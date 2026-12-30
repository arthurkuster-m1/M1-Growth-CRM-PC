"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { useRoteiros } from "@/hooks/vendas/useRoteiros";
import { useEditarLicao } from "@/hooks/vendas/useTreinoDeVendas";
import { cn } from "@/lib/utils";
import { falasDaEtapa, textoDaLicaoSchema, type TextoDaLicao } from "@/lib/vendas/metodos";
import { roteiroPrincipal } from "@/lib/vendas/roteiros";
import {
  MOMENTOS,
  tecnicaNovaSchema,
  textoDaTecnicaSchema,
  type TecnicaNova,
  type TextoDaTecnica,
} from "@/lib/vendas/tecnicas";

import { CAMPO, Escolha, Janela, PRIMARIO, Rotulado, SECUNDARIO } from "./pecas";

type Texto = TextoDaLicao | TextoDaTecnica | TecnicaNova;

/** A mesma etapa, no roteiro que a empresa usa. */
export function NoRoteiro({ etapa }: { etapa: string }) {
  const roteiros = useRoteiros();
  const roteiro = roteiros.data ? roteiroPrincipal(roteiros.data) : undefined;
  const falas = roteiro ? falasDaEtapa(roteiro.etapas, etapa) : [];
  return (
    <div className="grid gap-1.5 rounded-xl border px-4 py-3">
      <h3 className="text-sm font-medium text-muted-foreground">
        No {roteiro?.pronto === false ? "seu roteiro" : "roteiro"}, entra em: {etapa}
      </h3>
      {falas.map((f, i) => (
        <p key={i} className="text-base leading-relaxed break-words">
          {f}
        </p>
      ))}
      <Link
        href="/app/vendas/roteiro"
        className="inline-flex min-h-11 w-fit items-center text-base font-semibold text-primary"
      >
        Abrir o roteiro
      </Link>
    </div>
  );
}

/**
 * A janela em que a agência edita uma lição ou uma técnica (que tem dois campos a mais). A técnica que ela criou tem
 * também o momento; sem `id`, é uma nova, e `aoSalvar` recebe o texto guardado.
 */
export function JanelaDaLicao({
  id: idDaLicao,
  texto,
  editada = false,
  titulo,
  descricao = "A mudança vale para todas as empresas da agência.",
  aoSalvar,
  aoApagar,
  aoFechar,
  outraAcao,
}: {
  id: string | null;
  texto: Texto;
  editada?: boolean;
  titulo?: string;
  descricao?: string;
  /** Depois de salvar. Sem ele, a janela fecha. */
  aoSalvar?: () => void;
  aoApagar?: () => void;
  aoFechar: () => void;
  outraAcao?: { rotulo: string; aoTocar: () => void };
}) {
  const editar = useEditarLicao();
  const [x, setX] = useState<Texto>(texto);
  const [apagando, setApagando] = useState(false);
  const daTecnica = "quando" in x ? x : null;
  const nova = "momento" in x ? x : null;
  const vale = (
    nova ? tecnicaNovaSchema : daTecnica ? textoDaTecnicaSchema : textoDaLicaoSchema
  ).safeParse(x).success;
  const gravar = (novo: Texto | null) =>
    editar.mutate(
      { id: idDaLicao, texto: novo },
      {
        onSuccess: () => {
          toast.success(
            novo
              ? daTecnica
                ? "Técnica salva."
                : "Lição salva."
              : nova
                ? "Técnica apagada."
                : "Voltou ao texto original.",
          );
          if (novo) (aoSalvar ?? aoFechar)();
          else (aoApagar ?? aoFechar)();
        },
      },
    );
  const campo = (
    rotulo: string,
    valor: string,
    maximo: number,
    linhas: number,
    aoMudar: (v: string) => void,
  ) => (
    <Rotulado rotulo={rotulo}>
      {(id) => (
        <textarea
          id={id}
          rows={linhas}
          value={valor}
          maxLength={maximo}
          onChange={(e) => aoMudar(e.target.value)}
          className={cn(CAMPO, "resize-y py-3")}
        />
      )}
    </Rotulado>
  );
  const errada = (i: number, novo: Partial<TextoDaLicao["certa"]>) =>
    setX({ ...x, erradas: x.erradas.map((e, k) => (k === i ? { ...e, ...novo } : e)) });
  return (
    <Janela
      titulo={titulo ?? (daTecnica ? "Editar técnica" : "Editar lição")}
      descricao={descricao}
      aoFechar={aoFechar}
      rodape={
        <>
          <button
            type="button"
            className={PRIMARIO}
            disabled={!vale || editar.isPending}
            onClick={() => gravar(x)}
          >
            {editar.isPending
              ? "Salvando…"
              : !vale
                ? "Preencha todos os campos"
                : daTecnica
                  ? "Salvar técnica"
                  : "Salvar lição"}
          </button>
          {editada ? (
            <button
              type="button"
              className={SECUNDARIO}
              disabled={editar.isPending}
              onClick={() => gravar(null)}
            >
              Voltar ao original
            </button>
          ) : null}
          {nova && idDaLicao ? (
            <button
              type="button"
              className={SECUNDARIO}
              disabled={editar.isPending}
              onClick={() => (apagando ? gravar(null) : setApagando(true))}
            >
              {apagando ? "Apagar mesmo?" : "Apagar técnica"}
            </button>
          ) : null}
          {outraAcao ? (
            <button
              type="button"
              className={SECUNDARIO}
              disabled={editar.isPending}
              onClick={outraAcao.aoTocar}
            >
              {outraAcao.rotulo}
            </button>
          ) : null}
        </>
      }
    >
      {nova ? (
        <Escolha
          rotulo="Momento da conversa"
          opcoes={MOMENTOS}
          valor={nova.momento}
          aoEscolher={(momento) => momento && setX({ ...nova, momento })}
        />
      ) : null}
      {campo("Nome", x.nome, 80, 1, (nome) => setX({ ...x, nome }))}
      {campo("A ideia em uma frase", x.ideia, 160, 2, (ideia) => setX({ ...x, ideia }))}
      {daTecnica ? (
        <>
          {campo("Quando usar", daTecnica.quando, 300, 2, (quando) =>
            setX({ ...daTecnica, quando }),
          )}
          {campo("Quando não usar", daTecnica.naoUse, 300, 2, (naoUse) =>
            setX({ ...daTecnica, naoUse }),
          )}
        </>
      ) : null}
      {campo("Explicação", x.explicacao, 1200, 8, (explicacao) => setX({ ...x, explicacao }))}
      {campo("Como falar", x.fale, 500, 3, (fale) => setX({ ...x, fale }))}
      {campo("O erro mais comum", x.evite, 400, 2, (evite) => setX({ ...x, evite }))}
      {campo("Exercício: a cena", x.cena, 400, 3, (cena) => setX({ ...x, cena }))}
      {campo("Resposta certa", x.certa.texto, 300, 3, (texto) =>
        setX({ ...x, certa: { ...x.certa, texto } }),
      )}
      {campo("Por que é a certa", x.certa.porque, 300, 2, (porque) =>
        setX({ ...x, certa: { ...x.certa, porque } }),
      )}
      {x.erradas.flatMap((e, i) => [
        <div key={`t${i}`}>
          {campo(`Resposta errada ${i + 1}`, e.texto, 300, 3, (texto) => errada(i, { texto }))}
        </div>,
        <div key={`p${i}`}>
          {campo(`Por que a errada ${i + 1} é pior`, e.porque, 300, 2, (porque) =>
            errada(i, { porque }),
          )}
        </div>,
      ])}
    </Janela>
  );
}
