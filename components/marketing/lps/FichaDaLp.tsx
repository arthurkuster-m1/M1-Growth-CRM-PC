"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useState, type ComponentProps, type ReactNode } from "react";

import { EditorDeTexto } from "@/components/anotacoes/EditorDeTexto";
import {
  BOTAO,
  CAMPO,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  copiarTexto,
} from "@/components/conteudo/Pecas";
import { useConfirmar } from "@/components/marketing/campanhas/useConfirmar";
import { IconeDoCartao } from "@/components/marketing/campanhas/visual/Pecas";
import {
  ENDERECO_DAS_LPS,
  inteiro,
  pct,
  PeriodoDasLps,
  reais,
  useComCampanhas,
  usePeriodoDasLps,
} from "@/components/marketing/lps/comum";
import { AgendaDaLp } from "@/components/marketing/lps/AgendaDaLp";
import { EntradaDaLp } from "@/components/marketing/lps/EntradaDaLp";
import { EstiloDaLp } from "@/components/marketing/lps/EstiloDaLp";
import { EstruturaDaLp } from "@/components/marketing/lps/EstruturaDaLp";
import { PromptsDaLp } from "@/components/marketing/lps/PromptsDaLp";
import { VerALp } from "@/components/marketing/lps/VerALp";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import {
  useAcoesDasLandingPages,
  useLandingPage,
  type DadosDaFicha,
} from "@/hooks/marketing/useLandingPages";
import { useSalvarSozinho } from "@/hooks/useSalvarSozinho";
import { LUGAR_DAS_NOTAS } from "@/lib/anotacoes/midia/arquivos";
import { lerAgendaDaPagina } from "@/lib/marketing/agenda-da-pagina";
import {
  CONFERENCIA_DA_PAGINA,
  conversaoDaPagina,
  custoPorLead,
  linkComProtocolo,
  OPCOES_DE_STATUS_DA_PAGINA,
  type EdicaoDaPagina,
  type StatusDaPagina,
  type TecnicoDaPagina,
} from "@/lib/marketing/landing-pages-central";
import {
  ehAEstruturaPronta,
  estruturaDoEstilo,
  temAgenda,
} from "@/lib/marketing/landing-pages-modelos";
import { randomId } from "@/lib/random-id";
import {
  ArrowSquareOut,
  CaretLeft,
  Copy,
  CurrencyDollar,
  Eye,
  Star,
  Target,
  Trash,
  UserPlus,
  Users,
  Wallet,
  Handshake,
} from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const ABAS = [
  { id: "planejar", rotulo: "Planejar a página" },
  { id: "anotacoes", rotulo: "Anotações" },
  { id: "prompts", rotulo: "Prompts e códigos" },
  { id: "publicar", rotulo: "Publicação" },
  { id: "ver", rotulo: "Ver o site" },
] as const;
type Aba = (typeof ABAS)[number]["id"];

/** A FICHA de uma landing page: identificação, resultados e o espaço de planejar e escrever. */
export function FichaDaLp({ id }: { id: string }) {
  const { periodo, setPeriodo } = usePeriodoDasLps();
  const { dados, carregando, erro, tentarDeNovo } = useLandingPage(id, periodo);
  return (
    <div className="mx-auto grid w-full max-w-6xl grid-cols-1 gap-4">
      <Link href={ENDERECO_DAS_LPS} className={cn(BOTAO, "justify-self-start")}>
        <CaretLeft size={16} aria-hidden />
        Meu site
      </Link>
      {carregando ? (
        <CartaoCarregando />
      ) : !dados ? (
        <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />
      ) : (
        <FichaAberta
          dados={dados}
          periodo={<PeriodoDasLps periodo={periodo} setPeriodo={setPeriodo} />}
        />
      )}
    </div>
  );
}

