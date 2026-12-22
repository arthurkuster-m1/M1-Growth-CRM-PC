"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { useContextoDasPecas } from "@/components/conteudo/ArquivoParaIa";
import { baixarArquivos } from "@/components/conteudo/baixar";
import { ImportarIdeias } from "@/components/conteudo/ImportarIdeias";
import { opcoesDeLinha, SeletorDaLinha } from "@/components/conteudo/LinhaEditorial";
import {
  BotaoDaBarra,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  CartaoVazio,
  EtiquetaDoStatus,
  IconeDoCanal,
  IdDaPeca,
} from "@/components/conteudo/Pecas";
import { AcoesDaColecao } from "@/components/marketing/campanhas/AcoesDaColecao";
import {
  ColecaoDaCampanha,
  type CampoDaColecao,
  type ModeloDeVisao,
} from "@/components/marketing/campanhas/ColecaoDaCampanha";
import { AcaoEmMassa } from "@/components/motor/BarraDeSelecao";
import { CelulaDeDia } from "@/components/motor/CelulaDeDia";
import { CelulaDeTexto } from "@/components/motor/CelulaDeTexto";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { LinhaDeCriacaoRapida } from "@/components/motor/LinhaDeCriacaoRapida";
import { SeletorDeOpcao } from "@/components/motor/SeletorDeOpcao";
import { SeletorMultiplo } from "@/components/motor/SeletorMultiplo";
import type { ColunaDoMotor } from "@/components/motor/TabelaDoMotor";
import { useAcoesDasPecas, usePecas } from "@/hooks/conteudo/usePecas";
import {
  OPCOES_DE_CANAL,
  OPCOES_DE_FORMATO,
  OPCOES_DE_ORIGEM,
  OPCOES_DE_PRIORIDADE,
  OPCOES_DE_STATUS,
  codigoDaPeca,
  opcaoDe,
  textoAberto,
  type CanalDaPeca,
  type EdicaoDaPeca,
  type PecaResumida,
  type StatusDaPeca,
} from "@/lib/conteudo/pecas";
import { agruparDesfazer } from "@/lib/motor/desfazer";
import { lacunaAcabou, renumerar } from "@/lib/motor/ordem";
import { ArrowRight, DownloadSimple, Plus, UploadSimple } from "@/lib/ui/icons";

const PRONTAS_DOS_CONTEUDOS: ModeloDeVisao[] = [
  {
    id: "por-status",
    nome: "Por status",
    descricao: "Tudo separado pela etapa em que está.",
    config: { agrupar: "status" },
  },
  {
    id: "semana",
    nome: "Desta semana",
    descricao: "O que está previsto para esta semana, por data.",
    config: {
      filtros: [{ campo: "data", operador: "periodo", valor: "esta_semana" }],
      ordenacao: [{ campo: "data", direcao: "asc" }],
    },
  },
  {
    id: "aprovacao",
    nome: "Esperando aprovação",
    descricao: "O que foi enviado e ainda não teve resposta.",
    config: { filtros: [{ campo: "status", operador: "e", valor: ["em_revisao"] }] },
  },
];
const PRONTAS_DAS_IDEIAS: ModeloDeVisao[] = [
  {
    id: "por-linha",
    nome: "Por linha editorial",
    descricao: "As ideias separadas por tema.",
    config: { agrupar: "linha" },
  },
  {
    id: "por-prioridade",
    nome: "Por prioridade",
    descricao: "As mais importantes primeiro.",
    config: { agrupar: "prioridade" },
  },
];

type Opcoes = Parameters<typeof SeletorDeOpcao>[0]["opcoes"];

/**
 * A TABELA DAS PEÇAS, em dois recortes: "ideias" (o Banco de ideias, com "Virar peça") e "conteudos"
 * (do rascunho ao que está no ar). Motor das Tarefas: edição na célula, em massa, arrastar e Ctrl+Z.
 */
