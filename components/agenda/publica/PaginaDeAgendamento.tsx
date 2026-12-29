"use client";

import * as React from "react";

import { Pilula, Rotulo } from "@/components/agenda/essencial/Partes";
import { CAMPO, CARTAO } from "@/components/agenda/essencial/dados";
import { Button } from "@/components/ui/button";
import {
  DIAS_POR_VEZ,
  duracaoPorExtenso,
  QUALQUER_PROFISSIONAL,
  telefoneDoCliente,
  type MarcacaoFeita,
  type ServicoPublico,
} from "@/lib/agenda/pagina-publica";
import { proximoTelefone } from "@/lib/contacts/mascara-de-telefone";
import { somarDias } from "@/lib/inicio/datas";
import { formatCentsBRL } from "@/lib/money";
import { CaretLeft, CaretRight, CheckCircle } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

type Passo = "servico" | "horario" | "dados" | "pronto";
type Dias = Record<string, string[]>;

const SEM_CONEXAO = "Não deu certo agora. Confira a internet e tente de novo.";

async function pedir<T>(url: string, init?: RequestInit) {
  const r = await fetch(url, { cache: "no-store", ...init });
  const json = (await r.json().catch(() => null)) as {
    data?: T;
    error?: { code?: string; message?: string };
  } | null;
  return { http: r.status, data: json?.data ?? null, erro: json?.error ?? null };
}

