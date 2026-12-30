"use client";

import { useState, type ReactNode } from "react";

import { AbasDeVisualizacao } from "@/components/motor/AbasDeVisualizacao";
import { BarraDeConsulta, type CampoDaBarra } from "@/components/motor/BarraDeConsulta";
import { BuscaEmLupa } from "@/components/motor/BuscaEmLupa";
import { ConfigurarVisualizacao } from "@/components/motor/ConfigurarVisualizacao";
import { MenuDaColuna } from "@/components/motor/MenuDaColuna";
import {
  TabelaDoMotor,
  type ColunaDoMotor,
  type LinhaFilha,
} from "@/components/motor/TabelaDoMotor";
import { useUsuarioSeguro } from "@/hooks/auth/AuthProvider";
import type { VisoesDaTela } from "@/hooks/motor/useVisoesDaTela";
import {
  OPERADORES_DO_TIPO,
  aplicarConsulta,
  type CampoConsultavel,
  type ConsultaDaTabela,
} from "@/lib/motor/consulta";
import { alternarVisibilidade, moverColuna, resolverColunas } from "@/lib/motor/layout";

/** Um campo que se filtra, ordena e agrupa. Com `opcoes`, o rótulo e a ordem saem delas. */
export type CampoDaTabela<T> = CampoConsultavel<T> &
  Pick<CampoDaBarra, "opcoes" | "daEquipe"> & { titulo: string };

interface Props<T> {
  visoes: VisoesDaTela;
  linhas: readonly T[];
  idDe: (linha: T) => string;
  colunas: ColunaDoMotor<T>[];
  campos: CampoDaTabela<T>[];
  /** "AAAA-MM-DD": o que "hoje" quer dizer nos filtros de data. */
  hoje: string;
  busca: { valor: string; aoMudar: (v: string) => void; placeholder: string };
  rotuloDaTabela: string;
  vazio: ReactNode;
  filhasDe?: (linha: T) => readonly LinhaFilha[] | null;
  acoesDaLinha?: (linha: T) => ReactNode;
  fimDoCabecalho?: ReactNode;
  /** A tabela sozinha, sem abas, busca nem filtros (ex.: aberta num item só). */
  soTabela?: boolean;
}

/** Os campos com o rótulo e a ordem das opções: quem escreve a tela só declara as opções. */
export function comOpcoes<T>(campos: readonly CampoDaTabela<T>[]): CampoDaTabela<T>[] {
  return campos.map((c) =>
    c.opcoes
      ? {
          rotuloDoValor: (v) => c.opcoes!.find((o) => o.id === v)?.rotulo ?? v,
          ordemDoValor: (v) => c.opcoes!.findIndex((o) => o.id === v),
          ...c,
        }
      : c,
  );
}

const diaBR = (d: string) => d.slice(0, 10).split("-").reverse().join("/");

/** O título de um grupo de datas: o dia, a semana ou o mês. */
function rotuloDoPeriodo(chave: string, por: ConsultaDaTabela["agruparPor"]): string {
  if (por === "mes") return chave.slice(0, 7).split("-").reverse().join("/");
  return por === "semana" ? `Semana de ${diaBR(chave)}` : diaBR(chave);
}

/**
 * A TABELA ESTILO NOTION COMPLETA, numa peça só: as abas, a busca, filtrar, ordenar e agrupar, as
 * colunas que se mostram, escondem, arrastam e alargam, e (se a tela quiser) itens dentro de itens.
 * A tela declara colunas e campos; quem guarda as escolhas é `useVisoesDaTela`.
 */