export function TabelaDePecas({ modo }: { modo: "ideias" | "conteudos" }) {
  const { pecas: todas, linhas, canais, podeEditar, carregando, erro, tentarDeNovo } = usePecas();
  const { criar, editar, mudarStatus, trocarStatus, apagar, comTextoAberto, buscarInteiras } =
    useAcoesDasPecas();
  const contextoDe = useContextoDasPecas(podeEditar);
  const router = useRouter();
  const [criando, setCriando] = useState(false);
  const [importando, setImportando] = useState(false);

  if (carregando) return <CartaoCarregando />;
  if (erro) return <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />;

  const deIdeias = modo === "ideias";
  const pecas = todas.filter((p) => (p.status === "ideia") === deIdeias);
  const opcoesLinha = opcoesDeLinha(
    linhas,
    todas.map((p) => p.linha_editorial),
  );
  const mudar = (id: string, patch: EdicaoDaPeca) => void editar(id, patch);
  const endereco = (id: string) => `/app/conteudo/conteudos/${id}?de=${modo}`;

  async function virarPeca(ids: string[]) {
    await agruparDesfazer("Virar peça", async () => {
      const deram = await Promise.all(ids.map((id) => mudarStatus(id, "virar_peca")));
      const n = deram.filter(Boolean).length;
      if (n > 0) {
        toast.success(
          n === 1
            ? "Virou peça. Ela está em Conteúdos, como rascunho."
            : `${n} ideias viraram peças. Elas estão em Conteúdos, como rascunho.`,
        );
      }
    });
  }

  async function mudarEtapa(ids: string[], para: StatusDaPeca) {
    await agruparDesfazer("Status", async () => {
      const deram = await Promise.all(ids.map((id) => trocarStatus(id, para)));
      const n = deram.filter(Boolean).length;
      if (n === 0) return;
      if (para === "em_revisao") {
        toast.success(n === 1 ? "Enviada para aprovação." : `${n} enviadas para aprovação.`);
      } else if (para === "ideia") {
        toast.success(n === 1 ? "Voltou para o Banco de ideias." : `${n} no Banco de ideias.`);
      }
    });
  }

  async function baixarSelecionadas(ids: string[]) {
    const inteiras = await buscarInteiras(ids);
    if (!inteiras) return;
    await baixarArquivos(
      inteiras.map((d) => ({ peca: d.peca, contexto: contextoDe(d.peca, d.gancho_id) })),
    );
  }

  async function novaPeca() {
    setCriando(true);
    const nova = await criar({ titulo: "Nova peça", status: "rascunho" });
    setCriando(false);
    if (nova) router.push(endereco(nova.id));
  }

  /** Grava a posição; quando não cabe mais nada entre as vizinhas, reespaça a lista inteira. */
  function mudarPosicao(id: string, position: number) {
    const ordem = pecas
      .map((p) => (p.id === id ? { id, position } : { id: p.id, position: p.position }))
      .sort((a, b) => a.position - b.position);
    const i = ordem.findIndex((p) => p.id === id);
    const apertou =
      lacunaAcabou(ordem[i - 1]?.position, position) ||
      lacunaAcabou(position, ordem[i + 1]?.position);
    if (!apertou) return mudar(id, { position });
    const novas = renumerar(ordem.map((p) => p.position));
    void agruparDesfazer("Ordem", () =>
      Promise.all(ordem.map((p, k) => editar(p.id, { position: novas[k]! }))),
    );
  }

  const selecao = (
    campo: "formato" | "origem" | "prioridade",
    titulo: string,
    opcoes: Opcoes,
    editavel: (p: PecaResumida) => boolean,
    largura: number,
    padrao = true,
  ): ColunaDoMotor<PecaResumida> => ({
    id: campo,
    titulo,
    largura,
    padrao,
    celula: (p) => {
      const o = opcoes.find((x) => x.id === p[campo]);
      return (
        <SeletorDeOpcao
          opcoes={opcoes}
          valorId={p[campo] ?? undefined}
          podeEditar={podeEditar && editavel(p)}
          rotulo={titulo}
          aoEscolher={(v) => mudar(p.id, { [campo]: v } as EdicaoDaPeca)}
          aoLimpar={() => mudar(p.id, { [campo]: null } as EdicaoDaPeca)}
        >
          {o ? (
            <Etiqueta cor={o.cor}>{o.rotulo}</Etiqueta>
          ) : (
            <span className="text-sm text-muted-foreground">—</span>
          )}
        </SeletorDeOpcao>
      );
    },
  });
  const sempre = () => true;
  const seAberta = (p: PecaResumida) => textoAberto(p.status);

  const titulo: ColunaDoMotor<PecaResumida> = {
    id: "titulo",
    titulo: deIdeias ? "Ideia" : "Conteúdo",
    largura: 340,
    semOcultar: true,
    celula: (p) => (
      <div className="flex min-w-0 items-center gap-1 max-md:flex-wrap">
        <IdDaPeca peca={p} className="max-md:min-h-11" />
        <div className="min-w-0 flex-1 max-md:order-last max-md:basis-full">
          <CelulaDeTexto
            valor={p.titulo}
            rotulo="Título"
            podeEditar={podeEditar && textoAberto(p.status)}
            aoSalvar={(v) => mudar(p.id, { titulo: v })}
            className="max-md:whitespace-normal"
          />
        </div>
        <Link
          href={endereco(p.id)}
          className="inline-flex h-7 shrink-0 items-center rounded-md border bg-card px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase hover:bg-secondary hover:text-foreground max-md:h-11 max-md:px-3"
        >
          Abrir
        </Link>
      </div>
    ),
  };
  const linha: ColunaDoMotor<PecaResumida> = {
    id: "linha",
    titulo: "Linha editorial",
    largura: 190,
    celula: (p) => (
      <SeletorDaLinha
        valor={p.linha_editorial}
        opcoes={opcoesLinha}
        podeEditar={podeEditar}
        aoMudar={(l) => mudar(p.id, { linha_editorial: l })}
      />
    ),
  };
  const redes: ColunaDoMotor<PecaResumida> = {
    id: "canais",
    titulo: "Redes",
    largura: 210,
    celula: (p) =>
      podeEditar && textoAberto(p.status) ? (
        <SeletorMultiplo
          opcoes={OPCOES_DE_CANAL.filter((c) => canais.includes(c.id) || p.canais.includes(c.id))}
          valorIds={p.canais}
          podeEditar
          rotulo="Redes"
          aoMudar={(ids) => mudar(p.id, { canais: ids as CanalDaPeca[] })}
        />
      ) : (
        <span
          className="flex gap-1.5 px-2"
          title={p.canais.map((c) => opcaoDe(OPCOES_DE_CANAL, c)?.rotulo).join(", ")}
        >
          {p.canais.length === 0 ? "—" : p.canais.map((c) => <IconeDoCanal key={c} canal={c} />)}
        </span>
      ),
  };
  const formato = selecao("formato", "Formato", OPCOES_DE_FORMATO, seAberta, 150);
  const origem = selecao("origem", "Origem", OPCOES_DE_ORIGEM, sempre, 180, deIdeias);
  const prioridade = selecao(
    "prioridade",
    "Prioridade",
    OPCOES_DE_PRIORIDADE,
    sempre,
    130,
    deIdeias,
  );

  const colunas: ColunaDoMotor<PecaResumida>[] = deIdeias
    ? [
        titulo,
        linha,
        origem,
        prioridade,
        { ...formato, padrao: false },
        { ...redes, padrao: false },
        {
          id: "virar",
          titulo: "Produzir",
          largura: 150,
          celula: (p) => (
            <button
              type="button"
              onClick={() => void virarPeca([p.id])}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap hover:bg-secondary max-md:h-11 max-md:text-sm"
            >
              Virar peça
              <ArrowRight size={12} weight="bold" aria-hidden />
            </button>
          ),
        },
      ]
    : [
        titulo,
        {
          id: "status",
          titulo: "Status",
          largura: 150,
          celula: (p) => (
            <SeletorDeOpcao
              opcoes={OPCOES_DE_STATUS}
              valorId={p.status}
              podeEditar={podeEditar}
              rotulo="Status"
              aoEscolher={(s) => {
                if (s !== p.status) void mudarEtapa([p.id], s as StatusDaPeca);
              }}
            >
              <EtiquetaDoStatus status={p.status} />
            </SeletorDeOpcao>
          ),
        },
        {
          id: "data",
          titulo: "Data",
          largura: 140,
          celula: (p) => (
            <CelulaDeDia
              valor={p.data_prevista}
              tag="pt-BR"
              rotulo="Data prevista"
              podeEditar={podeEditar}
              aoSalvar={(d) => mudar(p.id, { data_prevista: d })}
            />
          ),
        },
        formato,
        redes,
        linha,
        ...(podeEditar ? [origem, prioridade] : []),
      ];

  const lista = (o: readonly { id: string; rotulo: string }[]) => [...o];
  const ordemEm =
    (o: readonly { id: string }[]) =>
    (v: unknown): number =>
      o.findIndex((x) => x.id === v);
  const campos: CampoDaColecao<PecaResumida>[] = [
    { id: "titulo", titulo: titulo.titulo, tipo: "texto", valorDe: (p) => p.titulo },
    { id: "numero", titulo: "ID", tipo: "texto", valorDe: (p) => codigoDaPeca(p) },
    ...(deIdeias
      ? []
      : ([
          {
            id: "status",
            titulo: "Status",
            tipo: "opcao",
            valorDe: (p) => p.status,
            opcoes: lista(OPCOES_DE_STATUS.filter((o) => o.id !== "ideia")),
            ordemDoValor: ordemEm(OPCOES_DE_STATUS),
          },
          { id: "data", titulo: "Data", tipo: "data", valorDe: (p) => p.data_prevista },
        ] as CampoDaColecao<PecaResumida>[])),
    {
      id: "linha",
      titulo: "Linha editorial",
      tipo: "opcao",
      valorDe: (p) => p.linha_editorial,
      opcoes: opcoesLinha,
    },
    {
      id: "formato",
      titulo: "Formato",
      tipo: "opcao",
      valorDe: (p) => p.formato,
      opcoes: lista(OPCOES_DE_FORMATO),
      ordemDoValor: ordemEm(OPCOES_DE_FORMATO),
    },
    {
      id: "canais",
      titulo: "Redes",
      tipo: "multi",
      valorDe: (p) => p.canais,
      opcoes: lista(OPCOES_DE_CANAL),
      ordemDoValor: ordemEm(OPCOES_DE_CANAL),
    },
    ...(podeEditar
      ? ([
          {
            id: "origem",
            titulo: "Origem",
            tipo: "opcao",
            valorDe: (p) => p.origem,
            opcoes: lista(OPCOES_DE_ORIGEM),
            ordemDoValor: ordemEm(OPCOES_DE_ORIGEM),
          },
          {
            id: "prioridade",
            titulo: "Prioridade",
            tipo: "opcao",
            valorDe: (p) => p.prioridade,
            opcoes: lista(OPCOES_DE_PRIORIDADE),
            ordemDoValor: ordemEm(OPCOES_DE_PRIORIDADE),
          },
        ] as CampoDaColecao<PecaResumida>[])
      : []),
  ];

  const emMassa = (rotulo: string, campo: keyof EdicaoDaPeca, opcoes: Opcoes, aberto = false) => ({
    rotulo,
    opcoes: [...opcoes],
    aplicar: async (ids: string[], valor: string) => {
      const alvo = aberto ? comTextoAberto(ids) : ids;
      if (alvo.length < ids.length) {
        toast.info(
          `${ids.length - alvo.length} com o texto travado (já enviadas ou aprovadas) ficaram como estavam.`,
        );
      }
      await agruparDesfazer(rotulo, () =>
        Promise.all(alvo.map((id) => editar(id, { [campo]: valor } as EdicaoDaPeca))),
      );
    },
  });

  if (!podeEditar && pecas.length === 0) {
    return (
      <CartaoVazio titulo="Nada por aqui ainda">
        Os conteúdos aparecem aqui assim que a agência enviar o primeiro para a sua aprovação.
      </CartaoVazio>
    );
  }

  return (
    <section className={`${CARTAO} grid grid-cols-1 gap-4`}>
      {importando ? <ImportarIdeias aoFechar={() => setImportando(false)} /> : null}
      <ColecaoDaCampanha
        tela={deIdeias ? "conteudo-ideias" : "conteudo-pecas"}
        tabelaComAbas={{ modelos: deIdeias ? PRONTAS_DAS_IDEIAS : PRONTAS_DOS_CONTEUDOS }}
        acoesDaBarra={
          !podeEditar ? null : deIdeias ? (
            <BotaoDaBarra
              icone={<UploadSimple size={16} aria-hidden />}
              rotulo="Importar ideias"
              aoClicar={() => setImportando(true)}
            />
          ) : (
            <BotaoDaBarra
              principal
              icone={<Plus size={16} weight="bold" aria-hidden />}
              rotulo="Nova peça"
              disabled={criando}
              aoClicar={() => void novaPeca()}
            />
          )
        }
        semAbrir
        itens={pecas}
        carregando={false}
        podeEditar={podeEditar}
        vazio={
          deIdeias
            ? "Nenhuma ideia ainda. Escreva a primeira no campo abaixo e aperte Enter."
            : "Nenhuma peça ainda. Crie uma aqui ou vire peça uma ideia do Banco de ideias."
        }
        rotuloDaTabela={deIdeias ? "Banco de ideias" : "Conteúdos"}
        campos={campos}
        colunas={colunas}
        textoDaBusca={(p) => `${codigoDaPeca(p)} ${p.titulo} ${p.linha_editorial ?? ""}`}
        cartao={() => null}
        aoMudarPosicao={mudarPosicao}
        acoesEmMassa={(ids, limpar) => (
          <>
            {deIdeias ? (
              <AcaoEmMassa
                rotulo="Virar peça"
                icone={<ArrowRight size={14} aria-hidden />}
                aoClicar={() => void virarPeca(ids).then(limpar)}
              />
            ) : null}
            <AcaoEmMassa
              rotulo="Arquivo para a IA"
              icone={<DownloadSimple size={14} aria-hidden />}
              aoClicar={() => void baixarSelecionadas(ids)}
            />
            <AcoesDaColecao
              ids={ids}
              limpar={limpar}
              nomeDoItem={deIdeias ? "ideia(s)" : "conteúdo(s)"}
              grupos={[
                ...(deIdeias
                  ? []
                  : [
                      {
                        rotulo: "Status",
                        opcoes: [...OPCOES_DE_STATUS],
                        aplicar: (alvo: string[], s: string) => mudarEtapa(alvo, s as StatusDaPeca),
                      },
                    ]),
                ...(opcoesLinha.length > 0
                  ? [emMassa("Linha editorial", "linha_editorial", opcoesLinha)]
                  : []),
                emMassa("Prioridade", "prioridade", OPCOES_DE_PRIORIDADE),
                emMassa("Origem", "origem", OPCOES_DE_ORIGEM),
                emMassa("Formato", "formato", OPCOES_DE_FORMATO, true),
              ]}
              apagar={async (alvo) => {
                await Promise.all(alvo.map((id) => apagar(id)));
              }}
            />
          </>
        )}
      />
      {podeEditar && deIdeias ? (
        <div className="overflow-hidden rounded-xl border">
          <LinhaDeCriacaoRapida
            rotulo="Nova ideia"
            aoCriar={async (texto) => {
              // a promessa que falha devolve o texto ao campo
              if (!(await criar({ titulo: texto }))) throw new Error("não criou");
            }}
          />
        </div>
      ) : null}
    </section>
  );
}
