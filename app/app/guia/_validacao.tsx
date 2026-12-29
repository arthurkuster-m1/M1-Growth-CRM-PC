"use client";

import Link from "next/link";
import { useEffect, useId, useState, type ReactNode } from "react";

import { CampoDeCentavos } from "@/components/ui/CampoDeMoeda";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useContactList } from "@/hooks/contacts/useContactList";
import { useSalvarValidacaoDoGuia } from "@/hooks/guia/useSalvarRespostaDoGuia";
import { rotuloDoContato } from "@/lib/contacts/rotulo-do-contato";
import {
  REGRA_PADRAO,
  RESPOSTAS_DA_OFERTA,
  comConversa,
  comRodadaNova,
  objecaoQueSeRepete,
  resumoDaRodada,
  resumoDasRodadas,
  rodadaAtual,
  semConversa,
  vereditoDaRodada,
  type ConversaDeValidacao,
  type RespostaDaOferta,
  type Validacao,
  type Veredito,
} from "@/lib/guia/validacao";
import { formatCentsBRL } from "@/lib/money";
import {
  ArrowRight,
  ArrowsClockwise,
  CaretRight,
  CheckCircle,
  Clock,
  Gear,
  Plus,
  Trash,
  Warning,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { TIPOS_DE_OBJECAO, rotuloDaObjecao, type TipoDeObjecao } from "@/lib/vendas/objecoes";

const CAMPO =
  "w-full rounded-xl border bg-background px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring";
const PRIMARIO =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground disabled:opacity-50";
const SECUNDARIO =
  "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border bg-card px-4 text-base font-semibold hover:bg-secondary disabled:opacity-50";

const COR_DA_RESPOSTA: Record<RespostaDaOferta, string> = {
  comprou: "bg-success",
  pensar: "bg-warning",
  nao: "bg-destructive",
};
const VISUAL: Record<Veredito["tipo"], { classe: string; icone: typeof Clock }> = {
  andamento: { classe: "bg-secondary", icone: Clock },
  aprovada: { classe: "bg-success-bg text-success-fg", icone: CheckCircle },
  ajustar: { classe: "bg-warning-bg text-warning-fg", icone: ArrowsClockwise },
  voltar: { classe: "bg-warning-bg text-warning-fg", icone: Warning },
};
/** Quantas conversas aparecem antes de "Ver todas". */
const NA_TELA = 4;

const hoje = (): string => new Date().toLocaleDateString("sv-SE");
const rotuloDaResposta = (c: ConversaDeValidacao) =>
  !c.temProblema
    ? "Não tem o problema"
    : (RESPOSTAS_DA_OFERTA.find((r) => r.id === c.resposta)?.rotulo ?? "Sem resposta");

/**
 * AS CONVERSAS DE VALIDAÇÃO, no topo da etapa "Validar a oferta": o placar da rodada, o veredito e cada
 * conversa. As contas moram em `lib/guia/validacao.ts`.
 */
export function ConversasDeValidacao({
  validacao: v,
  podeEditar,
  aoSeguir,
}: {
  validacao: Validacao;
  podeEditar: boolean;
  /** Leva o plano para "Gerar mais contatos". Ausente quando o plano já passou da validação. */
  aoSeguir?: () => void;
}) {
  const salvar = useSalvarValidacaoDoGuia();
  const [janela, setJanela] = useState<"nova" | "rodada" | "regra" | ConversaDeValidacao | null>(
    null,
  );
  const [todas, setTodas] = useState(false);
  const titulo = useId();
  const regra = v.regra ?? REGRA_PADRAO;
  const r = resumoDaRodada(v);
  const veredito = vereditoDaRodada(v);
  const { classe, icone: Icone } = VISUAL[veredito.tipo];
  const daRodada = v.conversas.filter((c) => c.rodada === r.rodada);
  const contam = daRodada.filter((c) => c.temProblema && c.resposta);
  const recentes = [...daRodada].reverse();
  const anteriores = resumoDasRodadas(v).slice(0, -1).reverse();
  const repete = objecaoQueSeRepete(r);
  const fechar = () => setJanela(null);
  const pede = veredito.tipo === "ajustar" || veredito.tipo === "voltar";

  return (
    <section aria-labelledby={titulo} className="grid gap-4 border-b p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className="grid min-w-0 flex-1 gap-0.5">
          <h4 id={titulo} className="text-lg leading-tight font-semibold">
            Conversas de validação
          </h4>
          <p className="text-sm text-muted-foreground">
            {r.rodada > 1
              ? `Rodada ${r.rodada} · mudou: ${r.mudou ?? "a oferta"}`
              : "Ofereça de verdade e registre o que cada pessoa respondeu."}
          </p>
        </div>
        {podeEditar ? (
          <button
            type="button"
            aria-label="Mudar a regra do veredito"
            title="Mudar a regra do veredito"
            onClick={() => setJanela("regra")}
            className="grid size-11 shrink-0 place-items-center rounded-xl border bg-card hover:bg-secondary"
          >
            <Gear size={20} aria-hidden />
          </button>
        ) : null}
      </div>

      <div className="grid gap-3">
        <div aria-hidden className="flex gap-1">
          {Array.from({ length: Math.max(regra.conversas, contam.length) }, (_, i) => (
            <span
              key={i}
              className={cn(
                "h-3 min-w-0 flex-1 rounded-full",
                contam[i]?.resposta ? COR_DA_RESPOSTA[contam[i].resposta] : "bg-secondary",
              )}
            />
          ))}
        </div>
        <dl className="grid divide-y rounded-xl border sm:grid-cols-3 sm:gap-2 sm:divide-y-0 sm:rounded-none sm:border-0">
          <Numero rotulo="Conversas" valor={`${r.contam} de ${regra.conversas}`} />
          <Numero rotulo="Compraram" valor={String(r.compraram)} ponto="bg-success" />
          <Numero rotulo="Vão pensar" valor={String(r.pensando)} ponto="bg-warning" />
        </dl>
        {r.semProblema > 0 || repete ? (
          <p className="text-sm text-muted-foreground">
            {[
              repete ? `Objeção mais comum: ${rotuloDaObjecao(repete).toLowerCase()}.` : null,
              r.semProblema > 0
                ? `${r.semProblema} ${r.semProblema === 1 ? "pessoa não tinha" : "pessoas não tinham"} o problema e não ${r.semProblema === 1 ? "entra" : "entram"} na conta.`
                : null,
            ]
              .filter(Boolean)
              .join(" ")}
          </p>
        ) : null}
      </div>

      <div role="status" className={cn("flex gap-3 rounded-2xl px-4 py-3", classe)}>
        <Icone size={22} weight="fill" className="mt-0.5 shrink-0" aria-hidden />
        <div className="grid gap-0.5">
          <strong className="text-base">{veredito.titulo}</strong>
          <span className="text-base leading-snug">{veredito.texto}</span>
        </div>
      </div>

      {podeEditar ? (
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            onClick={() => setJanela("nova")}
            className={veredito.tipo === "andamento" ? PRIMARIO : cn(SECUNDARIO, "order-2")}
          >
            <Plus size={18} weight="bold" aria-hidden />
            Registrar conversa
          </button>
          {contam.length > 0 ? (
            <button
              type="button"
              onClick={() => setJanela("rodada")}
              className={pede ? cn(PRIMARIO, "order-1") : cn(SECUNDARIO, "order-3")}
            >
              <ArrowsClockwise size={18} aria-hidden />
              Abrir nova rodada
            </button>
          ) : null}
          {aoSeguir && contam.length > 0 ? (
            <button
              type="button"
              onClick={aoSeguir}
              className={
                veredito.tipo === "aprovada" ? cn(PRIMARIO, "order-1") : cn(SECUNDARIO, "order-3")
              }
            >
              {veredito.tipo === "aprovada" ? "Seguir para os contatos" : "Seguir mesmo assim"}
              <ArrowRight size={18} aria-hidden />
            </button>
          ) : null}
          {daRodada.length === 0 && r.rodada > 1 ? (
            <button
              type="button"
              className={cn(SECUNDARIO, "order-3")}
              onClick={() =>
                void salvar(
                  (x) =>
                    x.conversas.some((c) => c.rodada === rodadaAtual(x))
                      ? x
                      : { ...x, mudancas: x.mudancas?.slice(0, -1) },
                  "Rodada cancelada.",
                )
              }
            >
              Cancelar esta rodada
            </button>
          ) : null}
        </div>
      ) : null}

      {recentes.length > 0 ? (
        <div className="overflow-hidden rounded-2xl border">
          <ul className="divide-y">
            {(todas ? recentes : recentes.slice(0, NA_TELA)).map((c) => (
              <Linha
                key={c.id}
                conversa={c}
                aoAbrir={podeEditar ? () => setJanela(c) : undefined}
              />
            ))}
          </ul>
          {recentes.length > NA_TELA ? (
            <button
              type="button"
              aria-expanded={todas}
              onClick={() => setTodas((x) => !x)}
              className="min-h-12 w-full border-t px-4 text-base font-semibold hover:bg-secondary"
            >
              {todas ? "Ver menos" : `Ver todas as ${recentes.length}`}
            </button>
          ) : null}
        </div>
      ) : null}

      {anteriores.length > 0 ? (
        <div className="grid gap-2">
          <h5 className="text-base font-semibold">Rodadas anteriores</h5>
          <ul className="grid gap-2">
            {anteriores.map((x) => (
              <li key={x.rodada} className="rounded-xl bg-secondary px-4 py-3 text-base">
                <strong>Rodada {x.rodada}:</strong> {x.compraram} de {x.contam} compraram
                {x.objecoes[0]
                  ? `, objeção principal ${rotuloDaObjecao(x.objecoes[0].tipo).toLowerCase()}`
                  : ""}
                .{x.mudou ? ` Tinha mudado: ${x.mudou}` : ""}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {janela === "nova" || (janela && typeof janela === "object") ? (
        <JanelaDaConversa
          conversa={typeof janela === "object" ? janela : undefined}
          precoInicial={[...v.conversas].reverse().find((c) => c.precoCents)?.precoCents ?? null}
          aoSalvar={(c) =>
            salvar((x) => comConversa(x, c), c.id ? "Conversa atualizada." : "Conversa registrada.")
          }
          aoApagar={(id) => salvar((x) => semConversa(x, id), "Conversa apagada.")}
          aoFechar={fechar}
        />
      ) : null}
      {janela === "rodada" ? (
        <JanelaDaRodada
          numero={r.rodada + 1}
          aoSalvar={(mudou) =>
            salvar((x) => comRodadaNova(x, mudou), `Rodada ${r.rodada + 1} aberta.`)
          }
          aoFechar={fechar}
        />
      ) : null}
      {janela === "regra" ? (
        <JanelaDaRegra
          regra={regra}
          aoSalvar={(nova) => salvar((x) => ({ ...x, regra: nova }), "Regra atualizada.")}
          aoFechar={fechar}
        />
      ) : null}
    </section>
  );
}

function Numero({ rotulo, valor, ponto }: { rotulo: string; valor: string; ponto?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 px-3 py-2 sm:grid sm:content-start sm:justify-stretch sm:gap-0.5 sm:rounded-xl sm:border sm:py-2.5">
      <dt className="flex items-center gap-1.5 text-sm text-muted-foreground">
        {ponto ? <span aria-hidden className={cn("size-2 shrink-0 rounded-full", ponto)} /> : null}
        {rotulo}
      </dt>
      <dd className="text-lg font-bold tabular-nums sm:text-xl">{valor}</dd>
    </div>
  );
}

function Linha({ conversa: c, aoAbrir }: { conversa: ConversaDeValidacao; aoAbrir?: () => void }) {
  const conteudo = (
    <>
      <span
        aria-hidden
        className={cn(
          "mt-1.5 size-3 shrink-0 rounded-full",
          c.resposta ? COR_DA_RESPOSTA[c.resposta] : "bg-border",
        )}
      />
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-base leading-snug font-semibold">{c.nome}</span>
        <span className="text-sm text-muted-foreground">
          {[
            rotuloDaResposta(c),
            c.objecao ? `objeção: ${rotuloDaObjecao(c.objecao).toLowerCase()}` : null,
            c.precoCents ? formatCentsBRL(c.precoCents) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </span>
        {c.frase ? (
          <span className="line-clamp-2 text-base leading-snug break-words">“{c.frase}”</span>
        ) : null}
      </span>
    </>
  );
  return (
    <li>
      {aoAbrir ? (
        <button
          type="button"
          onClick={aoAbrir}
          className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-secondary/60"
        >
          {conteudo}
          <CaretRight size={18} aria-hidden className="mt-1 shrink-0 text-muted-foreground" />
        </button>
      ) : (
        <div className="flex items-start gap-3 px-4 py-3">{conteudo}</div>
      )}
    </li>
  );
}

// ─── as janelas ───────────────────────────────────────────────────────────────────────────────

function Janela({
  titulo,
  descricao,
  aoFechar,
  children,
  rodape,
}: {
  titulo: string;
  descricao: string;
  aoFechar: () => void;
  children: ReactNode;
  rodape: ReactNode;
}) {
  return (
    <Dialog open onOpenChange={(abre) => !abre && aoFechar()}>
      <DialogContent
        // O foco vai para a janela: num campo, o celular abriria o teclado sozinho.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).focus();
        }}
        className="flex max-h-[calc(100dvh-1.5rem)] max-w-xl flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="border-b px-4 pt-5 pr-14 pb-4 sm:px-6">
          <DialogTitle className="text-left text-xl font-bold">{titulo}</DialogTitle>
          <DialogDescription className="text-left text-base">{descricao}</DialogDescription>
        </DialogHeader>
        <div className="grid min-h-0 flex-1 content-start gap-5 overflow-y-auto p-4 sm:p-6">
          {children}
        </div>
        <div className="grid gap-2 border-t p-3 sm:px-6 sm:py-4">{rodape}</div>
      </DialogContent>
    </Dialog>
  );
}

function Rotulado({ rotulo, children }: { rotulo: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-base font-medium">
        {rotulo}
      </label>
      {children(id)}
    </div>
  );
}

/** Uma escolha entre poucas, em botões grandes. Tocar de novo na escolhida limpa, quando pode. */
function Escolha<T extends string>({
  rotulo,
  opcoes,
  valor,
  aoEscolher,
  limpa = false,
}: {
  rotulo: string;
  opcoes: ReadonlyArray<{ id: T; rotulo: string }>;
  valor: T | null;
  aoEscolher: (v: T | null) => void;
  limpa?: boolean;
}) {
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <span id={id} className="text-base font-medium">
        {rotulo}
      </span>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-2">
        {opcoes.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={valor === o.id}
            onClick={() => aoEscolher(limpa && valor === o.id ? null : o.id)}
            className={cn(
              "min-h-11 rounded-full border px-4 py-2 text-base font-medium",
              valor === o.id
                ? "border-primary bg-accent-soft text-primary"
                : "bg-card hover:bg-secondary",
            )}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
}

const SIM_OU_NAO = [
  { id: "sim", rotulo: "Sim" },
  { id: "nao", rotulo: "Não" },
] as const;

function JanelaDaConversa({
  conversa,
  precoInicial,
  aoSalvar,
  aoApagar,
  aoFechar,
}: {
  conversa?: ConversaDeValidacao;
  /** O preço da última conversa: quase sempre é o mesmo. */
  precoInicial: number | null;
  aoSalvar: (c: Omit<ConversaDeValidacao, "id" | "rodada"> & { id?: string }) => Promise<boolean>;
  aoApagar: (id: string) => Promise<boolean>;
  aoFechar: () => void;
}) {
  const [nome, setNome] = useState(conversa?.nome ?? "");
  const [contatoId, setContatoId] = useState(conversa?.contatoId);
  const [tem, setTem] = useState<"sim" | "nao" | null>(
    conversa ? (conversa.temProblema ? "sim" : "nao") : null,
  );
  const [frase, setFrase] = useState(conversa?.frase ?? "");
  const [resposta, setResposta] = useState<RespostaDaOferta | null>(conversa?.resposta ?? null);
  const [preco, setPreco] = useState<number | null>(
    conversa ? (conversa.precoCents ?? null) : precoInicial,
  );
  const [objecao, setObjecao] = useState<TipoDeObjecao | null>(conversa?.objecao ?? null);
  const [objecaoFrase, setObjecaoFrase] = useState(conversa?.objecaoFrase ?? "");
  const [salvando, setSalvando] = useState(false);

  const falta = !nome.trim()
    ? "Diga com quem foi"
    : tem === null
      ? "Diga se a pessoa tem o problema"
      : tem === "sim" && !resposta
        ? "Diga o que ela respondeu"
        : null;
  const fazer = async (acao: () => Promise<boolean>) => {
    setSalvando(true);
    if (await acao()) aoFechar();
    else setSalvando(false);
  };

  return (
    <Janela
      titulo={conversa ? "Editar conversa" : "Registrar conversa"}
      descricao="Escreva com as palavras da pessoa: elas viram anúncio, página e roteiro."
      aoFechar={aoFechar}
      rodape={
        <>
          <button
            type="button"
            className={PRIMARIO}
            disabled={falta !== null || salvando}
            onClick={() =>
              void fazer(() =>
                aoSalvar({
                  ...(conversa ? { id: conversa.id } : {}),
                  em: conversa?.em ?? hoje(),
                  nome: nome.trim(),
                  ...(contatoId ? { contatoId } : {}),
                  temProblema: tem === "sim",
                  frase,
                  ...(resposta ? { resposta } : {}),
                  ...(preco ? { precoCents: preco } : {}),
                  ...(objecao ? { objecao } : {}),
                  objecaoFrase: objecao ? objecaoFrase : "",
                }),
              )
            }
          >
            {salvando ? "Salvando…" : (falta ?? "Salvar conversa")}
          </button>
          {conversa ? (
            <button
              type="button"
              className={SECUNDARIO}
              disabled={salvando}
              onClick={() => void fazer(() => aoApagar(conversa.id))}
            >
              <Trash size={18} aria-hidden />
              Apagar conversa
            </button>
          ) : null}
        </>
      }
    >
      <Rotulado rotulo="Com quem foi?">
        {(id) => (
          <div className="grid gap-2">
            <input
              id={id}
              value={nome}
              maxLength={80}
              autoComplete="off"
              placeholder="Nome, ou procure no CRM"
              onChange={(e) => {
                setNome(e.target.value);
                setContatoId(undefined);
              }}
              className={cn(CAMPO, "h-12")}
            />
            {contatoId ? (
              <Link
                href={`/app/contacts/${contatoId}`}
                className="inline-flex min-h-11 w-fit items-center gap-1.5 text-base font-medium text-primary"
              >
                <CheckCircle size={18} weight="fill" aria-hidden />
                Ligada ao CRM: ver o contato
              </Link>
            ) : (
              <DoCrm
                termo={nome === conversa?.nome ? "" : nome}
                aoEscolher={(c) => {
                  setNome(c.nome);
                  setContatoId(c.id);
                }}
              />
            )}
          </div>
        )}
      </Rotulado>
      <Escolha
        rotulo="Tem o problema que a oferta resolve?"
        opcoes={SIM_OU_NAO}
        valor={tem}
        aoEscolher={setTem}
      />
      {tem === "sim" ? (
        <>
          <Rotulado rotulo="Como ela descreveu o problema?">
            {(id) => (
              <textarea
                id={id}
                value={frase}
                maxLength={600}
                rows={3}
                placeholder="Ex.: Eu perco cliente porque demoro a responder"
                onChange={(e) => setFrase(e.target.value)}
                className={cn(CAMPO, "py-3 leading-relaxed")}
              />
            )}
          </Rotulado>
          <Escolha
            rotulo="O que ela respondeu à oferta?"
            opcoes={RESPOSTAS_DA_OFERTA}
            valor={resposta}
            aoEscolher={setResposta}
          />
          <Rotulado rotulo="Preço que você ofereceu">
            {(id) => (
              <CampoDeCentavos
                id={id}
                centavos={preco}
                aoMudar={setPreco}
                className={cn(CAMPO, "h-12")}
              />
            )}
          </Rotulado>
          <Escolha
            rotulo="Objeção principal, se teve"
            opcoes={TIPOS_DE_OBJECAO}
            valor={objecao}
            aoEscolher={setObjecao}
            limpa
          />
          {objecao ? (
            <Rotulado rotulo="O que ela disse?">
              {(id) => (
                <textarea
                  id={id}
                  value={objecaoFrase}
                  maxLength={600}
                  rows={2}
                  placeholder="Ex.: Este mês o caixa está apertado"
                  onChange={(e) => setObjecaoFrase(e.target.value)}
                  className={cn(CAMPO, "py-3 leading-relaxed")}
                />
              )}
            </Rotulado>
          ) : null}
        </>
      ) : tem === "nao" ? (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-base">
          Fica registrada, mas não entra na conta: quem não tem o problema não avalia a oferta.
        </p>
      ) : null}
    </Janela>
  );
}

/** Os contatos do CRM com esse nome. Escolher um liga a conversa a ele. */
function DoCrm({
  termo,
  aoEscolher,
}: {
  termo: string;
  aoEscolher: (c: { id: string; nome: string }) => void;
}) {
  const [busca, setBusca] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setBusca(termo.trim()), 250);
    return () => clearTimeout(id);
  }, [termo]);
  return busca.length >= 2 && termo.trim().length >= 2 ? (
    <Achados busca={busca} aoEscolher={aoEscolher} />
  ) : null;
}

function Achados({
  busca,
  aoEscolher,
}: {
  busca: string;
  aoEscolher: (c: { id: string; nome: string }) => void;
}) {
  const lista = useContactList({ search: busca, limit: 4 });
  const achados = (lista.data?.pages.flatMap((p) => p.data) ?? [])
    .filter((c) => !c.is_anonymized && (c.display_name || c.name))
    .slice(0, 4);
  if (achados.length === 0) return null;
  return (
    <ul aria-label="Contatos do CRM" className="divide-y overflow-hidden rounded-xl border">
      {achados.map((c) => {
        const nome = rotuloDoContato(c);
        return (
          <li key={c.id}>
            <button
              type="button"
              // Só o primeiro nome fica guardado aqui: o resto continua no contato.
              onClick={() => aoEscolher({ id: c.id, nome: nome.split(/\s+/)[0]!.slice(0, 80) })}
              className="flex min-h-12 w-full items-center justify-between gap-3 px-3 py-2 text-left text-base hover:bg-secondary"
            >
              <span className="min-w-0 truncate">{nome}</span>
              <span className="shrink-0 text-sm text-muted-foreground">Está no CRM</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function JanelaDaRodada({
  numero,
  aoSalvar,
  aoFechar,
}: {
  numero: number;
  aoSalvar: (mudou: string) => Promise<boolean>;
  aoFechar: () => void;
}) {
  const [mudou, setMudou] = useState("");
  const [salvando, setSalvando] = useState(false);
  return (
    <Janela
      titulo={`Abrir a rodada ${numero}`}
      descricao="A contagem começa de novo com a oferta mudada. A rodada anterior fica guardada para comparar."
      aoFechar={aoFechar}
      rodape={
        <button
          type="button"
          className={PRIMARIO}
          disabled={!mudou.trim() || salvando}
          onClick={async () => {
            setSalvando(true);
            if (await aoSalvar(mudou)) aoFechar();
            else setSalvando(false);
          }}
        >
          Abrir rodada
        </button>
      }
    >
      <Rotulado rotulo="O que mudou na oferta?">
        {(id) => (
          <textarea
            id={id}
            value={mudou}
            maxLength={300}
            rows={3}
            placeholder="Uma coisa só. Ex.: garantia de 7 dias"
            onChange={(e) => setMudou(e.target.value)}
            className={cn(CAMPO, "py-3 leading-relaxed")}
          />
        )}
      </Rotulado>
    </Janela>
  );
}

function JanelaDaRegra({
  regra,
  aoSalvar,
  aoFechar,
}: {
  regra: { conversas: number; vendas: number };
  aoSalvar: (r: { conversas: number; vendas: number }) => Promise<boolean>;
  aoFechar: () => void;
}) {
  const [conversas, setConversas] = useState(String(regra.conversas));
  const [vendas, setVendas] = useState(String(regra.vendas));
  const [salvando, setSalvando] = useState(false);
  const [c, n] = [Number(conversas), Number(vendas)];
  const vale = Number.isInteger(c) && Number.isInteger(n) && n >= 1 && c >= n && c <= 100;
  const numero = (rotulo: string, valor: string, mudar: (x: string) => void) => (
    <Rotulado rotulo={rotulo}>
      {(id) => (
        <input
          id={id}
          inputMode="numeric"
          value={valor}
          maxLength={3}
          onChange={(e) => mudar(e.target.value.replace(/\D/g, ""))}
          className={cn(CAMPO, "h-12")}
        />
      )}
    </Rotulado>
  );
  return (
    <Janela
      titulo="Regra do veredito"
      descricao="Dez conversas dão uma direção, não uma certeza. Ticket alto pode pedir menos vendas."
      aoFechar={aoFechar}
      rodape={
        <button
          type="button"
          className={PRIMARIO}
          disabled={!vale || salvando}
          onClick={async () => {
            setSalvando(true);
            if (await aoSalvar({ conversas: c, vendas: n })) aoFechar();
            else setSalvando(false);
          }}
        >
          {vale ? "Salvar regra" : "As vendas não podem passar das conversas"}
        </button>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {numero("Conversas por rodada", conversas, setConversas)}
        {numero("Vendas para aprovar", vendas, setVendas)}
      </div>
    </Janela>
  );
}