export function TabelaComVisoes<T>({
  visoes,
  linhas,
  idDe,
  colunas,
  campos: declarados,
  hoje,
  busca,
  rotuloDaTabela,
  vazio,
  filhasDe,
  acoesDaLinha,
  fimDoCabecalho,
  soTabela = false,
}: Props<T>) {
  const eu = useUsuarioSeguro()?.id;
  const [configurando, setConfigurando] = useState(false);
  const [filtrando, setFiltrando] = useState(false);
  const { preferencias, atualizar } = visoes;
  const campos = comOpcoes(declarados);
  const consulta: ConsultaDaTabela = soTabela
    ? { ordenacao: preferencias.ordenacao }
    : {
        filtros: preferencias.filtros,
        ordenacao: preferencias.ordenacao,
        agrupar: preferencias.agrupar,
        agruparPor: preferencias.agruparPor,
        ordemDosGrupos: preferencias.ordemDosGrupos,
      };
  const mudar = (parte: Partial<ConsultaDaTabela>) =>
    visoes.mudarConsulta({
      filtros: preferencias.filtros,
      ordenacao: preferencias.ordenacao,
      agrupar: preferencias.agrupar,
      agruparPor: preferencias.agruparPor,
      ordemDosGrupos: preferencias.ordemDosGrupos,
      ...parte,
    });
  const resultado = aplicarConsulta(linhas, campos, consulta, { hoje, eu });
  const grupoPorData = campos.find((c) => c.id === consulta.agrupar)?.tipo === "data";
  const resolvidas = resolverColunas(colunas, preferencias);
  const mover = (movido: string, alvo: string) =>
    atualizar((p) => ({
      ...p,
      ordem: moverColuna(
        resolvidas.filter((c) => !c.fixa).map((c) => c.id),
        movido,
        alvo,
      ),
    }));

  return (
    <>
      {soTabela ? null : (
        <div className="rounded-2xl border bg-card px-2 py-1.5">
          <AbasDeVisualizacao
            abas={visoes.abas}
            ativaId={visoes.ativaId}
            podeEditar={visoes.podeEditar}
            tipos={["tabela"]}
            duasLinhasNoCelular
            aoEscolher={visoes.irPara}
            aoCriar={(nome) => void visoes.criar(nome)}
            modelos={visoes.apagadas}
            aoCriarModelo={visoes.trazerDeVolta}
            aoConfigurar={() => setConfigurando(true)}
            aoReordenar={visoes.reordenar}
            direita={
              <div className="flex shrink-0 items-center gap-1 max-md:justify-end">
                <BuscaEmLupa
                  valor={busca.valor}
                  aoMudar={busca.aoMudar}
                  placeholder={busca.placeholder}
                />
                <BarraDeConsulta
                  salvamento={visoes.salvamento}
                  campos={campos.map(({ id, titulo, tipo, opcoes }) => ({
                    id,
                    titulo,
                    tipo,
                    ...(opcoes ? { opcoes } : {}),
                  }))}
                  consulta={consulta}
                  aoMudar={visoes.mudarConsulta}
                  painelDeFiltro={{ aberto: filtrando, aoMudar: setFiltrando }}
                />
              </div>
            }
          />
        </div>
      )}

      <TabelaDoMotor
        planilha
        linhas={resultado.linhas}
        idDe={idDe}
        colunas={resolvidas.filter((c) => c.visivel)}
        grupos={resultado.grupos?.map((g) => ({
          chave: g.chave || "__vazio",
          titulo: (
            <strong>
              {g.chave === ""
                ? "Sem valor"
                : grupoPorData
                  ? rotuloDoPeriodo(g.chave, consulta.agruparPor)
                  : g.rotulo}
            </strong>
          ),
          linhas: g.linhas,
        }))}
        filhasDe={filhasDe}
        acoesDaLinha={acoesDaLinha}
        fimDoCabecalho={fimDoCabecalho}
        ordenacao={preferencias.ordenacao}
        menuDaColuna={(c, titulo) => {
          const campo = campos.find((x) => x.id === c.id);
          const primeira = preferencias.ordenacao?.[0];
          return (
            <MenuDaColuna
              titulo={titulo}
              aoOcultar={
                c.fixa || c.semOcultar
                  ? undefined
                  : () => atualizar((p) => alternarVisibilidade(p, resolvidas, c.id))
              }
              aoLarguraPadrao={
                preferencias.larguras?.[c.id]
                  ? () =>
                      atualizar((p) => ({
                        ...p,
                        larguras: Object.fromEntries(
                          Object.entries(p.larguras ?? {}).filter(([id]) => id !== c.id),
                        ),
                      }))
                  : undefined
              }
              ordenacao={
                campo
                  ? {
                      atual: primeira?.campo === c.id ? primeira.direcao : null,
                      aoEscolher: (direcao) =>
                        mudar({ ordenacao: direcao ? [{ campo: c.id, direcao }] : undefined }),
                    }
                  : undefined
              }
              aoFiltrar={
                campo && !soTabela
                  ? () => {
                      mudar({
                        filtros: [
                          ...(preferencias.filtros ?? []),
                          { campo: c.id, operador: OPERADORES_DO_TIPO[campo.tipo][0]! },
                        ],
                      });
                      setFiltrando(true);
                    }
                  : undefined
              }
              agrupamento={
                campo && !soTabela
                  ? {
                      ativo: preferencias.agrupar === c.id,
                      aoAlternar: () =>
                        mudar({ agrupar: preferencias.agrupar === c.id ? undefined : c.id }),
                    }
                  : undefined
              }
            />
          );
        }}
        aoMoverColuna={mover}
        aoRedimensionarColuna={(id, largura) =>
          atualizar((p) => ({ ...p, larguras: { ...p.larguras, [id]: largura } }))
        }
        aoReordenar={() => undefined}
        podeReordenar={false}
        rotuloDaTabela={rotuloDaTabela}
        vazio={vazio}
      />

      <ConfigurarVisualizacao
        key={visoes.ativaId}
        aberto={configurando}
        aoFechar={() => setConfigurando(false)}
        nome={visoes.nome}
        tipo="tabela"
        tipos={["tabela"]}
        podeEditar={visoes.editavel}
        ehPadrao={visoes.ehDeFabrica}
        podeApagarPadrao={Boolean(visoes.apagar)}
        aoArquivar={visoes.arquivar}
        aoRenomear={visoes.renomear}
        aoTrocarTipo={() => undefined}
        aoMoverAba={visoes.mover}
        podeMoverAba={visoes.podeMover}
        propriedades={resolvidas.map((c) => ({
          id: c.id,
          titulo: c.titulo,
          icone: c.icone,
          visivel: c.visivel,
          obrigatoria: c.fixa || c.semOcultar,
        }))}
        aoMover={mover}
        aoAlternar={(id) => atualizar((p) => alternarVisibilidade(p, resolvidas, id))}
        aoMostrarTodas={(mostrar) =>
          atualizar((p) => ({
            ...p,
            visiveis: Object.fromEntries(
              resolvidas.filter((c) => !c.fixa && !c.semOcultar).map((c) => [c.id, mostrar]),
            ),
          }))
        }
        aoApagar={visoes.apagar}
      />
    </>
  );
}
