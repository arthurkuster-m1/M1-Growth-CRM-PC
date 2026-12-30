"use client";

import { usePlanoAbre } from "@/hooks/auth/usePlano";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { PaginaDeMarketing } from "@/components/marketing/PaginaDeMarketing";
import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Button } from "@/components/ui/button";
import { CampoDeMoeda } from "@/components/ui/CampoDeMoeda";
import { CLASSE_DO_INPUT, Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useT } from "@/hooks/i18n/useT";
import { apiClient } from "@/lib/api/client";
import { FORA_DA_ATUALIZACAO } from "@/lib/leads/atualizar-leads";
import {
  resumirAtualizacao,
  resumirConferencia,
  type ConferenciaDaImportacao,
  type SituacaoDaLinha,
} from "@/lib/leads/conferencia-da-importacao";
import { campoDaColuna, normalizarCabecalho } from "@/lib/leads/colunas-da-planilha";
import type { ReferenciaDoLead } from "@/lib/leads/planilha-de-clientes";
import { COLUNAS_DO_LEAD } from "@/lib/leads/tabela-de-importacao";
import { Check, Plus, UploadSimple } from "@/lib/ui/icons";

import { enviarLeadsParaOCRM, type ResumoDaImportacaoDoCRM } from "../usarFunisComCampos";
import type { LinhaDeLead, LinhaGrade } from "./GradeDeLeads";
import { SeletorDeColunas } from "./SeletorDeColunas";
import { colunasQueFaltam, moverColuna, ocultarColuna } from "@/lib/leads/ordem-das-colunas";
import { celulaUnicaAlterada, useHistorico } from "./usar-historico";
import { centavosDaMoeda } from "@/lib/moeda-digitada";
import { cn } from "@/lib/utils";

// A grade usa `window`: carrega só no navegador.
const GradeDeLeads = dynamic(() => import("./GradeDeLeads"), {
  ssr: false,
  loading: () => <div className="h-64 animate-pulse rounded-xl bg-secondary" aria-busy="true" />,
});

const MAX_LINHAS = 500;
const LINHAS_INICIAIS = 10;
const ATRASO_DA_CONFERENCIA_MS = 500;
/** O que aparece de saída: nome, telefone, e-mail e, logo depois, a data e o horário da entrada. */
const PADRAO = ["titulo", "telefone", "email", "data_entrada", "hora_entrada", "origem"];

/** Os botões rápidos de "o que atualizar"; as outras colunas estão no botão Colunas. */
const ATUALIZAR_MAIS_USADAS = [
  "titulo",
  "telefone",
  "email",
  "etapa",
  "etiquetas",
  "origem",
  "campanha",
  "anuncio",
  "valor",
  "descricao",
  "link_instagram",
];
const REFERENCIAS: ReadonlyArray<{ id: ReferenciaDoLead; rotulo: string }> = [
  { id: "telefone", rotulo: "Telefone" },
  { id: "email", rotulo: "E-mail" },
  { id: "titulo", rotulo: "Nome" },
];

interface Opcoes {
  funis: Array<{ id: string; name: string; campos: Array<{ key: string; label: string }> }>;
  etapas: Array<{
    id: string;
    pipeline_id: string;
    name: string;
    is_won: boolean;
    is_lost: boolean;
  }>;
}

const vazias = (n: number): LinhaDeLead[] => Array.from({ length: n }, () => ({}));

/**
 * IMPORTAR LEADS em massa — uma PÁGINA (não mais um popup), no mesmo jeito da importação em massa
 * de veículos do app Gestão de Frota: uma grade estilo Excel onde se cola a planilha (Ctrl+V),
 * seleciona várias células, copia, recorta, apaga e desfaz (Ctrl+Z). Cada linha mostra, no fim,
 * a SITUAÇÃO dela: se está tudo certo e exatamente o que vai acontecer e onde o lead entra. Embaixo,
 * a revisão de tudo. Só grava ao clicar em Importar — e só se nenhuma linha estiver com erro.
 *
 * Tem dois jeitos: IMPORTAR (põe gente nova e completa quem já existe) e ATUALIZAR (acha quem já está
 * no CRM pela coluna escolhida e muda só as informações que a tabela trouxe; nunca cria lead).
 */