function FichaAberta({ dados, periodo }: { dados: DadosDaFicha; periodo: ReactNode }) {
  const { landing_page: guardada, pode_editar: podeEditar } = dados;
  const comCampanhas = useComCampanhas();
  const { editar, apagar, salvarTextos, mudarEntrada } = useAcoesDasLandingPages();
  const { confirmar, dialogo } = useConfirmar();
  const router = useRouter();
  const { estado, mudar, esperar } = useSalvarSozinho<EdicaoDaPagina>((lote) =>
    salvarTextos(guardada.id, lote),
  );
  // O texto na tela é o da pessoa; o do servidor só entra quando a ficha abre.
  const [textos, setTextos] = useState(() => ({
    objetivo: guardada.objetivo,
    estrutura: guardada.estrutura,
    prompts: guardada.prompts,
    tecnico: guardada.tecnico,
  }));
  const [anotacoes] = useState(guardada.anotacoes);
  const [aba, setAba] = useState<Aba>("planejar");
  const idDasAbas = useId();
  const pagina = { ...guardada, ...textos };

  function escrever(parte: Partial<typeof textos>) {
    setTextos((t) => ({ ...t, ...parte }));
    mudar(parte);
  }
  const mudarTecnico = (parte: Partial<TecnicoDaPagina>) =>
    escrever({ tecnico: { ...textos.tecnico, ...parte } });
  /** Trocar o estilo leva a estrutura pronta junto, se a pessoa ainda não mexeu nela. */
  function mudarEstilo(parte: Partial<TecnicoDaPagina>) {
    const tecnico = { ...textos.tecnico, ...parte };
    const intocada =
      textos.estrutura.length > 0 && ehAEstruturaPronta(textos.estrutura, textos.tecnico.estilo);
    if (parte.estilo && parte.estilo !== "outro" && intocada) {
      escrever({ tecnico, estrutura: estruturaDoEstilo(parte.estilo, randomId) });
    } else escrever({ tecnico });
  }
  const mudarCampo = (patch: EdicaoDaPagina) => void editar(guardada.id, patch);

  async function aoApagar() {
    const certeza = await confirmar(
      `Apagar "${guardada.name}"? O planejamento, as anotações e os prompts vão junto. Isso não pode ser desfeito.`,
      "Apagar",
    );
    if (certeza && (await apagar(guardada.id))) router.push(ENDERECO_DAS_LPS);
  }

  const entrada = (
    <EntradaDaLp
      entrada={dados.entrada}
      podeEditar={podeEditar}
      aoMudar={(escolha, criar) => mudarEntrada(guardada.id, escolha, criar)}
    />
  );

  return (
    <>
      <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
        <h1 className="sr-only">{guardada.name}</h1>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_160px_190px]">
          <CampoQueSalva
            rotulo="Nome"
            valor={guardada.name}
            max={160}
            obrigatorio
            podeEditar={podeEditar}
            aoSalvar={(name) => mudarCampo({ name })}
          />
          <CampoQueSalva
            rotulo="Código"
            valor={guardada.code}
            max={40}
            podeEditar={podeEditar}
            aoSalvar={(code) => mudarCampo({ code })}
          />
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Status</span>
            <SelectDoApp
              aria-label="Status"
              className={CAMPO}
              disabled={!podeEditar}
              value={guardada.status}
              onChange={(e) => mudarCampo({ status: e.target.value as StatusDaPagina })}
            >
              {OPCOES_DE_STATUS_DA_PAGINA.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.rotulo}
                </option>
              ))}
            </SelectDoApp>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end">
          <CampoQueSalva
            rotulo="Link da página"
            valor={guardada.url}
            max={1000}
            url
            podeEditar={podeEditar}
            aoSalvar={(url) => mudarCampo({ url: linkComProtocolo(url) })}
          />
          {guardada.url ? (
            <>
              <button
                type="button"
                onClick={() => void copiarTexto(guardada.url, "Link copiado.")}
                className={BOTAO}
              >
                <Copy size={16} aria-hidden />
                Copiar
              </button>
              <a href={guardada.url} target="_blank" rel="noopener noreferrer" className={BOTAO}>
                <ArrowSquareOut size={16} aria-hidden />
                Ver a página
              </a>
            </>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p
            aria-live="polite"
            className={cn("text-sm", estado === "erro" ? "text-error-fg" : "text-muted-foreground")}
          >
            {estado === "salvando" ? "Salvando…" : estado === "erro" ? "Não salvou" : "Tudo salvo"}
          </p>
          {estado === "erro" ? (
            <button type="button" onClick={() => void esperar()} className={BOTAO}>
              Salvar de novo
            </button>
          ) : null}
          {podeEditar ? (
            <button
              type="button"
              onClick={() => void aoApagar()}
              className={cn(BOTAO, "ml-auto text-error-fg")}
            >
              <Trash size={16} aria-hidden />
              Apagar
            </button>
          ) : null}
        </div>
      </section>

      {comCampanhas ? (
        <Resultados dados={dados} periodo={periodo} />
      ) : (
        <section className={cn(CARTAO, "grid grid-cols-2 gap-2 sm:gap-3")}>
          <h2 className="col-span-full text-base font-semibold">Resultados</h2>
          <Bloco
            icone={UserPlus}
            tom="violet"
            rotulo="Leads recebidos"
            valor={inteiro(dados.entrada?.recebidos ?? 0)}
          />
          <Bloco
            icone={Star}
            tom="amber"
            rotulo="Último lead"
            valor={
              dados.entrada?.ultimo
                ? new Date(dados.entrada.ultimo).toLocaleDateString("pt-BR")
                : "—"
            }
          />
        </section>
      )}

      <section className={cn(CARTAO, "grid grid-cols-1 gap-5")}>
        <div
          role="tablist"
          aria-label="Partes da ficha"
          className="flex gap-1 overflow-x-auto rounded-xl bg-secondary p-1"
        >
          {ABAS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="tab"
              id={`${idDasAbas}-${a.id}`}
              aria-selected={aba === a.id}
              aria-controls={`${idDasAbas}-${a.id}-painel`}
              onClick={() => setAba(a.id)}
              className={cn(
                "min-h-11 shrink-0 rounded-lg px-4 text-sm font-medium whitespace-nowrap",
                aba === a.id
                  ? "bg-card text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {a.rotulo}
            </button>
          ))}
        </div>

        <Painel id={idDasAbas} aba="planejar" atual={aba}>
          <EstiloDaLp
            estilo={textos.tecnico.estilo}
            detalhes={textos.tecnico.detalhes_do_estilo}
            podeEditar={podeEditar}
            aoMudar={mudarEstilo}
          />
          <label className="grid gap-1.5 text-sm font-medium">
            Objetivo e público
            <textarea
              value={textos.objetivo}
              rows={4}
              maxLength={4000}
              disabled={!podeEditar}
              placeholder="Para quem é a página, o que ela oferece e o que a pessoa deve fazer."
              onChange={(e) => escrever({ objetivo: e.target.value })}
              className={cn(CAMPO, "py-2.5 leading-relaxed font-normal")}
            />
          </label>
          <EstruturaDaLp
            secoes={textos.estrutura}
            estilo={textos.tecnico.estilo}
            podeEditar={podeEditar}
            aoMudar={(estrutura) => escrever({ estrutura })}
          />
          {temAgenda(textos.tecnico.estilo, textos.estrutura) ? (
            <AgendaDaLp
              pagina={guardada.id}
              regras={lerAgendaDaPagina(textos.tecnico)}
              podeEditar={podeEditar}
              aoMudar={(agenda) => mudarTecnico({ agenda })}
            />
          ) : null}
        </Painel>
        <Painel id={idDasAbas} aba="anotacoes" atual={aba}>
          <p className="text-sm text-muted-foreground">
            Espaço livre, o mesmo editor das Anotações. Digite / para títulos, listas, imagens,
            tabelas e código.
          </p>
          <EditorDeTexto
            inicial={anotacoes}
            editavel={podeEditar}
            lugar={LUGAR_DAS_NOTAS}
            aoMudar={(novas) => mudar({ anotacoes: novas })}
          />
        </Painel>
        <Painel id={idDasAbas} aba="prompts" atual={aba}>
          {entrada}
          <PromptsDaLp
            pagina={{ ...pagina, recebe_leads: dados.entrada?.url }}
            podeEditar={podeEditar}
            aoMudar={(prompts) => escrever({ prompts })}
            aoEscolherEstilo={() => setAba("planejar")}
          />
        </Painel>
        <Painel id={idDasAbas} aba="publicar" atual={aba}>
          {entrada}
          <Publicacao
            tecnico={textos.tecnico}
            ligada={dados.entrada !== null}
            podeEditar={podeEditar}
            aoMudar={mudarTecnico}
          />
        </Painel>
        <Painel id={idDasAbas} aba="ver" atual={aba}>
          {/* Só carrega com a aba aberta: a prévia é uma visita de verdade ao site. */}
          {aba === "ver" ? <VerALp nome={guardada.name} url={guardada.url} /> : null}
        </Painel>
      </section>
      {dialogo}
    </>
  );
}

