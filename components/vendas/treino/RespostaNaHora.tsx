"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { useActiveOrgSeguro, useUsuarioSeguro } from "@/hooks/auth/AuthProvider";
import { usePlanoAbre } from "@/hooks/auth/usePlano";
import {
  useAcaoNoBanco,
  useBancoDeObjecoes,
  useLicoes,
  useRespostaNaHora,
  type BancoDeObjecoes,
} from "@/hooks/vendas/useTreinoDeVendas";
import { useDitado } from "@/hooks/voice/useDitado";
import { ApiError } from "@/lib/api/types";
import { roleAtLeast } from "@/lib/auth/types";
import { CaretDown, ChatCircle, Microphone, Sparkle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import type { ConteudoDaObjecao, ItemDoBanco } from "@/lib/vendas/banco";
import { TAMANHO_DO_QUE_OUVIU, acharNoBanco, daOferta } from "@/lib/vendas/na-hora";
import { TIPOS_DE_OBJECAO, type TipoDeObjecao } from "@/lib/vendas/objecoes";
import { buscarTecnicas, tecnicasEmVigor } from "@/lib/vendas/tecnicas";

import { RespostaDaObjecao } from "./BancoDeObjecoes";
import { Aviso, CAMPO, Escolha, Janela, PRIMARIO, SECUNDARIO } from "./pecas";
import { TecnicasRapidas } from "./TecnicasRapidas";

/** O plano abre Vendas, e a pessoa é vendedora em diante? */
export function useAjudaDeVendas(): boolean {
  const org = useActiveOrgSeguro();
  const user = useUsuarioSeguro();
  const noPlano = usePlanoAbre("/app/vendas/objecoes");
  const daAgencia = user?.is_platform_admin && !user.support;
  return noPlano && Boolean(daAgencia || roleAtLeast(org?.role, "agent"));
}

/** O botão que acompanha o roteiro da reunião de vendas (página do compromisso, na Agenda). */
export function ResponderObjecao() {
  const pode = useAjudaDeVendas();
  const [aberta, setAberta] = useState(false);
  // Mora aqui, e não na janela: escolhida uma vez, vale até o fim da reunião.
  const [oferta, setOferta] = useState<string | null>(null);
  if (!pode) return null;
  return (
    <div className="sticky bottom-3 z-10 mt-4 flex justify-center">
      <button
        type="button"
        className={cn(PRIMARIO, "w-full shadow-lg sm:w-auto")}
        onClick={() => setAberta(true)}
      >
        <ChatCircle size={20} aria-hidden />
        Responder objeção
      </button>
      {aberta ? (
        <JanelaNaHora
          oferta={oferta}
          aoEscolherOferta={setOferta}
          aoFechar={() => setAberta(false)}
        />
      ) : null}
    </div>
  );
}

type ComOferta = {
  oferta: string | null;
  aoEscolherOferta: (chave: string | null) => void;
  aoFechar: () => void;
  /** O título da etapa do roteiro, no modo reunião. */
  etapa?: string;
  /** Já abre com o microfone ligado. */
  ouvirAoAbrir?: boolean;
};

/** Até aqui é uma busca ("nota", "sócio"); mais que isso é uma frase. */
const PALAVRAS_DE_UMA_BUSCA = 4;

export function JanelaNaHora(p: ComOferta) {
  const banco = useBancoDeObjecoes();
  const licoes = useLicoes();
  const campo = useRef<HTMLTextAreaElement>(null);
  const [ouviu, setOuviu] = useState("");
  const [tipo, setTipo] = useState<TipoDeObjecao | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);
  const pedir = useRespostaNaHora();
  const mudar = (texto: string) => {
    setOuviu(texto);
    setTipo(null);
    setAberta(null);
    pedir.reset();
  };
  const ditado = useDitado(mudar, TAMANHO_DO_QUE_OUVIU);
  const { comecar } = ditado;
  const ligar = useRef(p.ouvirAoAbrir ? comecar : null);
  useEffect(() => {
    ligar.current?.("");
    ligar.current = null;
  }, []);

  const ofertas = banco.data?.ofertas ?? [];
  // Com uma oferta só, não há o que perguntar.
  const oferta = p.oferta ?? (ofertas.length === 1 ? ofertas[0]!.chave : null);
  const itens = daOferta(banco.data?.itens ?? [], oferta);
  const frase = ouviu.trim();
  const achadas = frase
    ? acharNoBanco(itens, frase)
    : itens.filter((i) => i.tipo === tipo).map((item) => ({ item, certeza: false }));
  // Quem está na reunião não tem tempo de procurar: a mais provável já vem aberta.
  const mostrada = aberta ?? (achadas[0]?.certeza ? achadas[0].item.chave : null);
  const daIa = pedir.data && pedir.variables?.ouviu === frase ? pedir.data : null;
  const podePedir = frase.length >= 3 && !pedir.isPending && Boolean(banco.data);
  const perguntar = () => {
    if (!podePedir) return;
    // O que ainda ia chegar do microfone mudaria a pergunta depois de enviada.
    ditado.largar();
    pedir.mutate({ ouviu: frase, oferta, etapa: p.etapa });
  };
  const tecnicas = tecnicasEmVigor(licoes.data?.tecnicasEditadas ?? {}, licoes.data?.tecnicasNovas);
  const buscadas =
    frase && !ditado.ouvindo && frase.split(/\s+/).length <= PALAVRAS_DE_UMA_BUSCA
      ? buscarTecnicas(tecnicas, frase).slice(0, 3)
      : [];

  return (
    <Janela
      titulo="O que o cliente falou?"
      descricao="Escreva, ou ligue o microfone e recapitule em voz alta."
      foco={campo}
      aoFechar={p.aoFechar}
      rodape={
        <button
          type="button"
          className={achadas.some((x) => x.certeza) || daIa ? SECUNDARIO : PRIMARIO}
          disabled={!podePedir}
          onClick={perguntar}
        >
          <Sparkle size={18} aria-hidden />
          {pedir.isPending
            ? "A IA está pensando…"
            : daIa
              ? "Pedir outra à IA"
              : frase && achadas.length > 0
                ? "Nenhuma serve? Pedir à IA"
                : "Pedir uma resposta à IA"}
        </button>
      }
    >
      <form
        className="grid gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          perguntar();
        }}
      >
        <textarea
          ref={campo}
          rows={2}
          value={ouviu}
          maxLength={TAMANHO_DO_QUE_OUVIU}
          enterKeyHint="go"
          aria-label="O que o cliente falou"
          placeholder="Ex.: achei caro, vou pensar"
          onChange={(e) => {
            // Corrigiu à mão: a próxima palavra ouvida apagaria a correção.
            ditado.largar();
            mudar(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
            e.preventDefault();
            perguntar();
          }}
          className={cn(CAMPO, "field-sizing-content max-h-48 resize-none py-3 leading-relaxed")}
        />
        {ditado.disponivel ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <button
              type="button"
              aria-pressed={ditado.ouvindo}
              className={cn(
                SECUNDARIO,
                "min-h-11",
                ditado.ouvindo && "border-error-fg bg-error-bg text-error-fg hover:bg-error-bg",
              )}
              onClick={() => (ditado.ouvindo ? ditado.parar() : ditado.comecar(frase))}
            >
              <Microphone size={20} weight={ditado.ouvindo ? "fill" : "regular"} aria-hidden />
              {ditado.ouvindo ? "Parar de ouvir" : "Ouvir"}
            </button>
            <p role="status" className="min-w-0 flex-1 text-sm text-muted-foreground">
              {ditado.ouvindo
                ? "Ouvindo. Terminou? Aperte Enter ou peça à IA."
                : "O som passa pelo serviço de voz do navegador. O app não guarda o áudio."}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Para falar em vez de escrever, abra o app no Chrome.
          </p>
        )}
        {ditado.erro ? <Aviso>{ditado.erro}</Aviso> : null}
        {!frase && itens.length > 0 ? (
          <Escolha
            rotulo="Ou toque no assunto"
            opcoes={TIPOS_DE_OBJECAO.filter((t) => itens.some((i) => i.tipo === t.id))}
            valor={tipo}
            limpa
            aoEscolher={(t) => {
              setTipo(t);
              setAberta(null);
            }}
          />
        ) : null}
      </form>
      {ofertas.length > 1 ? (
        <Escolha
          rotulo="Sobre qual oferta?"
          opcoes={ofertas.map((o) => ({ id: o.chave, rotulo: o.titulo }))}
          valor={p.oferta}
          limpa
          aoEscolher={(v) => {
            p.aoEscolherOferta(v);
            pedir.reset();
          }}
        />
      ) : null}

      {banco.isPending ? <p className="text-base text-muted-foreground">Carregando…</p> : null}
      {banco.isError ? (
        <div className="grid gap-2">
          <Aviso>Não foi possível abrir as respostas.</Aviso>
          <button type="button" className={SECUNDARIO} onClick={() => void banco.refetch()}>
            Tentar de novo
          </button>
        </div>
      ) : null}

      <div aria-live="polite" className="grid gap-3 empty:hidden">
        {pedir.isError ? (
          <Aviso>
            {pedir.error instanceof ApiError && pedir.error.message
              ? pedir.error.message
              : "A IA não respondeu. Tente de novo."}
          </Aviso>
        ) : null}
        {daIa?.pronta ? (
          <section className="grid gap-3 rounded-xl border-2 border-primary p-4">
            <h3 className="text-base font-semibold break-words">
              Sua empresa já tem: “{daIa.pronta.objecao}”
            </h3>
            <RespostaDaObjecao item={daIa.pronta} />
          </section>
        ) : null}
        {daIa?.nova ? (
          <NovaDaIa
            key={pedir.submittedAt}
            nova={daIa.nova}
            podeEditar={banco.data?.podeEditar ?? false}
            semBanco={banco.data?.semBanco ?? true}
          />
        ) : null}
        {daIa?.tecnica ? (
          <TecnicasRapidas
            rotulo="Uma técnica que ajuda"
            tecnicas={tecnicas.filter((t) => t.id === daIa.tecnica)}
          />
        ) : null}
      </div>

      {achadas.length > 0 && !ditado.ouvindo ? (
        <ul aria-label="Respostas aprovadas" className="divide-y overflow-hidden rounded-xl border">
          {achadas.map(({ item }) => (
            <Pronta
              key={item.chave}
              item={item}
              ofertas={oferta ? [] : ofertas}
              aberta={mostrada === item.chave}
              aoAbrir={() => setAberta(mostrada === item.chave ? "" : item.chave)}
            />
          ))}
        </ul>
      ) : frase.length >= 3 && banco.data && !daIa && !pedir.isPending && !ditado.ouvindo ? (
        <p className="text-base">Nenhuma resposta aprovada fala disso ainda.</p>
      ) : null}
      <TecnicasRapidas key={frase} rotulo="Técnicas" tecnicas={buscadas} />
    </Janela>
  );
}