/** Um dia do calendário (`2026-12-30`) em palavras, sem depender do fuso de quem lê. */
const doDia = (dia: string, opcoes: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("pt-BR", { ...opcoes, timeZone: "UTC" }).format(
    new Date(`${dia}T12:00:00Z`),
  );

/** Muda a cada horário escolhido e a cada resposta: só o MESMO pedido repetido usa a mesma chave. */
const chaveNova = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export function PaginaDeAgendamento({
  slug,
  nome,
  logoUrl,
  fuso,
  hoje,
  servicos,
  servicoInicial = null,
  politicaDePrivacidade,
}: {
  slug: string;
  nome: string;
  logoUrl: string | null;
  fuso: string;
  /** Hoje, no relógio da empresa (`YYYY-MM-DD`). */
  hoje: string;
  servicos: ServicoPublico[];
  /** Já escolhido no site da empresa: a página abre direto nos horários dele. */
  servicoInicial?: string | null;
  politicaDePrivacidade: string | null;
}) {
  const [servico, setServico] = React.useState<ServicoPublico | null>(
    () => servicos.find((s) => s.id === servicoInicial) ?? null,
  );
  const [passo, setPasso] = React.useState<Passo>(servico ? "horario" : "servico");
  const [profissional, setProfissional] = React.useState(QUALQUER_PROFISSIONAL);
  const [inicio, setInicio] = React.useState<string | null>(null);
  const [aviso, setAviso] = React.useState<string | null>(null);
  const [feita, setFeita] = React.useState<MarcacaoFeita | null>(null);
  const [cliente, setCliente] = React.useState({ nome: "", telefone: "", recado: "" });
  const titulo = React.useRef<HTMLHeadingElement>(null);

  const ir = (para: Passo) => {
    setPasso(para);
    // Cada passo começa pelo topo, também para quem usa leitor de tela.
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0 });
      titulo.current?.focus({ preventScroll: true });
    });
  };
  const hora = (iso: string) =>
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: fuso,
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  const quando = (iso: string) =>
    `${new Intl.DateTimeFormat("pt-BR", {
      timeZone: fuso,
      weekday: "long",
      day: "numeric",
      month: "long",
    }).format(new Date(iso))}, às ${hora(iso)}`;

  const nomeDoProfissional =
    servico?.profissionais.find((p) => p.id === profissional)?.nome ??
    (servico?.profissionais.length === 1 ? servico.profissionais[0]!.nome : null);

  return (
    <div className="min-h-dvh bg-background">
      <main className="mx-auto grid w-full max-w-xl gap-4 px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] sm:pt-8">
        <header className="flex items-center gap-4 rounded-3xl bg-primary p-5 text-primary-foreground sm:p-6">
          {logoUrl ? (
            <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- logo da marca, endereço vindo do storage */}
              <img src={logoUrl} alt="" className="max-h-full max-w-full object-contain" />
            </span>
          ) : null}
          <div className="min-w-0">
            <p className="text-sm opacity-90">Agendar horário</p>
            <h1 className="text-2xl font-bold tracking-tight break-words">{nome}</h1>
          </div>
        </header>

        {passo === "pronto" && feita ? (
          <section className={cn(CARTAO, "grid justify-items-center gap-3 p-6 text-center")}>
            <CheckCircle size={56} weight="fill" className="text-primary" aria-hidden />
            <h2 ref={titulo} tabIndex={-1} className="text-xl font-bold outline-hidden">
              Horário marcado
            </h2>
            <p className="text-base">
              <span className="block font-semibold">{feita.servico}</span>
              <span className="block first-letter:uppercase">{quando(feita.inicio)}</span>
              <span className="block text-muted-foreground">com {feita.profissional}</span>
            </p>
            <p className="text-sm text-muted-foreground">
              Se precisar mudar ou cancelar, fale com {nome}.
            </p>
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full px-5"
              onClick={() => {
                setServico(null);
                setInicio(null);
                setFeita(null);
                ir("servico");
              }}
            >
              Marcar outro horário
            </Button>
          </section>
        ) : servicos.length === 0 ? (
          <p className={cn(CARTAO, "text-sm text-muted-foreground")}>
            Ainda não há horários para marcar por aqui. Fale direto com {nome}.
          </p>
        ) : passo === "servico" || !servico ? (
          <section className={cn(CARTAO, "grid gap-3")}>
            <h2 ref={titulo} tabIndex={-1} className="text-lg font-semibold outline-hidden">
              O que você quer fazer?
            </h2>
            <ul className="grid gap-2">
              {servicos.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border px-4 py-3 text-left transition-colors hover:border-primary hover:bg-secondary/50"
                    onClick={() => {
                      setServico(s);
                      setProfissional(QUALQUER_PROFISSIONAL);
                      setInicio(null);
                      setAviso(null);
                      ir("horario");
                    }}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold break-words">{s.nome}</span>
                      <span className="block text-sm text-muted-foreground">
                        {duracaoPorExtenso(s.minutos)}
                        {s.preco_centavos ? ` · ${formatCentsBRL(s.preco_centavos)}` : ""}
                      </span>
                    </span>
                    <CaretRight size={18} aria-hidden className="shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <>
            <Resumo
              linhas={[
                servico.nome,
                passo === "dados" && inicio ? quando(inicio) : null,
                passo === "dados" && nomeDoProfissional ? `com ${nomeDoProfissional}` : null,
              ]}
              aoVoltar={() => ir(passo === "dados" ? "horario" : "servico")}
            />
            {aviso ? (
              <p role="alert" className="rounded-2xl border bg-error-bg p-4 text-sm text-error-fg">
                {aviso}
              </p>
            ) : null}
            {passo === "horario" ? (
              <EscolhaDoHorario
                key={`${servico.id}:${profissional}`}
                slug={slug}
                servico={servico}
                profissional={profissional}
                aoTrocarProfissional={setProfissional}
                hoje={hoje}
                hora={hora}
                titulo={titulo}
                aoEscolher={(iso) => {
                  setInicio(iso);
                  setAviso(null);
                  ir("dados");
                }}
              />
            ) : (
              <SeusDados
                slug={slug}
                cliente={cliente}
                aoMudar={setCliente}
                pedido={{ servico: servico.id, profissional, inicio: inicio! }}
                titulo={titulo}
                politicaDePrivacidade={politicaDePrivacidade}
                aoMarcar={(m) => {
                  setFeita(m);
                  setAviso(null);
                  ir("pronto");
                }}
                aoPerderOHorario={(mensagem) => {
                  setAviso(mensagem);
                  ir("horario");
                }}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Resumo({ linhas, aoVoltar }: { linhas: Array<string | null>; aoVoltar: () => void }) {
  return (
    <div className={cn(CARTAO, "flex items-center gap-2 p-2 pr-4")}>
      <button
        type="button"
        aria-label="Voltar"
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-secondary"
        onClick={aoVoltar}
      >
        <CaretLeft size={20} aria-hidden />
      </button>
      <p className="min-w-0 flex-1 text-sm">
        {linhas
          .filter((l) => l !== null)
          .map((l, i) => (
            <span
              key={l}
              className={cn(
                "block break-words first-letter:uppercase",
                i === 0 ? "text-base font-semibold" : "text-muted-foreground",
              )}
            >
              {l}
            </span>
          ))}
      </p>
    </div>
  );
}

function EscolhaDoHorario({
  slug,
  servico,
  profissional,
  aoTrocarProfissional,
  hoje,
  hora,
  titulo,
  aoEscolher,
}: {
  slug: string;
  servico: ServicoPublico;
  profissional: string;
  aoTrocarProfissional: (id: string) => void;
  hoje: string;
  hora: (iso: string) => string;
  titulo: React.RefObject<HTMLHeadingElement | null>;
  aoEscolher: (iso: string) => void;
}) {
  const [de, setDe] = React.useState(hoje);
  const [vez, setVez] = React.useState(0);
  const [lido, setLido] = React.useState<{ de: string; vez: number; dias: Dias | null } | null>(
    null,
  );
  const [escolhido, setEscolhido] = React.useState<string | null>(null);

  React.useEffect(() => {
    let vale = true;
    const q = new URLSearchParams({ servico: servico.id, profissional, de });
    pedir<{ dias: Dias }>(`/api/v1/agendar/${slug}/horarios?${q.toString()}`)
      .then((r) => vale && setLido({ de, vez, dias: r.data?.dias ?? null }))
      .catch(() => vale && setLido({ de, vez, dias: null }));
    return () => {
      vale = false;
    };
  }, [slug, servico.id, profissional, de, vez]);

  const carregando = lido?.de !== de || lido.vez !== vez;
  const dias = carregando ? null : lido.dias;
  const lista = Array.from({ length: DIAS_POR_VEZ }, (_, i) => somarDias(de, i));
  const temVaga = (dia: string) => (dias?.[dia]?.length ?? 0) > 0;
  const dia = escolhido && temVaga(escolhido) ? escolhido : (lista.find(temVaga) ?? null);
  const proximo = somarDias(de, DIAS_POR_VEZ);
  const haMais = proximo <= somarDias(hoje, servico.janela_em_dias);

  return (
    <section className={cn(CARTAO, "grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5")}>
      {servico.profissionais.length > 1 ? (
        <Rotulo titulo="Com quem?">
          <div className="flex flex-wrap gap-2">
            <Pilula
              ligada={profissional === QUALQUER_PROFISSIONAL}
              aoClicar={() => aoTrocarProfissional(QUALQUER_PROFISSIONAL)}
            >
              Tanto faz
            </Pilula>
            {servico.profissionais.map((p) => (
              <Pilula
                key={p.id}
                ligada={profissional === p.id}
                aoClicar={() => aoTrocarProfissional(p.id)}
              >
                {p.nome}
              </Pilula>
            ))}
          </div>
        </Rotulo>
      ) : null}

      <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 ref={titulo} tabIndex={-1} className="text-lg font-semibold outline-hidden">
            Escolha o dia
          </h2>
          <div className="flex">
            <Seta
              rotulo="Dias anteriores"
              desligada={de <= hoje}
              aoClicar={() => setDe(somarDias(de, -DIAS_POR_VEZ))}
            >
              <CaretLeft size={18} aria-hidden />
            </Seta>
            <Seta rotulo="Próximos dias" desligada={!haMais} aoClicar={() => setDe(proximo)}>
              <CaretRight size={18} aria-hidden />
            </Seta>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {lista.map((d) => (
            <button
              key={d}
              type="button"
              disabled={!temVaga(d)}
              aria-pressed={d === dia}
              aria-label={doDia(d, { weekday: "long", day: "numeric", month: "long" })}
              onClick={() => setEscolhido(d)}
              className={cn(
                "grid min-h-16 place-content-center rounded-xl border text-center transition-colors",
                d === dia
                  ? "border-primary bg-primary text-primary-foreground"
                  : temVaga(d)
                    ? "border-border bg-card hover:border-primary"
                    : "border-transparent bg-secondary/60 text-muted-foreground opacity-60",
              )}
            >
              <span className="text-xs">
                {doDia(d, { weekday: "short" }).replace(".", "").slice(0, 3)}
              </span>
              <span className="text-base font-semibold">{Number(d.slice(8))}</span>
              <span className="text-xs">{doDia(d, { month: "short" }).replace(".", "")}</span>
            </button>
          ))}
        </div>
      </div>

      <div aria-live="polite" className="grid gap-3">
        {carregando ? (
          <p className="text-sm text-muted-foreground">Buscando horários…</p>
        ) : !dias ? (
          <div role="alert" className="flex flex-wrap items-center gap-3 text-sm">
            Não foi possível buscar os horários.
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-full"
              onClick={() => setVez((v) => v + 1)}
            >
              Tentar de novo
            </Button>
          </div>
        ) : !dia ? (
          <div className="grid justify-items-start gap-3">
            <p className="text-sm text-muted-foreground">
              Não há horário livre nestes dias{haMais ? "." : ". Fale direto com a empresa."}
            </p>
            {haMais ? (
              <Button
                type="button"
                className="h-11 rounded-full px-5"
                onClick={() => setDe(proximo)}
              >
                Ver os próximos dias
              </Button>
            ) : null}
          </div>
        ) : (
          <>
            <h3 className="text-base font-semibold first-letter:uppercase">
              {doDia(dia, { weekday: "long", day: "numeric", month: "long" })}
            </h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {dias[dia]!.map((iso) => (
                <button
                  key={iso}
                  type="button"
                  className="min-h-12 rounded-xl border border-border bg-card text-base font-medium transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
                  onClick={() => aoEscolher(iso)}
                >
                  {hora(iso)}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function Seta({
  rotulo,
  desligada,
  aoClicar,
  children,
}: {
  rotulo: string;
  desligada: boolean;
  aoClicar: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={rotulo}
      disabled={desligada}
      onClick={aoClicar}
      className="grid h-11 w-11 place-items-center rounded-full hover:bg-secondary disabled:opacity-30"
    >
      {children}
    </button>
  );
}

type Cliente = { nome: string; telefone: string; recado: string };

function SeusDados({
  slug,
  cliente,
  aoMudar,
  pedido,
  titulo,
  politicaDePrivacidade,
  aoMarcar,
  aoPerderOHorario,
}: {
  slug: string;
  cliente: Cliente;
  aoMudar: (c: Cliente) => void;
  pedido: { servico: string; profissional: string; inicio: string };
  titulo: React.RefObject<HTMLHeadingElement | null>;
  politicaDePrivacidade: string | null;
  aoMarcar: (m: MarcacaoFeita) => void;
  aoPerderOHorario: (mensagem: string) => void;
}) {
  const [enviando, setEnviando] = React.useState(false);
  const [erro, setErro] = React.useState<string | null>(null);
  const chave = React.useRef("");
  const isca = React.useRef<HTMLInputElement>(null);

  const mudar = (parte: Partial<Cliente>) => {
    setErro(null);
    aoMudar({ ...cliente, ...parte });
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    if (cliente.nome.trim().length < 2) return setErro("Escreva o seu nome.");
    if (!telefoneDoCliente(cliente.telefone)) return setErro("Confira o WhatsApp, com o DDD.");
    setErro(null);
    setEnviando(true);
    chave.current ||= chaveNova();
    try {
      const r = await pedir<MarcacaoFeita>(`/api/v1/agendar/${slug}/marcar`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": chave.current },
        body: JSON.stringify({
          ...pedido,
          nome: cliente.nome,
          telefone: cliente.telefone,
          recado: cliente.recado.trim() || undefined,
          site: isca.current?.value || undefined,
        }),
      });
      if (r.data) return aoMarcar(r.data);
      // Erro do servidor pode ter gravado: a mesma chave repete o MESMO pedido.
      if (r.http < 500) chave.current = "";
      if (r.erro?.code === "horario_ocupado")
        return aoPerderOHorario(r.erro.message ?? "Este horário não está mais livre.");
      setErro(r.erro?.message ?? SEM_CONEXAO);
    } catch {
      setErro(SEM_CONEXAO);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form className={cn(CARTAO, "grid gap-4")} onSubmit={(e) => void enviar(e)} noValidate>
      <h2 ref={titulo} tabIndex={-1} className="text-lg font-semibold outline-hidden">
        Seus dados
      </h2>
      <label className="grid gap-1.5 text-sm font-medium">
        Nome
        <input
          className={CAMPO}
          name="name"
          autoComplete="name"
          maxLength={80}
          value={cliente.nome}
          onChange={(e) => mudar({ nome: e.target.value })}
        />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        WhatsApp
        <input
          className={CAMPO}
          name="tel"
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          placeholder="(11) 90000-0000"
          value={cliente.telefone}
          onChange={(e) => mudar({ telefone: proximoTelefone(cliente.telefone, e.target.value) })}
        />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        Recado (se quiser)
        <textarea
          className={cn(CAMPO, "h-auto min-h-20 py-2.5")}
          name="recado"
          rows={2}
          maxLength={300}
          value={cliente.recado}
          onChange={(e) => mudar({ recado: e.target.value })}
        />
      </label>
      <input
        ref={isca}
        type="text"
        name="site"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        className="hidden"
      />
      {erro ? (
        <p role="alert" className="rounded-xl bg-error-bg px-3 py-2.5 text-sm text-error-fg">
          {erro}
        </p>
      ) : null}
      <Button type="submit" className="h-12 w-full rounded-full text-base" disabled={enviando}>
        {enviando ? "Marcando…" : "Marcar horário"}
      </Button>
      <p className="text-sm text-muted-foreground">
        Seu nome e WhatsApp serão usados para cuidar deste horário.
        {politicaDePrivacidade ? (
          <>
            {" "}
            <a
              href={politicaDePrivacidade}
              target="_blank"
              rel="noopener noreferrer"
              className="underline"
            >
              Política de privacidade
            </a>
          </>
        ) : null}
      </p>
    </form>
  );
}