/** As abas fechadas continuam montadas: o editor não perde o que tem. */
function Painel({
  id,
  aba,
  atual,
  children,
}: {
  id: string;
  aba: Aba;
  atual: Aba;
  children: ReactNode;
}) {
  return (
    <div
      role="tabpanel"
      id={`${id}-${aba}-painel`}
      aria-labelledby={`${id}-${aba}`}
      hidden={aba !== atual}
    >
      <div className="grid grid-cols-1 gap-5">{children}</div>
    </div>
  );
}

function Resultados({ dados, periodo }: { dados: DadosDaFicha; periodo: ReactNode }) {
  const { resultado: r, usos } = dados;
  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Resultados</h2>
        {periodo}
      </div>
      {r ? (
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
          <Bloco icone={Eye} tom="blue" rotulo="Visitas" valor={inteiro(r.visitas)} />
          <Bloco icone={UserPlus} tom="violet" rotulo="Leads" valor={inteiro(r.leads)} />
          <Bloco icone={Target} tom="teal" rotulo="Conversão" valor={pct(conversaoDaPagina(r))} />
          <Bloco icone={Users} tom="amber" rotulo="Custo por lead" valor={reais(custoPorLead(r))} />
          <Bloco icone={Star} tom="amber" rotulo="Qualificados" valor={inteiro(r.mql)} />
          <Bloco icone={Handshake} tom="emerald" rotulo="Vendas" valor={inteiro(r.vendas)} />
          <Bloco
            icone={CurrencyDollar}
            tom="emerald"
            rotulo="Faturamento"
            valor={reais(r.recebido)}
          />
          <Bloco icone={Wallet} tom="rose" rotulo="Investido" valor={reais(r.investido)} />
        </div>
      ) : (
        <p role="status" className="rounded-xl bg-warning-bg px-3 py-2 text-sm text-warning-fg">
          Não deu para calcular os resultados agora. O resto da ficha funciona normalmente.
        </p>
      )}
      {usos.length === 0 ? (
        <p className="rounded-xl bg-secondary/60 p-3 text-sm">
          Esta página ainda não está em nenhuma campanha, então não há números. Escolha a campanha
          na aba Prompts e códigos, no cartão do webhook.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2">
          <h3 className="text-sm font-semibold">Campanhas que usam esta página</h3>
          <ul className="grid grid-cols-1 gap-2">
            {usos.map((u) => (
              <li key={u.campanha_id}>
                <Link
                  href={`/app/marketing/geracao-de-demanda/campanhas/${u.campanha_id}`}
                  className="flex min-h-11 flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border bg-background px-3 py-2 hover:bg-secondary"
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-medium max-sm:basis-full">
                    {u.campanha}
                  </span>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {inteiro(u.resultado.leads)} leads · {inteiro(u.resultado.vendas)} vendas ·{" "}
                    {reais(u.resultado.recebido)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-sm text-muted-foreground">
        Visitas e investido vêm dos anúncios que levam a este link. Leads, vendas e faturamento vêm
        do CRM. O traço (—) quer dizer que não há número para o período.
      </p>
    </section>
  );
}

/** Um resultado. Dois por linha no celular, para o painel caber numa tela. */
function Bloco({
  icone,
  tom,
  rotulo,
  valor,
}: Pick<ComponentProps<typeof IconeDoCartao>, "icone" | "tom"> & {
  rotulo: string;
  valor: string;
}) {
  return (
    <div className="grid min-w-0 content-between gap-2 rounded-2xl border bg-background p-3 sm:p-4">
      <div className="flex items-center gap-2.5">
        <IconeDoCartao icone={icone} tom={tom} className="h-9 w-9 max-sm:hidden" />
        <p className="min-w-0 text-sm font-medium text-muted-foreground">{rotulo}</p>
      </div>
      <p className="text-lg font-semibold [overflow-wrap:anywhere] tabular-nums sm:text-2xl">
        {valor}
      </p>
    </div>
  );
}

function Publicacao({
  tecnico,
  ligada,
  podeEditar,
  aoMudar,
}: {
  tecnico: TecnicoDaPagina;
  /** Ligada ao CRM, a página não precisa de outro destino. */
  ligada: boolean;
  podeEditar: boolean;
  aoMudar: (parte: Partial<TecnicoDaPagina>) => void;
}) {
  const todos = [
    { id: "repositorio", rotulo: "Repositório no GitHub", max: 1000 },
    { id: "projeto", rotulo: "Projeto no Cloudflare", max: 300 },
    { id: "destino_dos_leads", rotulo: "Para onde vão os leads", max: 1000 },
  ] as const;
  const campos = todos.filter((c) => !ligada || c.id !== "destino_dos_leads");
  const feitos = CONFERENCIA_DA_PAGINA.filter((c) => tecnico.conferido.includes(c.id)).length;
  return (
    <>
      <div className={cn("grid grid-cols-1 gap-4", ligada ? "md:grid-cols-2" : "md:grid-cols-3")}>
        {campos.map((c) => (
          <label key={c.id} className="grid content-start gap-1.5 text-sm font-medium">
            {c.rotulo}
            <input
              value={tecnico[c.id]}
              maxLength={c.max}
              disabled={!podeEditar}
              onChange={(e) => aoMudar({ [c.id]: e.target.value })}
              className={cn(CAMPO, "font-normal")}
            />
          </label>
        ))}
      </div>
      <fieldset className="grid grid-cols-1 gap-1">
        <legend className="mb-2 text-base font-semibold">
          Antes de publicar ({feitos} de {CONFERENCIA_DA_PAGINA.length})
        </legend>
        {CONFERENCIA_DA_PAGINA.map((c) => {
          const feito = tecnico.conferido.includes(c.id);
          return (
            <label
              key={c.id}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-2 text-sm hover:bg-secondary"
            >
              <input
                type="checkbox"
                checked={feito}
                disabled={!podeEditar}
                onChange={() =>
                  aoMudar({
                    conferido: feito
                      ? tecnico.conferido.filter((x) => x !== c.id)
                      : [...tecnico.conferido, c.id],
                  })
                }
                className="size-5 shrink-0 accent-primary"
              />
              <span className={cn(feito && "text-muted-foreground line-through")}>{c.rotulo}</span>
            </label>
          );
        })}
      </fieldset>
    </>
  );
}

/** Salva ao sair do campo (ou Enter). `key` no input: o valor gravado por fora aparece aqui. */
function CampoQueSalva({
  rotulo,
  valor,
  max,
  url,
  obrigatorio,
  podeEditar,
  aoSalvar,
}: {
  rotulo: string;
  valor: string;
  max: number;
  url?: boolean;
  obrigatorio?: boolean;
  podeEditar: boolean;
  aoSalvar: (v: string) => void;
}) {
  return (
    <label className="grid min-w-0 gap-1.5 text-sm font-medium">
      {rotulo}
      <input
        key={valor}
        defaultValue={valor}
        maxLength={max}
        disabled={!podeEditar}
        inputMode={url ? "url" : undefined}
        placeholder={url ? "Cole o endereço da página" : undefined}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
        }}
        onBlur={(e) => {
          const novo = e.target.value.trim();
          if (obrigatorio && !novo) e.target.value = valor;
          else if (novo !== valor) aoSalvar(novo);
        }}
        className={cn(CAMPO, "font-normal")}
      />
    </label>
  );
}
