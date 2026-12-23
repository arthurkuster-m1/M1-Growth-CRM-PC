"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import type { ControleDoEditor } from "@/components/anotacoes/EditorDeNotas";
import { EditorDeTexto } from "@/components/anotacoes/EditorDeTexto";
import { ArquivoParaIa } from "@/components/conteudo/ArquivoParaIa";
import { BlocoDaPeca } from "@/components/conteudo/BlocoDaPeca";
import {
  EditorDeCriativos,
  ENVIO_DAS_IMAGENS_DA_PECA,
  LeituraDaPeca,
  lugarDaPeca,
} from "@/components/conteudo/ConteudoDaPeca";
import { DiasQuePedem } from "@/components/conteudo/calendario/DiasQuePedem";
import { DecisaoDaPeca } from "@/components/conteudo/DecisaoDaPeca";
import { GanchoDaPeca } from "@/components/conteudo/GanchoDaPeca";
import { opcoesDeLinha, SeletorDaLinha } from "@/components/conteudo/LinhaEditorial";
import { ModelosNaPeca } from "@/components/conteudo/ModelosNaPeca";
import {
  BOTAO,
  BOTAO_PRINCIPAL,
  CAMPO,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  copiarTexto,
  diaPorExtenso,
  EtiquetaDoStatus,
  IconeDoCanal,
  IdDaPeca,
  ResumoDaPeca,
} from "@/components/conteudo/Pecas";
import { PostDaPeca } from "@/components/conteudo/posts/PostDaPeca";
import { ResultadosDaPeca } from "@/components/conteudo/ResultadosDaPeca";
import { useConfirmar } from "@/components/marketing/campanhas/useConfirmar";
import { ImportarTexto } from "@/components/marketing/ImportarDeTexto";
import { SeletorDeOpcao } from "@/components/motor/SeletorDeOpcao";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import {
  useAcoesDasPecas,
  usePeca,
  usePecas,
  type DadosDaPeca,
  type TextosDaPeca,
} from "@/hooks/conteudo/usePecas";
import { nosDosBlocos } from "@/lib/anotacoes/converter-blocos";
import { emBranco, MAXIMO_DE_BLOCOS_NA_RAIZ, semAnotacoes } from "@/lib/anotacoes/documento";
import { documentoEmTexto } from "@/lib/anotacoes/documento-em-texto";
import { andamentoDoTexto, excedente, LIMITE_DA_LEGENDA } from "@/lib/conteudo/etapas";
import {
  OPCOES_DE_CANAL,
  OPCOES_DE_FORMATO,
  OPCOES_DE_ORIGEM,
  OPCOES_DE_PRIORIDADE,
  OPCOES_DE_STATUS,
  textoAberto,
  type AcaoDaPeca,
  type EdicaoDaPeca,
  type RegistroDaPeca,
  type StatusDaPeca,
} from "@/lib/conteudo/pecas";
import { randomId } from "@/lib/random-id";
import { CaretDown, CaretLeft, Copy, Lock, PaperPlaneTilt, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const VOLTAS = {
  calendario: "Calendário",
  conteudos: "Conteúdos",
  aprovacao: "Aprovação",
  ideias: "Banco de ideias",
  playbook: "Playbook",
  posts: "Posts",
  resultados: "Resultados",
} as const;

const ACOES: Record<
  StatusDaPeca,
  Array<{ acao: AcaoDaPeca; rotulo: string; principal?: boolean }>
> = {
  ideia: [{ acao: "virar_peca", rotulo: "Virar peça", principal: true }],
  rascunho: [
    { acao: "enviar", rotulo: "Enviar para aprovação", principal: true },
    { acao: "voltar_para_ideia", rotulo: "Voltar para o Banco de ideias" },
  ],
  em_revisao: [{ acao: "voltar_para_rascunho", rotulo: "Tirar da aprovação e editar" }],
  ajuste_pedido: [{ acao: "enviar", rotulo: "Enviar nova versão", principal: true }],
  aprovado: [
    { acao: "programar", rotulo: "Marcar como programado", principal: true },
    { acao: "por_no_ar", rotulo: "Marcar como no ar" },
    { acao: "voltar_para_rascunho", rotulo: "Editar de novo" },
  ],
  programado: [
    { acao: "por_no_ar", rotulo: "Marcar como no ar", principal: true },
    { acao: "desprogramar", rotulo: "Tirar da programação" },
    { acao: "voltar_para_rascunho", rotulo: "Editar de novo" },
  ],
  no_ar: [
    { acao: "validar", rotulo: "Marcar como validado", principal: true },
    { acao: "pausar", rotulo: "Pausar" },
    { acao: "tirar_do_ar", rotulo: "Ainda não foi ao ar" },
  ],
  pausado: [
    { acao: "por_no_ar", rotulo: "Voltar ao ar", principal: true },
    { acao: "voltar_para_rascunho", rotulo: "Editar de novo" },
  ],
  validado: [{ acao: "pausar", rotulo: "Pausar" }],
};

const AVISO_DA_ACAO: Partial<Record<AcaoDaPeca, string>> = {
  virar_peca: "Virou peça. Agora escreva o texto e envie para aprovação.",
  voltar_para_ideia: "Voltou para o Banco de ideias.",
  enviar: "Enviada. O cliente já vê esta versão em Aprovação.",
  voltar_para_rascunho: "Voltou para rascunho. Para publicar, ela precisa de um novo ok.",
  programar: "Marcada como programada.",
  desprogramar: "Voltou para aprovado.",
  por_no_ar: "Marcada como no ar.",
  validar: "Marcada como validada.",
  pausar: "Peça pausada.",
  tirar_do_ar: "Voltou para aprovado.",
};

/** A PEÇA: a agência escreve, planeja e envia; o cliente lê e decide. */
export function PaginaDaPeca({ id, de }: { id: string; de: string | undefined }) {
  const { dados, carregando, erro, tentarDeNovo } = usePeca(id);
  const origem = de && de in VOLTAS ? (de as keyof typeof VOLTAS) : "conteudos";
  return (
    <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-4">
      <Link href={`/app/conteudo/${origem}`} className={cn(BOTAO, "justify-self-start")}>
        <CaretLeft size={16} aria-hidden />
        {VOLTAS[origem]}
      </Link>
      {carregando ? (
        <CartaoCarregando />
      ) : erro || !dados ? (
        <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />
      ) : dados.pode_editar ? (
        <PecaDaAgencia dados={dados} voltarPara={`/app/conteudo/${origem}`} />
      ) : (
        <PecaDoCliente dados={dados} />
      )}
    </div>
  );
}

function PecaDoCliente({ dados }: { dados: DadosDaPeca }) {
  const { peca, org_id, historico } = dados;
  return (
    <>
      <article className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
        <header className="grid justify-items-start gap-2">
          <span className="flex flex-wrap items-center gap-2">
            <IdDaPeca peca={peca} />
            <EtiquetaDoStatus status={peca.status} />
          </span>
          <h1 className="text-xl font-semibold [overflow-wrap:anywhere]">{peca.titulo}</h1>
          <ResumoDaPeca
            formato={peca.formato}
            canais={peca.canais}
            className="text-muted-foreground"
          />
          <p className="text-sm text-muted-foreground">
            {peca.data_prevista
              ? `Previsto para ${diaPorExtenso(peca.data_prevista)}`
              : "Ainda sem data"}
          </p>
        </header>
        <LeituraDaPeca peca={peca} orgId={org_id} />
        {peca.status === "em_revisao" ? (
          <DecisaoDaPeca key={peca.versao} peca={peca} pelaAgencia={false} />
        ) : null}
      </article>
      <ResultadosDaPeca peca={peca} podeEditar={false} />
      <Historico registros={historico} />
    </>
  );
}

/** Guarda o texto sozinho, uma gravação por vez e na ordem; `esperar` termina o que está pendente. */
function useSalvarSozinho(id: string) {
  const { salvarConteudo } = useAcoesDasPecas();
  const [estado, setEstado] = useState<"salvo" | "salvando" | "erro">("salvo");
  const pendente = useRef<TextosDaPeca | null>(null);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fila = useRef<Promise<boolean>>(Promise.resolve(true));
  const gravar = useRef(salvarConteudo);
  useEffect(() => {
    gravar.current = salvarConteudo;
  });

  const esperar = useCallback((): Promise<boolean> => {
    if (relogio.current) clearTimeout(relogio.current);
    relogio.current = null;
    fila.current = fila.current.then(async () => {
      const lote = pendente.current;
      if (!lote) return true;
      pendente.current = null;
      try {
        await gravar.current(id, lote);
        if (!pendente.current) setEstado("salvo");
        return true;
      } catch {
        // Nada se perde: o que não gravou volta para a fila, por baixo do que foi escrito depois.
        pendente.current = { ...lote, ...(pendente.current ?? {}) };
        setEstado("erro");
        return false;
      }
    });
    return fila.current;
  }, [id]);

  const mudar = useCallback(
    (parte: TextosDaPeca) => {
      pendente.current = { ...(pendente.current ?? {}), ...parte };
      setEstado("salvando");
      if (relogio.current) clearTimeout(relogio.current);
      relogio.current = setTimeout(() => void esperar(), 900);
    },
    [esperar],
  );

  useEffect(() => {
    const aoSair = (e: BeforeUnloadEvent) => {
      if (pendente.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", aoSair);
    return () => {
      window.removeEventListener("beforeunload", aoSair);
      void esperar();
    };
  }, [esperar]);

  return { estado, mudar, esperar };
}

function PecaDaAgencia({ dados, voltarPara }: { dados: DadosDaPeca; voltarPara: string }) {
  const { peca, gancho_id, historico, org_id } = dados;
  const { linhas, canais, pecas } = usePecas();
  const { editar, mudarStatus, trocarStatus, apagar, trocarGancho, marcar } = useAcoesDasPecas();
  const { etapas, legenda_limite, hora_prevista } = dados;
  const { confirmar, dialogo } = useConfirmar();
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const { estado, mudar, esperar } = useSalvarSozinho(peca.id);
  // O texto na tela é o da pessoa; o do servidor só entra quando a peça abre.
  const [blocos, setBlocos] = useState(peca.blocos);
  const [criativos, setCriativos] = useState(peca.criativos);
  const [legenda, setLegenda] = useState(peca.legenda ?? "");
  const [instrucoes, setInstrucoes] = useState(peca.instrucoes ?? "");
  const roteiro = useRef<ControleDoEditor | null>(null);
  const lugar = useMemo(() => lugarDaPeca(org_id), [org_id]);
  const aberta = textoAberto(peca.status);
  const mudarCampo = (patch: EdicaoDaPeca) => void editar(peca.id, patch);
  const pedido = historico.find((r) => r.tipo === "ajuste" && r.versao === peca.versao);

  const roteiroEm = andamentoDoTexto(!emBranco(semAnotacoes(blocos)), etapas.roteiro);
  const legendaEm = andamentoDoTexto(Boolean(legenda.trim()), etapas.legenda);
  const limite = legenda_limite ?? LIMITE_DA_LEGENDA;
  const passou = excedente(legenda.length, limite);
  const marcarEtapa = (etapa: keyof typeof etapas) => (feito: boolean) =>
    void marcar(peca.id, { etapas: { ...etapas, [etapa]: feito } });
  // O que já está feito abre fechado; planejamento e gancho começam sempre fechados.
  const [abertos, setAbertos] = useState(() => ({
    planejamento: false,
    gancho: false,
    criativos: true,
    roteiro: roteiroEm !== "feito",
    legenda: legendaEm !== "feito",
  }));
  const abrir = (qual: keyof typeof abertos) => (aberto: boolean) =>
    setAbertos((a) => ({ ...a, [qual]: aberto }));

  async function depoisDeSalvar(mudar: () => Promise<boolean>, aviso: string) {
    setOcupado(true);
    // O envio leva o que está gravado: primeiro termina de salvar o que foi digitado.
    if (await esperar()) {
      if (await mudar()) toast.success(aviso);
    } else {
      toast.error("O texto ainda não foi salvo. Confira a internet e tente de novo.");
    }
    setOcupado(false);
  }
  const agir = (acao: AcaoDaPeca) =>
    depoisDeSalvar(() => mudarStatus(peca.id, acao), AVISO_DA_ACAO[acao] ?? "Pronto.");
  const irPara = (para: StatusDaPeca) =>
    depoisDeSalvar(
      () => trocarStatus(peca.id, para),
      para === "em_revisao"
        ? AVISO_DA_ACAO.enviar!
        : `Status: ${OPCOES_DE_STATUS.find((o) => o.id === para)!.rotulo}.`,
    );

  async function aoApagar() {
    const certeza = await confirmar(
      `Apagar "${peca.titulo}"? O texto, o histórico e os resultados vão junto. Isso não pode ser desfeito.`,
      "Apagar",
    );
    if (certeza && (await apagar(peca.id))) router.push(voltarPara);
  }

  return (
    <>
      <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
        <Titulo
          key={peca.titulo}
          valor={peca.titulo}
          podeEditar={aberta}
          aoSalvar={(titulo) => mudarCampo({ titulo })}
        />
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-h-11 items-center rounded-xl border px-3">
            <SeletorDeOpcao
              compacto
              opcoes={OPCOES_DE_STATUS}
              valorId={peca.status}
              podeEditar={!ocupado}
              rotulo="Trocar o status"
              aoEscolher={(s) => {
                if (s !== peca.status) void irPara(s as StatusDaPeca);
              }}
            >
              <span className="flex min-h-11 items-center gap-2 text-sm">
                <span className="text-muted-foreground">Status</span>
                <EtiquetaDoStatus status={peca.status} />
                <CaretDown size={14} aria-hidden />
              </span>
            </SeletorDeOpcao>
          </div>
          <IdDaPeca peca={peca} className="grid min-h-11 place-items-center px-3 text-sm" />
          <span
            aria-live="polite"
            className={cn("text-sm", estado === "erro" ? "text-error-fg" : "text-muted-foreground")}
          >
            {!aberta && estado === "salvo"
              ? null
              : estado === "salvando"
                ? "Salvando…"
                : estado === "erro"
                  ? "Não salvou"
                  : "Tudo salvo"}
          </span>
          {estado === "erro" ? (
            <button type="button" onClick={() => void esperar()} className={BOTAO}>
              Salvar de novo
            </button>
          ) : null}
        </div>
        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
          {ACOES[peca.status].map((a) => (
            <button
              key={a.acao}
              type="button"
              disabled={ocupado}
              onClick={() => void agir(a.acao)}
              className={a.principal ? BOTAO_PRINCIPAL : BOTAO}
            >
              {a.acao === "enviar" ? <PaperPlaneTilt size={18} aria-hidden /> : null}
              {a.rotulo}
            </button>
          ))}
          <button
            type="button"
            disabled={ocupado}
            onClick={() => void aoApagar()}
            className={cn(BOTAO, "text-error-fg sm:ml-auto")}
          >
            <Trash size={18} aria-hidden />
            Apagar
          </button>
        </div>
        {peca.status === "ajuste_pedido" && pedido ? (
          <div className="rounded-xl bg-warning-bg p-4 text-warning-fg">
            <p className="text-sm font-semibold">
              Ajuste pedido{pedido.autor_nome ? ` por ${pedido.autor_nome}` : ""}
            </p>
            <p className="mt-1 text-base whitespace-pre-wrap">{pedido.comentario}</p>
          </div>
        ) : null}
        {peca.aprovado_em ? (
          <p className="text-sm text-muted-foreground">
            Aprovada em {quando(peca.aprovado_em)}
            {peca.aprovado_pela_agencia ? ", pela agência em nome do cliente" : " pelo cliente"}.
          </p>
        ) : null}
      </section>

      <BlocoDaPeca
        titulo="Planejamento"
        aberto={abertos.planejamento}
        aoAbrir={abrir("planejamento")}
        status={{
          andamento: etapas.planejamento ? "feito" : "a_fazer",
          rotuloDoFeito: "Pronto",
        }}
        aoMarcar={marcarEtapa("planejamento")}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Campo rotulo="Data prevista">
            <input
              type="date"
              // `key`: a data gravada por outra tela aparece sem brigar com a digitação
              key={peca.data_prevista ?? "vazia"}
              defaultValue={peca.data_prevista ?? ""}
              aria-label="Data prevista"
              onBlur={(e) => {
                const nova = e.target.value || null;
                if (nova !== peca.data_prevista && !e.target.validity.badInput)
                  mudarCampo({ data_prevista: nova });
              }}
              className={CAMPO}
            />
          </Campo>
          <Campo rotulo="Hora de postar">
            <input
              type="time"
              key={hora_prevista ?? "sem-hora"}
              defaultValue={hora_prevista ?? ""}
              aria-label="Hora de postar"
              onBlur={(e) => {
                const nova = e.target.value || null;
                if (nova !== hora_prevista && !e.target.validity.badInput)
                  void marcar(peca.id, { hora_prevista: nova });
              }}
              className={CAMPO}
            />
          </Campo>
          <Campo rotulo="Formato">
            <Lista
              rotulo="Formato"
              valor={peca.formato}
              opcoes={OPCOES_DE_FORMATO}
              desligado={!aberta}
              aoMudar={(formato) => mudarCampo({ formato })}
            />
          </Campo>
          <Campo rotulo="Linha editorial">
            <div className="flex min-h-11 items-center rounded-xl border px-1">
              <SeletorDaLinha
                valor={peca.linha_editorial}
                opcoes={opcoesDeLinha(
                  linhas,
                  pecas.map((p) => p.linha_editorial),
                )}
                podeEditar
                aoMudar={(linha_editorial) => mudarCampo({ linha_editorial })}
              />
            </div>
          </Campo>
          <Campo rotulo="Origem">
            <Lista
              rotulo="Origem"
              valor={peca.origem}
              opcoes={OPCOES_DE_ORIGEM}
              aoMudar={(origem) => mudarCampo({ origem })}
            />
          </Campo>
          <Campo rotulo="Prioridade">
            <Lista
              rotulo="Prioridade"
              valor={peca.prioridade}
              opcoes={OPCOES_DE_PRIORIDADE}
              aoMudar={(prioridade) => mudarCampo({ prioridade })}
            />
          </Campo>
        </div>
        <DiasQuePedem
          peca={peca}
          pecas={pecas}
          aoEscolher={(data_prevista) => mudarCampo({ data_prevista })}
        />
        <fieldset className="grid gap-1.5">
          <legend className="mb-1.5 text-sm font-medium">Redes</legend>
          <div className="flex flex-wrap gap-2">
            {OPCOES_DE_CANAL.filter((c) => canais.includes(c.id) || peca.canais.includes(c.id)).map(
              (c) => {
                const marcado = peca.canais.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={marcado}
                    disabled={!aberta}
                    onClick={() =>
                      mudarCampo({
                        canais: marcado
                          ? peca.canais.filter((x) => x !== c.id)
                          : [...peca.canais, c.id],
                      })
                    }
                    className={cn(BOTAO, marcado && "border-primary bg-primary/10 text-foreground")}
                  >
                    <IconeDoCanal canal={c.id} />
                    {c.rotulo}
                  </button>
                );
              },
            )}
          </div>
        </fieldset>
      </BlocoDaPeca>

      <GanchoDaPeca
        aberto={abertos.gancho}
        aoAbrir={abrir("gancho")}
        ganchoId={gancho_id}
        linha={peca.linha_editorial}
        aberta={aberta}
        aoEscolher={(id) => void trocarGancho(peca.id, id)}
        aoInserir={(texto) => {
          if (!roteiro.current) return;
          roteiro.current.inserir(
            nosDosBlocos([{ id: randomId(), tipo: "texto", texto }]),
            "inicio",
          );
          toast.success("O gancho está no começo do texto.");
        }}
      />

      {aberta ? (
        <>
          <BlocoDaPeca
            titulo="Criativos"
            aberto={abertos.criativos}
            aoAbrir={abrir("criativos")}
            status={{ andamento: criativos.length > 0 ? "feito" : "a_fazer" }}
          >
            <EditorDeCriativos
              criativos={criativos}
              orgId={org_id}
              aoMudar={(novos) => {
                setCriativos(novos);
                mudar({ criativos: novos });
              }}
            />
          </BlocoDaPeca>
          <BlocoDaPeca
            titulo="Roteiro"
            aberto={abertos.roteiro}
            aoAbrir={abrir("roteiro")}
            status={{ andamento: roteiroEm }}
            aoMarcar={marcarEtapa("roteiro")}
            semOQueMarcar={roteiroEm === "a_fazer"}
          >
            <p className="text-sm text-muted-foreground">
              O que é dito ou aparece escrito. Digite / e escolha Anotação para o que acontece em
              cada trecho: ela não faz parte do roteiro e o cliente não vê.
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <ModelosNaPeca
                blocos={blocos}
                aoUsar={(modelo, onde) => roteiro.current?.inserir(modelo.blocos, onde)}
              />
              <ImportarTexto
                quantos={emBranco(blocos) ? 0 : blocos.length}
                limite={MAXIMO_DE_BLOCOS_NA_RAIZ}
                novoId={randomId}
                emTexto={() => documentoEmTexto(blocos)}
                aoImportar={(novos, modo) =>
                  roteiro.current?.inserir(
                    nosDosBlocos(novos),
                    modo === "substituir" ? "tudo" : "fim",
                  )
                }
              />
            </div>
            <EditorDeTexto
              inicial={blocos}
              editavel
              lugar={lugar}
              envioDasImagens={ENVIO_DAS_IMAGENS_DA_PECA}
              comAnotacao
              aoControle={(c) => {
                roteiro.current = c;
              }}
              aoMudar={(novos) => {
                setBlocos(novos);
                mudar({ blocos: novos });
              }}
            />
          </BlocoDaPeca>
          <BlocoDaPeca
            titulo="Legenda"
            aberto={abertos.legenda}
            aoAbrir={abrir("legenda")}
            status={{ andamento: legendaEm }}
            aoMarcar={marcarEtapa("legenda")}
            semOQueMarcar={legendaEm === "a_fazer"}
          >
            <div className="flex flex-wrap items-end justify-between gap-2">
              <label className="grid gap-1.5 text-sm font-medium">
                Máximo de caracteres
                <input
                  key={limite}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={10_000}
                  defaultValue={limite}
                  onBlur={(e) => {
                    const n = Math.min(10_000, Math.round(Number(e.target.value)));
                    const novo = n >= 1 ? n : null;
                    if ((novo ?? LIMITE_DA_LEGENDA) !== limite)
                      void marcar(peca.id, { legenda_limite: novo });
                    else e.target.value = String(limite);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  className={cn(CAMPO, "w-40 font-normal")}
                />
              </label>
              {legenda.trim() ? (
                <button
                  type="button"
                  onClick={() => void copiarTexto(legenda, "Legenda copiada.")}
                  className={BOTAO}
                >
                  <Copy size={16} aria-hidden />
                  Copiar
                </button>
              ) : null}
            </div>
            <textarea
              value={legenda}
              rows={6}
              maxLength={10_000}
              aria-label="Legenda"
              aria-invalid={passou > 0}
              placeholder="O texto do post, com as hashtags."
              onChange={(e) => {
                setLegenda(e.target.value);
                mudar({ legenda: e.target.value });
              }}
              className={cn(CAMPO, "py-2.5 leading-relaxed", passou > 0 && "border-error-fg")}
            />
            <p
              aria-live="polite"
              className={cn(
                "text-sm tabular-nums",
                passou > 0 ? "font-semibold text-error-fg" : "text-muted-foreground",
              )}
            >
              {legenda.length.toLocaleString("pt-BR")} de {limite.toLocaleString("pt-BR")}{" "}
              caracteres
              {passou > 0 ? `. Passou ${passou.toLocaleString("pt-BR")}.` : ""}
            </p>
          </BlocoDaPeca>
        </>
      ) : (
        <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
          <p className="flex items-start gap-2 rounded-xl bg-secondary/60 p-3 text-sm">
            <Lock size={18} aria-hidden className="mt-0.5 shrink-0" />
            {peca.status === "em_revisao"
              ? "O conteúdo está travado enquanto o cliente analisa."
              : "O conteúdo está travado porque já foi aprovado. Para mudar, a peça volta a rascunho e pede um novo ok."}
          </p>
          <LeituraDaPeca peca={peca} orgId={org_id} />
          {peca.status === "em_revisao" ? (
            <DecisaoDaPeca key={peca.versao} peca={peca} pelaAgencia />
          ) : null}
        </section>
      )}

      <ArquivoParaIa
        peca={{ ...peca, blocos, criativos, legenda, instrucoes }}
        ganchoId={gancho_id}
        aoMudarProducao={(producao) => mudarCampo({ producao })}
        aoMudarInstrucoes={(texto) => {
          setInstrucoes(texto);
          mudar({ instrucoes: texto });
        }}
      />
      <PostDaPeca peca={peca} />
      <ResultadosDaPeca peca={peca} podeEditar />
      <Historico registros={historico} />
      {dialogo}
    </>
  );
}

function Titulo({
  valor,
  podeEditar,
  aoSalvar,
}: {
  valor: string;
  podeEditar: boolean;
  aoSalvar: (titulo: string) => void;
}) {
  const [texto, setTexto] = useState(valor);
  if (!podeEditar) {
    return <h1 className="text-xl font-semibold [overflow-wrap:anywhere]">{valor}</h1>;
  }
  return (
    <input
      value={texto}
      maxLength={255}
      aria-label="Título da peça"
      placeholder="Título da peça"
      onFocus={(e) => {
        if (texto === "Nova peça") e.target.select();
      }}
      onChange={(e) => setTexto(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      onBlur={() => {
        const novo = texto.trim();
        if (!novo) setTexto(valor);
        else if (novo !== valor) aoSalvar(novo);
      }}
      className="min-h-12 w-full rounded-xl border bg-background px-3 text-lg font-semibold outline-hidden focus:border-primary"
    />
  );
}

function Campo({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <span className="text-sm font-medium">{rotulo}</span>
      {children}
    </div>
  );
}

function Lista<T extends string>({
  rotulo,
  valor,
  opcoes,
  desligado,
  aoMudar,
}: {
  rotulo: string;
  valor: T | null;
  opcoes: readonly { id: T; rotulo: string }[];
  desligado?: boolean;
  aoMudar: (valor: T | null) => void;
}) {
  return (
    <SelectDoApp
      aria-label={rotulo}
      value={valor ?? ""}
      disabled={desligado}
      onChange={(e) => aoMudar(opcoes.find((o) => o.id === e.target.value)?.id ?? null)}
      className="min-h-11 w-full"
    >
      <option value="">Não definido</option>
      {opcoes.map((o) => (
        <option key={o.id} value={o.id}>
          {o.rotulo}
        </option>
      ))}
    </SelectDoApp>
  );
}

const QUANDO = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" });
const quando = (iso: string) => QUANDO.format(new Date(iso));

const NO_HISTORICO: Record<RegistroDaPeca["tipo"], string> = {
  envio: "Enviada para aprovação",
  aprovacao: "Aprovada",
  ajuste: "Ajuste pedido",
};

function Historico({ registros }: { registros: RegistroDaPeca[] }) {
  if (registros.length === 0) return null;
  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-3")}>
      <h2 className="text-base font-semibold">Histórico</h2>
      <ol className="grid gap-3">
        {registros.map((r) => (
          <li key={r.id} className="border-l-2 pl-3 text-sm">
            <p className="font-medium">
              {NO_HISTORICO[r.tipo]} · versão {r.versao}
            </p>
            <p className="text-muted-foreground">
              {[
                r.autor_nome,
                r.tipo !== "envio" && r.pela_agencia ? "agência, em nome do cliente" : "",
                quando(r.created_at),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {r.comentario ? (
              <p className="mt-1 [overflow-wrap:anywhere] whitespace-pre-wrap">{r.comentario}</p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
