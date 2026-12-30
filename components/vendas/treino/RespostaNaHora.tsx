"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";

import { useActiveOrgSeguro, useUsuarioSeguro } from "@/hooks/auth/AuthProvider";
import { usePlanoAbre } from "@/hooks/auth/usePlano";
import {
  useAcaoNoBanco,
  useBancoDeObjecoes,
  useRespostaNaHora,
  type BancoDeObjecoes,
} from "@/hooks/vendas/useTreinoDeVendas";
import { ApiError } from "@/lib/api/types";
import { roleAtLeast } from "@/lib/auth/types";
import { CaretDown, ChatCircle, Sparkle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import type { ConteudoDaObjecao, ItemDoBanco } from "@/lib/vendas/banco";
import { TAMANHO_DO_QUE_OUVIU, acharNoBanco, daOferta } from "@/lib/vendas/na-hora";
import { TIPOS_DE_OBJECAO, type TipoDeObjecao } from "@/lib/vendas/objecoes";

import { RespostaDaObjecao } from "./BancoDeObjecoes";
import { Aviso, CAMPO, Escolha, Janela, PRIMARIO, SECUNDARIO } from "./pecas";

/** O botão que acompanha o roteiro da reunião de vendas (página do compromisso, na Agenda). */
export function ResponderObjecao() {
  const org = useActiveOrgSeguro();
  const user = useUsuarioSeguro();
  const noPlano = usePlanoAbre("/app/vendas/objecoes");
  const [aberta, setAberta] = useState(false);
  // Mora aqui, e não na janela: escolhida uma vez, vale até o fim da reunião.
  const [oferta, setOferta] = useState<string | null>(null);
  const daAgencia = user?.is_platform_admin && !user.support;
  if (!noPlano || !(daAgencia || roleAtLeast(org?.role, "agent"))) return null;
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
};

function JanelaNaHora(p: ComOferta) {
  const banco = useBancoDeObjecoes();
  const campo = useRef<HTMLInputElement>(null);
  const [ouviu, setOuviu] = useState("");
  const [tipo, setTipo] = useState<TipoDeObjecao | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);
  const pedir = useRespostaNaHora();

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
  const mudar = (texto: string) => {
    setOuviu(texto);
    setTipo(null);
    setAberta(null);
    pedir.reset();
  };

  return (
    <Janela
      titulo="O que o cliente falou?"
      descricao="A resposta aprovada aparece na hora."
      foco={campo}
      aoFechar={p.aoFechar}
      rodape={
        <button
          type="button"
          className={achadas.some((x) => x.certeza) || daIa ? SECUNDARIO : PRIMARIO}
          disabled={!podePedir}
          onClick={() => pedir.mutate({ ouviu: frase, oferta })}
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
          if (podePedir && achadas.length === 0) pedir.mutate({ ouviu: frase, oferta });
        }}
      >
        <input
          ref={campo}
          value={ouviu}
          maxLength={TAMANHO_DO_QUE_OUVIU}
          enterKeyHint="go"
          aria-label="O que o cliente falou"
          placeholder="Ex.: achei caro, vou pensar"
          onChange={(e) => mudar(e.target.value)}
          className={cn(CAMPO, "h-12")}
        />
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
      </div>

      {achadas.length > 0 ? (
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
      ) : frase.length >= 3 && banco.data && !daIa && !pedir.isPending ? (
        <p className="text-base">Nenhuma resposta aprovada fala disso ainda.</p>
      ) : null}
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