function Pronta({
  item,
  ofertas,
  aberta,
  aoAbrir,
}: {
  item: ItemDoBanco;
  ofertas: BancoDeObjecoes["ofertas"];
  aberta: boolean;
  aoAbrir: () => void;
}) {
  const nome = ofertas.find((o) => o.chave === item.oferta)?.titulo;
  return (
    <li>
      <button
        type="button"
        aria-expanded={aberta}
        onClick={aoAbrir}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left hover:bg-secondary/60"
      >
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="text-base font-semibold break-words">“{item.objecao}”</span>
          {nome ? <span className="text-sm text-muted-foreground">{nome}</span> : null}
        </span>
        <CaretDown
          size={18}
          aria-hidden
          className={cn("shrink-0 text-muted-foreground", aberta && "rotate-180")}
        />
      </button>
      {aberta ? (
        <div className="border-t bg-secondary/30 px-4 py-4">
          <RespostaDaObjecao item={item} />
        </div>
      ) : null}
    </li>
  );
}

function NovaDaIa({
  nova,
  podeEditar,
  semBanco,
}: {
  nova: ConteudoDaObjecao;
  podeEditar: boolean;
  semBanco: boolean;
}) {
  const acao = useAcaoNoBanco();
  return (
    <section className="grid gap-3 rounded-xl border-2 border-primary p-4">
      <h3 className="text-base font-semibold break-words">Sugestão da IA: “{nova.objecao}”</h3>
      <Aviso>Ninguém da empresa aprovou esta resposta. Confira antes de falar.</Aviso>
      <RespostaDaObjecao item={nova} />
      {semBanco ? null : (
        <button
          type="button"
          className={SECUNDARIO}
          disabled={acao.isPending || acao.isSuccess}
          onClick={() =>
            acao.mutate(
              { acao: "salvar", chave: null, ...nova },
              {
                onSuccess: () =>
                  toast.success(podeEditar ? "Objeção salva." : "Sugestão enviada para o gerente."),
              },
            )
          }
        >
          {podeEditar
            ? acao.isSuccess
              ? "Aprovada e guardada"
              : "Aprovar e guardar"
            : acao.isSuccess
              ? "Enviada para o gerente"
              : "Enviar para o gerente"}
        </button>
      )}
    </section>
  );
}