export function ImportarLeadsPagina() {
  const t = useT();
  const router = useRouter();
  const queryClient = useQueryClient();

  const opcoes = useQuery({
    queryKey: ["clientes", "importar", "opcoes"],
    staleTime: 60_000,
    queryFn: async () =>
      (await apiClient.get<{ data: Opcoes }>("/api/v1/clientes/importar/opcoes")).data,
  });
  const funis = useMemo(() => opcoes.data?.funis ?? [], [opcoes.data]);
  const etapas = useMemo(() => opcoes.data?.etapas ?? [], [opcoes.data]);

  const [modo, setModo] = useState<"importar" | "atualizar">("importar");
  const atualizando = modo === "atualizar";
  /** Atualizar: a coluna que acha o lead, e o que fazer com o que já está preenchido. */
  const [referencia, setReferencia] = useState<ReferenciaDoLead>("telefone");
  const [preenchidos, setPreenchidos] = useState<"trocar" | "manter">("trocar");
  const [problemas, setProblemas] = useState<{
    atualizados: number;
    lista: Array<{ linha: number; motivo: string }>;
  } | null>(null);
  const [funilId, setFunilId] = useState("");
  const [etapaId, setEtapaId] = useState("");
  const { estado, mudar, desfazer, refazer, podeDesfazer, podeRefazer } = useHistorico(() => ({
    linhas: vazias(LINHAS_INICIAIS),
    visiveis: PADRAO,
    extras: [],
  }));
  const { linhas, visiveis, extras } = estado;
  const [quantasLinhas, setQuantasLinhas] = useState("5");
  // O custo alimenta o dashboard de prospecção, que é do plano Completo.
  const temCustos = usePlanoAbre("/api/v1/dashboards/prospeccao");
  const [custo, setCusto] = useState("");
  const [fonteDoCusto, setFonteDoCusto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResumoDaImportacaoDoCRM | null>(null);

  const funil = funis.find((f) => f.id === funilId) ?? null;
  const etapasAbertas = etapas.filter((e) => e.pipeline_id === funilId && !e.is_won && !e.is_lost);

  // TODAS as colunas possíveis: as do cadastro do lead, os campos do funil e os personalizados.
  const todas = useMemo(
    () => [
      ...COLUNAS_DO_LEAD.filter((c) => !atualizando || !FORA_DA_ATUALIZACAO.includes(c.id)).map(
        (c) => ({
          id: c.id as string,
          rotulo: t(c.rotulo),
          cabecalho: c.rotulo,
        }),
      ),
      ...(funil?.campos ?? []).map((d) => ({
        id: `campo:${d.key}`,
        rotulo: d.label,
        cabecalho: d.label,
      })),
      ...extras
        .filter(
          (nome) =>
            !(funil?.campos ?? []).some((d) => d.label.toLowerCase() === nome.toLowerCase()),
        )
        .map((nome) => ({ id: `extra:${nome}`, rotulo: nome, cabecalho: nome })),
    ],
    // `t` é estável entre renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [funil, extras, atualizando],
  );
  const colunas = useMemo(
    () =>
      visiveis
        .map((id) => todas.find((c) => c.id === id))
        .filter((c): c is (typeof todas)[number] => c !== undefined),
    [visiveis, todas],
  );
  const sugeridas = useMemo(
    () => [...new Set(funis.flatMap((f) => f.campos.map((c) => c.label)))],
    [funis],
  );

  const ids = colunas.map((c) => c.id);
  // Qualquer coluna pode ser ocultada; mas sem o Nome e sem Telefone ou E-mail não há o que importar.
  const nomeDaReferencia = REFERENCIAS.find((r) => r.id === referencia)!.rotulo;
  const faltam = colunasQueFaltam(ids);
  const soAReferencia = atualizando && ids.every((id) => id === referencia);
  const textoDoQueFalta = (
    atualizando
      ? [
          ids.includes(referencia) ? null : nomeDaReferencia,
          ids.includes(referencia) && soAReferencia ? t("com o que você quer atualizar") : null,
        ]
      : [faltam.nome ? t("Nome") : null, faltam.contato ? t("Telefone ou E-mail") : null]
  )
    .filter(Boolean)
    .join(` ${t("e")} `);
  const semColunasObrigatorias = textoDoQueFalta !== "";
  const celulaDe = (l: LinhaDeLead, id: string) => (l[id] ?? "").trim();
  const preenchida = (l: LinhaDeLead) => ids.some((id) => celulaDe(l, id) !== "");

  // ---- A CONFERÊNCIA (o servidor simula a importação e diz o que vai acontecer em cada linha) ----
  // Cada linha tem uma chave pelo conteúdo (e pela ordem entre iguais), para a situação acompanhar
  // a linha mesmo quando outras são apagadas ou inseridas.
  const chavesDasLinhas = useMemo(() => {
    const vistos = new Map<string, number>();
    return linhas.map((l) => {
      const base = ids.map((id) => celulaDe(l, id)).join("\u0001");
      const n = (vistos.get(base) ?? 0) + 1;
      vistos.set(base, n);
      return `${n}|${base}`;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linhas, visiveis]);

  const [situacoes, setSituacoes] = useState<Map<string, SituacaoDaLinha>>(new Map());
  const [erroDaTabela, setErroDaTabela] = useState<string | null>(null);
  const senha = useRef(0);
  const conteudoParaConferir = useMemo(() => {
    const cabecalho = colunas.map((c) => c.cabecalho);
    const idx: number[] = [];
    const cels: string[][] = [];
    linhas.forEach((l, i) => {
      if (!preenchida(l)) return;
      idx.push(i);
      cels.push(ids.map((id) => celulaDe(l, id)));
    });
    return { cabecalho, idx, cels };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [linhas, visiveis, todas]);

  useEffect(() => {
    const { cabecalho, idx, cels } = conteudoParaConferir;
    // Sem linhas preenchidas não há o que conferir (a revisão nem mostra o erro antigo).
    if (idx.length === 0 || semColunasObrigatorias) return;
    const minha = ++senha.current;
    const espera = setTimeout(() => {
      const celulas = [cabecalho, ...cels];
      void apiClient
        .post<{ data: ConferenciaDaImportacao }>(
          atualizando
            ? "/api/v1/clientes/importar/atualizar"
            : "/api/v1/clientes/importar/conferir",
          atualizando
            ? { celulas, referencia, preenchidos, pipeline_id: funilId || null, simular: true }
            : {
                celulas,
                pipeline_id: funilId || null,
                stage_id: funilId && etapaId ? etapaId : null,
              },
        )
        .then((r) => {
          if (minha !== senha.current) return;
          const mapa = new Map<string, SituacaoDaLinha>();
          for (const s of r.data.linhas) {
            const i = idx[s.linha - 2];
            if (i !== undefined) mapa.set(chavesDasLinhas[i]!, s);
          }
          setSituacoes(mapa);
          setErroDaTabela(null);
        })
        .catch((e: unknown) => {
          if (minha !== senha.current) return;
          setSituacoes(new Map());
          setErroDaTabela(e instanceof Error ? e.message : t("Não consegui conferir as linhas."));
        });
    }, ATRASO_DA_CONFERENCIA_MS);
    return () => clearTimeout(espera);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    conteudoParaConferir,
    funilId,
    etapaId,
    semColunasObrigatorias,
    atualizando,
    referencia,
    preenchidos,
  ]);
  /** Mudou a regra (modo, referência, funil…): o que já foi conferido não vale mais. */
  const reconferir = () => {
    senha.current += 1;
    setSituacoes(new Map());
    setErroDaTabela(null);
  };

  const dados: LinhaGrade[] = useMemo(
    () =>
      linhas.map((l, i) => {
        if (!preenchida(l)) return { ...l, __tom: "ign" as const };
        if (semColunasObrigatorias) {
          return {
            ...l,
            __tom: "aviso" as const,
            __texto: `${t("Falta na tabela a coluna")} ${textoDoQueFalta}`,
          };
        }
        const s = situacoes.get(chavesDasLinhas[i]!);
        return s
          ? { ...l, __tom: s.tom, __texto: s.texto }
          : { ...l, __tom: "esperando" as const, __texto: t("Conferindo…") };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [linhas, situacoes, chavesDasLinhas, visiveis, textoDoQueFalta],
  );
  const linhasConferidas = semColunasObrigatorias
    ? []
    : dados.flatMap((d, i) => {
        const s = situacoes.get(chavesDasLinhas[i]!);
        return s && d.__tom !== "ign" && d.__tom !== "esperando" ? [s] : [];
      });
  const esperando = dados.some((d) => d.__tom === "esperando");
  const resumo = resumirConferencia(linhasConferidas);
  const resumoDaAtualizacao = resumirAtualizacao(linhasConferidas);
  const totalPreenchidas = linhas.filter(preenchida).length;
  const nomeDoDestino = (d: string | null) => d ?? t("Só guardados nos contatos (sem funil)");

  // ---- Mexer nas colunas e nas linhas ----
  /** Avisa o que mudou e oferece o desfazer (o mesmo do Ctrl+Z). */
  function avisarComDesfazer(mensagem: string) {
    toast(mensagem, { action: { label: t("Desfazer"), onClick: desfazer } });
  }

  function trocarModo(novo: "importar" | "atualizar") {
    if (novo === modo) return;
    reconferir();
    setModo(novo);
    setErro(null);
    setAviso(null);
    setResultado(null);
    setProblemas(null);
    // As linhas ficam; a tabela abre com as colunas de cada jeito, mais as que já têm algo escrito.
    const comDado = visiveis.filter((id) => linhas.some((l) => celulaDe(l, id) !== ""));
    const base = novo === "atualizar" ? [referencia, "email"] : PADRAO;
    mudar({
      visiveis: [...new Set([...base, ...comDado])].filter(
        (id) => novo === "importar" || !FORA_DA_ATUALIZACAO.includes(id),
      ),
    });
  }

  function trocarReferencia(nova: ReferenciaDoLead) {
    if (nova === referencia) return;
    reconferir();
    setReferencia(nova);
    // A coluna que acha o lead vem primeiro na tabela.
    mudar({ visiveis: [nova, ...visiveis.filter((id) => id !== nova)] });
  }

  function criarColunaPersonalizada(nome: string) {
    const limpo = nome.trim();
    if (!limpo) return;
    const id = `extra:${limpo}`;
    mudar({
      extras: extras.includes(limpo) ? extras : [...extras, limpo],
      visiveis: visiveis.includes(id) ? visiveis : [...visiveis, id],
    });
  }

  /**
   * Colou uma TABELA na grade (Ctrl+V). Com a linha de títulos, cada coluna vai para o lugar dela;
   * sem títulos e sem célula escolhida, entra na ordem das colunas da tela. Nos outros casos devolve
   * `false` e a grade cola a partir da célula, como o Excel.
   */
  function colarTabela(matriz: string[][], temCelulaEscolhida: boolean): boolean {
    const dadosBrutos = matriz.filter((l) => l.some((c) => c.trim() !== ""));
    if (dadosBrutos.length === 0) return false;
    const primeira = dadosBrutos[0]!;
    const titulos = primeira.filter((c) => c.trim() !== "").length;
    const reconhecidas = primeira.filter((c) => campoDaColuna(c) !== null).length;
    const temCabecalho = dadosBrutos.length > 1 && reconhecidas >= Math.min(2, titulos);
    if (!temCabecalho && temCelulaEscolhida) return false;
    setErro(null);

    let destino: Array<string | null>;
    let novosVisiveis = visiveis;
    let novosExtras = extras;
    if (temCabecalho) {
      const acharEm = (lista: Array<{ id: string; cabecalho: string }>, titulo: string) => {
        const campo = campoDaColuna(titulo);
        if (campo) return lista.find((c) => c.id === campo)?.id ?? null;
        const alvo = normalizarCabecalho(titulo);
        return (
          lista.find(
            (c) =>
              (c.id.startsWith("campo:") || c.id.startsWith("extra:")) &&
              normalizarCabecalho(c.cabecalho) === alvo,
          )?.id ?? null
        );
      };
      // Coluna do arquivo que não é do cadastro vira coluna personalizada (campo do lead).
      const novas = primeira
        .map((c) => c.trim())
        .filter((c) => c !== "" && acharEm(todas, c) === null)
        .filter((c) => !atualizando || !FORA_DA_ATUALIZACAO.includes(campoDaColuna(c) ?? ""))
        .filter((c, i, a) => a.indexOf(c) === i);
      novosExtras = [...new Set([...extras, ...novas])];
      const listaFinal = [
        ...todas.filter((c) => !c.id.startsWith("extra:")),
        ...novosExtras
          .filter(
            (nome) =>
              !(funil?.campos ?? []).some((d) => d.label.toLowerCase() === nome.toLowerCase()),
          )
          .map((nome) => ({ id: `extra:${nome}`, cabecalho: nome })),
      ];
      destino = primeira.map((titulo) => acharEm(listaFinal, titulo));
      novosVisiveis = [...visiveis];
      for (const id of destino) if (id && !novosVisiveis.includes(id)) novosVisiveis.push(id);
      if (novas.length > 0) {
        setAviso(`${t("Colunas novas viraram campos personalizados:")} ${novas.join(", ")}.`);
      } else setAviso(null);
    } else {
      destino = visiveis;
      setAviso(null);
    }

    const corpo = temCabecalho ? dadosBrutos.slice(1) : dadosBrutos;
    const novas: LinhaDeLead[] = corpo.slice(0, MAX_LINHAS).map((cels) => {
      const l: LinhaDeLead = {};
      cels.forEach((v, i) => {
        const id = destino[i];
        if (id && v.trim() !== "") l[id] = v.trim();
      });
      return l;
    });
    if (corpo.length > MAX_LINHAS) {
      setAviso((a) => `${a ?? ""} ${t("Só as primeiras 500 linhas entram por vez.")}`.trim());
    }
    const base = linhas.filter((l) => Object.values(l).some((v) => (v ?? "").trim() !== ""));
    mudar({
      extras: novosExtras,
      visiveis: novosVisiveis,
      linhas: [
        ...base,
        ...novas,
        ...vazias(Math.max(3, LINHAS_INICIAIS - base.length - novas.length)),
      ].slice(0, MAX_LINHAS + 3),
    });
    return true;
  }

  /** Põe linhas em branco no fim da tabela, para preencher à mão (até o limite de uma importação). */
  function adicionarLinhas() {
    const n = Math.min(100, Math.max(1, Math.floor(Number(quantasLinhas)) || 1));
    const espaco = MAX_LINHAS + 3 - linhas.length;
    if (espaco <= 0) {
      toast.error(
        `${t("A tabela já está no limite de")} ${MAX_LINHAS} ${t("linhas por importação.")}`,
      );
      return;
    }
    mudar({ linhas: [...linhas, ...vazias(Math.min(n, espaco))] });
    if (n > espaco) {
      toast.info(
        `${t("Só couberam")} ${espaco} ${t("linhas: o limite é de")} ${MAX_LINHAS} ${t("por importação.")}`,
      );
    }
    // Leva a vista para as linhas novas.
    requestAnimationFrame(() => {
      const rolagem = document.querySelector<HTMLElement>(".leads-grade .dsg-container");
      if (rolagem) rolagem.scrollTop = rolagem.scrollHeight;
    });
  }

  function removerLinhasComErro() {
    const comErro = new Set(dados.flatMap((d, i) => (d.__tom === "erro" ? [i] : [])));
    if (comErro.size === 0) return;
    avisarComDesfazer(`${comErro.size} ${t("linhas com erro removidas")}`);
    const resto = linhas.filter((_, i) => !comErro.has(i));
    mudar({ linhas: resto.length > 0 ? resto : vazias(LINHAS_INICIAIS) });
  }

  async function atualizar() {
    const prontas = linhas.filter(preenchida);
    if (prontas.length === 0) return;
    setEnviando(true);
    setErro(null);
    setProblemas(null);
    try {
      const { data } = await apiClient.post<{
        data: { atualizados: number; problemas: Array<{ linha: number; motivo: string }> };
      }>("/api/v1/clientes/importar/atualizar", {
        celulas: [
          colunas.map((c) => c.cabecalho),
          ...prontas.map((l) => ids.map((id) => celulaDe(l, id))),
        ],
        referencia,
        preenchidos,
        pipeline_id: funilId || null,
        simular: false,
      });
      void queryClient.invalidateQueries({ queryKey: ["clientes"] });
      if (data.problemas.length === 0) {
        toast.success(
          `${data.atualizados} ${data.atualizados === 1 ? t("lead atualizado") : t("leads atualizados")}`,
        );
        router.push("/app/clientes");
        return;
      }
      setProblemas({ atualizados: data.atualizados, lista: data.problemas });
      // As linhas ficam na tabela: conferidas de novo, mostram o que ainda falta mudar.
      reconferir();
      mudar({ linhas: [...linhas] });
    } catch (e) {
      showApiError(e);
      setErro(t("Não consegui confirmar a atualização. Confira a tabela e tente de novo."));
    } finally {
      setEnviando(false);
    }
  }

  async function importar() {
    const prontas = linhas.filter(preenchida);
    if (prontas.length === 0) return;
    setEnviando(true);
    setErro(null);
    try {
      const r = await enviarLeadsParaOCRM({
        pipeline_id: funilId || null,
        stage_id: funilId && etapaId ? etapaId : null,
        celulas: [
          colunas.map((c) => c.cabecalho),
          ...prontas.map((l) => ids.map((id) => celulaDe(l, id))),
        ],
      });
      void queryClient.invalidateQueries({ queryKey: ["clientes"] });
      const valorDoCusto = (centavosDaMoeda(custo) ?? 0) / 100;
      if (Number.isFinite(valorDoCusto) && valorDoCusto > 0 && fonteDoCusto.trim()) {
        try {
          await apiClient.post("/api/v1/dashboards/prospeccao/custos", {
            source: fonteDoCusto.trim(),
            amount: valorDoCusto,
            note: `${t("Importação de")} ${prontas.length} ${t("leads")}`,
            funil_id: funilId || null,
          });
          void queryClient.invalidateQueries({ queryKey: ["dashboard-prospeccao"] });
        } catch {
          toast.error(
            t("Os leads entraram, mas o custo não foi lançado (só gerente lança custo)."),
          );
        }
      }
      const frase =
        `${r.contatos_criados} ${t("novos")} · ${r.contatos_atualizados} ${t("atualizados")} · ${r.cards_criados} ${t("no funil")}` +
        (r.lps_criadas > 0 ? ` · ${r.lps_criadas} ${t("LPs cadastradas")}` : "");
      if (r.erros.length === 0) {
        toast.success(frase);
        router.push("/app/clientes");
        return;
      }
      mudar({ linhas: vazias(LINHAS_INICIAIS) });
      setResultado(r);
    } catch (e) {
      showApiError(e);
      setErro(t("Nada foi confirmado. Confira a tabela e tente de novo."));
    } finally {
      setEnviando(false);
    }
  }

  const podeImportar =
    !enviando &&
    !esperando &&
    !semColunasObrigatorias &&
    (atualizando ? resumoDaAtualizacao.mudam : resumo.prontas) > 0 &&
    resumo.comErro === 0;
  const opcoesDeAtualizar = atualizando
    ? todas.filter(
        (c) =>
          c.id !== referencia &&
          (ATUALIZAR_MAIS_USADAS.includes(c.id) ||
            visiveis.includes(c.id) ||
            c.id.startsWith("campo:")),
      )
    : [];

  return (
    <PaginaDeMarketing
      larga
      tom="blue"
      icone={<UploadSimple weight="duotone" />}
      superior={t("CRM")}
      titulo={t("Importar ou atualizar leads")}
      descricao={t(
        "Copie do Excel ou do Google Sheets e cole na tabela com Ctrl+V. No fim de cada linha aparece o que vai acontecer com o lead.",
      )}
      voltar={{ href: "/app/clientes", rotulo: t("CRM") }}
    >
      <section
        aria-label={t("O que fazer")}
        className="grid min-w-0 grid-cols-1 gap-4 rounded-2xl border bg-card p-4"
      >
        <div role="radiogroup" aria-label={t("O que fazer")} className="grid gap-2 sm:grid-cols-2">
          {(
            [
              [
                "importar",
                t("Importar leads"),
                t("Põe leads novos no CRM e completa o que faltava nos que já existem."),
              ],
              [
                "atualizar",
                t("Atualizar leads"),
                t("Acha quem já está no CRM e muda só o que você colar. Não cria ninguém."),
              ],
            ] as const
          ).map(([id, rotulo, ajuda]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={modo === id}
              onClick={() => trocarModo(id)}
              className={cn(
                "min-h-11 rounded-xl border p-3 text-left text-sm hover:bg-secondary/60",
                modo === id && "border-primary bg-primary/5",
              )}
            >
              <span className="block font-medium">{rotulo}</span>
              <span className="block text-muted-foreground">{ajuda}</span>
            </button>
          ))}
        </div>

        {atualizando ? (
          <div className="grid min-w-0 gap-2">
            <p className="text-sm font-medium">{t("O que você quer atualizar")}</p>
            <div className="flex flex-wrap gap-2">
              {opcoesDeAtualizar.map((c) => {
                const ligada = visiveis.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={ligada}
                    onClick={() =>
                      mudar({
                        visiveis: ligada ? ocultarColuna(visiveis, c.id) : [...visiveis, c.id],
                      })
                    }
                    className={cn(
                      "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm hover:bg-secondary max-md:min-h-11",
                      ligada && "border-primary bg-primary/10 font-medium text-primary",
                    )}
                  >
                    {ligada ? <Check size={14} weight="bold" aria-hidden /> : null}
                    {c.rotulo}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-end gap-3">
          {atualizando ? (
            <>
              <div className="min-w-0 space-y-1.5 max-sm:w-full">
                <Label>{t("Encontrar o lead pelo")}</Label>
                <Select
                  value={referencia}
                  onValueChange={(v) => trocarReferencia(v as ReferenciaDoLead)}
                >
                  <SelectTrigger className="w-full sm:w-44" aria-label={t("Encontrar o lead pelo")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {REFERENCIAS.map((x) => (
                      <SelectItem key={x.id} value={x.id}>
                        {t(x.rotulo)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-1.5 max-sm:w-full">
                <Label>{t("Se já estiver preenchido")}</Label>
                <Select
                  value={preenchidos}
                  onValueChange={(v) => {
                    reconferir();
                    setPreenchidos(v as "trocar" | "manter");
                  }}
                >
                  <SelectTrigger
                    className="w-full sm:w-60"
                    aria-label={t("Se já estiver preenchido")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="trocar">{t("Trocar pelo novo")}</SelectItem>
                    <SelectItem value="manter">{t("Manter e só preencher o vazio")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : null}
          <div className="min-w-0 space-y-1.5 max-sm:w-full">
            <Label>{atualizando ? t("Negócio de qual funil") : t("Funil padrão")}</Label>
            <Select
              value={funilId || "__sem__"}
              onValueChange={(v) => {
                reconferir();
                setFunilId(v === "__sem__" ? "" : v);
                setEtapaId("");
                // Os campos do funil anterior saem da tabela (cada funil tem os seus).
                mudar({ visiveis: visiveis.filter((id) => !id.startsWith("campo:")) });
              }}
            >
              <SelectTrigger className="w-full sm:w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__sem__">
                  {atualizando
                    ? t("O negócio aberto mais recente")
                    : t("Sem funil — só guardar os contatos")}
                </SelectItem>
                {funis.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {funilId && !atualizando ? (
            <div className="space-y-1.5">
              <Label>{t("Etapa padrão")}</Label>
              <Select
                value={etapaId || "inicial"}
                onValueChange={(v) => {
                  reconferir();
                  setEtapaId(v === "inicial" ? "" : v);
                }}
              >
                <SelectTrigger className="w-full sm:w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="inicial">{t("Primeira etapa do funil")}</SelectItem>
                  {etapasAbertas.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
          {temCustos && !atualizando ? (
            <div className="space-y-1.5">
              <Label>{t("Custo desta lista (opcional)")}</Label>
              <div className="flex gap-2">
                <Input
                  value={fonteDoCusto}
                  maxLength={60}
                  list="fontes-do-custo-da-importacao"
                  placeholder={t("Fonte (igual à origem)")}
                  aria-label={t("Fonte do custo")}
                  className="min-w-0 flex-1 sm:w-56 sm:flex-none"
                  onChange={(e) => setFonteDoCusto(e.target.value)}
                />
                <datalist id="fontes-do-custo-da-importacao">
                  {[
                    "Extração de leads",
                    "Importação de planilha",
                    "Base de clientes",
                    "Evento",
                  ].map((f) => (
                    <option key={f} value={f} />
                  ))}
                </datalist>
                <CampoDeMoeda
                  valor={custo}
                  aoMudar={setCusto}
                  aria-label={t("Custo")}
                  className={cn(CLASSE_DO_INPUT, "w-32 shrink-0")}
                />
              </div>
            </div>
          ) : null}
        </div>
      </section>

      <section
        aria-label={t("Tabela de leads")}
        className="grid min-w-0 grid-cols-1 gap-3 rounded-2xl border bg-card p-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <SeletorDeColunas
            todas={todas}
            visiveis={visiveis}
            sugeridas={sugeridas}
            aoMudar={(novas) => mudar({ visiveis: novas })}
            aoCriarPersonalizada={criarColunaPersonalizada}
          />
          <Button
            type="button"
            variant="ghost"
            disabled={totalPreenchidas === 0}
            onClick={() => {
              avisarComDesfazer(t("Tabela limpa"));
              mudar({ linhas: vazias(LINHAS_INICIAIS) });
              setResultado(null);
              setProblemas(null);
              setAviso(null);
            }}
          >
            {t("Limpar")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={!podeDesfazer}
            onClick={desfazer}
            title="Ctrl+Z"
          >
            {t("Desfazer")}
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={!podeRefazer}
            onClick={refazer}
            title="Ctrl+Y"
          >
            {t("Refazer")}
          </Button>
          <span className="text-sm text-muted-foreground">
            {totalPreenchidas} {t("linhas preenchidas")}
          </span>
        </div>

        {aviso ? <p className="text-sm text-muted-foreground">{aviso}</p> : null}

        <GradeDeLeads
          aoMoverColuna={(movido, alvo) => mudar({ visiveis: moverColuna(visiveis, movido, alvo) })}
          aoColarTabela={colarTabela}
          aoOcultarColuna={(id) => mudar({ visiveis: ocultarColuna(visiveis, id) })}
          colunas={colunas.map((c) => ({
            id: c.id,
            rotulo: c.rotulo,
            obrigatoria: c.id === (atualizando ? referencia : "titulo"),
          }))}
          linhas={dados}
          aoMudar={(v) =>
            mudar({ linhas: v.slice(0, MAX_LINHAS + 3) }, celulaUnicaAlterada(linhas, v))
          }
        />
        <div className="flex flex-wrap items-center gap-2" data-testid="adicionar-linhas">
          <Button type="button" variant="outline" size="sm" onClick={adicionarLinhas}>
            <Plus size={14} weight="bold" aria-hidden className="mr-1" />
            {t("Adicionar linhas")}
          </Button>
          <Input
            type="number"
            min={1}
            max={100}
            inputMode="numeric"
            value={quantasLinhas}
            aria-label={t("Quantas linhas adicionar")}
            className="h-9 w-20"
            onChange={(e) => setQuantasLinhas(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") adicionarLinhas();
            }}
          />
          <span className="text-sm text-muted-foreground">
            {linhas.length} {t("linhas na tabela")} · {t("limite de")} {MAX_LINHAS}{" "}
            {t("por importação")}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {t(
            "Dicas: cole com a linha de títulos e cada coluna vai para o lugar certo · clique e arraste para selecionar várias células · Ctrl+C / Ctrl+X / Ctrl+V copiam, recortam e colam (um valor copiado preenche todas as células selecionadas) · Delete limpa · Ctrl+Z desfaz e Ctrl+Y refaz · arraste o quadradinho do canto da seleção para preencher · botão direito: inserir, duplicar ou excluir linhas.",
          )}
        </p>
      </section>

      {/* A REVISÃO de tudo, antes de gravar. */}
      <section
        aria-label={t("Revisão")}
        aria-live="polite"
        data-testid="revisao-da-importacao"
        className="rounded-2xl border bg-card p-4"
      >
        <h2 className="text-sm font-semibold">
          {atualizando ? t("Revisão antes de atualizar") : t("Revisão antes de importar")}
        </h2>
        {totalPreenchidas === 0 ? (
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Cole ou digite os leads na tabela: aqui aparece, em resumo, o que vai acontecer.")}
          </p>
        ) : semColunasObrigatorias ? (
          <p className="mt-1 text-sm text-warning-fg" data-testid="faltam-colunas">
            {t("Para continuar, deixe na tabela a coluna")} <b>{textoDoQueFalta}</b>
            {". "}
            {t("Abra o botão Colunas e ligue-a.")}
          </p>
        ) : esperando ? (
          <p className="mt-1 text-sm text-muted-foreground">{t("Conferindo as linhas…")}</p>
        ) : (
          <div className="mt-2 grid gap-2 text-sm">
            {atualizando ? (
              <ul className="grid gap-1 text-muted-foreground">
                <li>
                  <b className="text-foreground">{resumoDaAtualizacao.mudam}</b>{" "}
                  {resumoDaAtualizacao.mudam === 1
                    ? t("lead vai mudar (célula vazia não apaga nada)")
                    : t("leads vão mudar (célula vazia não apaga nada)")}
                </li>
                {resumoDaAtualizacao.iguais > 0 ? (
                  <li>
                    <b className="text-foreground">{resumoDaAtualizacao.iguais}</b>{" "}
                    {resumoDaAtualizacao.iguais === 1 ? t("já está igual") : t("já estão iguais")}
                  </li>
                ) : null}
                {resumoDaAtualizacao.deFora > 0 ? (
                  <li className="text-warning-fg">
                    <b>{resumoDaAtualizacao.deFora}</b>{" "}
                    {resumoDaAtualizacao.deFora === 1
                      ? t("fica de fora: veja o motivo no fim da linha")
                      : t("ficam de fora: veja o motivo no fim de cada linha")}
                  </li>
                ) : null}
                {resumo.comErro > 0 ? (
                  <li className="text-error-fg">
                    <b>{resumo.comErro}</b> {t("com erro")}
                  </li>
                ) : null}
              </ul>
            ) : (
              <p>
                <b>{resumo.prontas}</b>{" "}
                {resumo.prontas === 1 ? t("lead pronto") : t("leads prontos")}
                {resumo.comAviso > 0 ? (
                  <>
                    {" "}
                    ·{" "}
                    <span className="text-warning-fg">
                      {resumo.comAviso} {t("com aviso")}
                    </span>
                  </>
                ) : null}
                {resumo.comErro > 0 ? (
                  <>
                    {" "}
                    ·{" "}
                    <b className="text-error-fg">
                      {resumo.comErro} {t("com erro")}
                    </b>
                  </>
                ) : null}
              </p>
            )}
            {resumo.prontas > 0 && !atualizando ? (
              <ul className="grid gap-1 text-muted-foreground">
                <li>
                  {resumo.contatosNovos} {t("contatos novos serão criados")} ·{" "}
                  {resumo.contatosAtualizados}{" "}
                  {t("já existem e serão atualizados (nada é apagado)")}
                </li>
                {resumo.destinos.map((d) => (
                  <li key={d.destino ?? "sem"}>
                    <b className="text-foreground">{d.quantidade}</b> → {nomeDoDestino(d.destino)}
                  </li>
                ))}
                {resumo.lpsNovas.length > 0 ? (
                  <li>
                    {t("Landing pages que ainda não existem e serão cadastradas:")}{" "}
                    <b className="text-foreground">{resumo.lpsNovas.join(", ")}</b>
                    {resumo.campanhasNovas.length > 0
                      ? ` (${t("em campanhas novas:")} ${resumo.campanhasNovas.join(", ")})`
                      : ""}
                  </li>
                ) : null}
              </ul>
            ) : null}
            {resumo.comErro > 0 ? (
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-muted-foreground">
                  {t(
                    "Corrija ou apague as linhas com erro para liberar o botão. Ou tudo entra, ou nada entra.",
                  )}
                </p>
                <Button type="button" size="sm" variant="outline" onClick={removerLinhasComErro}>
                  {t("Remover as linhas com erro")}
                </Button>
              </div>
            ) : null}
          </div>
        )}
        {erroDaTabela && totalPreenchidas > 0 && !semColunasObrigatorias ? (
          <p role="alert" className="mt-2 text-sm text-error-fg">
            {erroDaTabela}
          </p>
        ) : null}
        {erro ? (
          <p role="alert" className="mt-2 text-sm text-error-fg">
            {erro}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={() => router.push("/app/clientes")}
            disabled={enviando}
          >
            {t("Cancelar")}
          </Button>
          <Button
            type="button"
            size="lg"
            disabled={!podeImportar}
            onClick={() => void (atualizando ? atualizar() : importar())}
          >
            {atualizando
              ? enviando
                ? t("Atualizando…")
                : `${t("Atualizar")} ${resumoDaAtualizacao.mudam} ${resumoDaAtualizacao.mudam === 1 ? t("lead") : t("leads")}`
              : enviando
                ? t("Importando…")
                : `${t("Importar")} ${resumo.prontas} ${resumo.prontas === 1 ? t("lead") : t("leads")}`}
          </Button>
        </div>
      </section>

      {resultado ? (
        <div className="rounded-2xl border bg-card p-4 text-sm" role="status">
          <p className="font-medium">
            {resultado.contatos_criados} {t("novos")} · {resultado.contatos_atualizados}{" "}
            {t("atualizados")} · {resultado.cards_criados} {t("no funil")} · {resultado.sem_funil}{" "}
            {t("só guardados")}
            {resultado.lps_criadas > 0
              ? ` · ${resultado.lps_criadas} ${t("LPs cadastradas")}`
              : ""}{" "}
            · {resultado.erros.length} {t("avisos")}
          </p>
          <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            {resultado.erros.map((e, i) => (
              <li key={`${e.linha}-${i}`}>
                {t("Linha")} {e.linha - 1}: {e.motivo}
              </li>
            ))}
          </ul>
          <Button type="button" className="mt-3" onClick={() => router.push("/app/clientes")}>
            {t("Ir para o CRM")}
          </Button>
        </div>
      ) : null}

      {problemas ? (
        <div className="rounded-2xl border bg-card p-4 text-sm" role="status">
          <p className="font-medium">
            {problemas.atualizados} {t("atualizados")} · {problemas.lista.length}{" "}
            {t("com alguma informação recusada")}
          </p>
          <ul className="mt-1 space-y-0.5 text-muted-foreground">
            {problemas.lista.map((x) => (
              <li key={x.linha}>
                {t("Linha")} {x.linha - 1}: {x.motivo}
              </li>
            ))}
          </ul>
          <Button type="button" className="mt-3" onClick={() => router.push("/app/clientes")}>
            {t("Ir para o CRM")}
          </Button>
        </div>
      ) : null}
    </PaginaDeMarketing>
  );
}
