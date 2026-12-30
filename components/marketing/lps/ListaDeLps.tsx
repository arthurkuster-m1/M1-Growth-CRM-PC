"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import {
  BOTAO,
  BOTAO_PRINCIPAL,
  CAMPO,
  CARTAO,
  CartaoCarregando,
  CartaoDeErro,
  CartaoVazio,
} from "@/components/conteudo/Pecas";
import { AcoesDaColecao } from "@/components/marketing/campanhas/AcoesDaColecao";
import {
  ColecaoDaCampanha,
  type CampoDaColecao,
} from "@/components/marketing/campanhas/ColecaoDaCampanha";
import { LinkComVer } from "@/components/marketing/campanhas/LinkComVer";
import { SeletorDeCampanha } from "@/components/marketing/lps/EntradaDaLp";
import {
  enderecoDaLp,
  inteiro,
  linkCurto,
  pct,
  PeriodoDasLps,
  reais,
  useComCampanhas,
  usePeriodoDasLps,
} from "@/components/marketing/lps/comum";
import { CelulaDeTexto } from "@/components/motor/CelulaDeTexto";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { SeletorDeOpcao } from "@/components/motor/SeletorDeOpcao";
import type { ColunaDoMotor } from "@/components/motor/TabelaDoMotor";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import {
  useAcoesDasLandingPages,
  useLandingPages,
  type PaginaDaLista,
} from "@/hooks/marketing/useLandingPages";
import { ESTILOS, estiloDe } from "@/lib/marketing/estilos-de-lp";
import {
  conversaoDaPagina,
  custoPorLead,
  linkComProtocolo,
  OPCOES_DE_STATUS_DA_PAGINA,
  SEM_RESULTADO,
  STATUS_DA_PAGINA,
  type EdicaoDaPagina,
  type EstiloDaPagina,
  type StatusDaPagina,
} from "@/lib/marketing/landing-pages-central";
import { agruparDesfazer } from "@/lib/motor/desfazer";
import { ArrowRight, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const OPCOES_DE_ESTILO = ESTILOS.map((e) => ({ id: e.id, rotulo: e.rotulo, cor: "blue" as const }));
/** Só existem com campanhas: sem elas (plano Essencial) ficariam sempre em zero. */
const DAS_CAMPANHAS: ReadonlySet<string> = new Set([
  "campanhas",
  "visitas",
  "leads",
  "conversao",
  "cpl",
  "vendas",
  "faturamento",
]);
const resultadoDe = (p: PaginaDaLista) => p.resultado ?? SEM_RESULTADO;

/** TODAS as landing pages da empresa, com ou sem campanha: cartões ou tabela, com os resultados. */
export function ListaDeLps() {
  const { periodo, setPeriodo } = usePeriodoDasLps();
  const { paginas, resultadosOk, podeEditar, carregando, erro, tentarDeNovo } =
    useLandingPages(periodo);
  const { editar, apagar } = useAcoesDasLandingPages();
  const comCampanhas = useComCampanhas();
  const [criando, setCriando] = useState(false);

  if (carregando) return <CartaoCarregando />;
  if (erro) return <CartaoDeErro erro={erro} aoTentar={tentarDeNovo} />;

  const mudar = (id: string, patch: EdicaoDaPagina) => void editar(id, patch);
  const conta = (f: (p: PaginaDaLista) => string) =>
    function Numero(p: PaginaDaLista) {
      return <span className="block truncate px-2 text-sm tabular-nums">{f(p)}</span>;
    };

  const campos: CampoDaColecao<PaginaDaLista>[] = [
    { id: "nome", titulo: "Landing page", tipo: "texto", valorDe: (p) => p.name },
    { id: "codigo", titulo: "Código", tipo: "texto", valorDe: (p) => p.code },
    {
      id: "status",
      titulo: "Status",
      tipo: "opcao",
      valorDe: (p) => p.status,
      opcoes: OPCOES_DE_STATUS_DA_PAGINA,
      ordemDoValor: (v) => STATUS_DA_PAGINA.indexOf(v as StatusDaPagina),
    },
    {
      id: "estilo",
      titulo: "Estilo",
      tipo: "opcao",
      valorDe: (p) => p.estilo || null,
      opcoes: OPCOES_DE_ESTILO,
    },
    { id: "url", titulo: "Link", tipo: "texto", valorDe: (p) => p.url },
    {
      id: "visitas",
      titulo: "Visitas",
      tipo: "numero",
      valorDe: (p) => resultadoDe(p).visitas,
    },
    { id: "leads", titulo: "Leads", tipo: "numero", valorDe: (p) => resultadoDe(p).leads },
    {
      id: "conversao",
      titulo: "Conversão",
      tipo: "numero",
      valorDe: (p) => conversaoDaPagina(resultadoDe(p)),
    },
    {
      id: "cpl",
      titulo: "Custo por lead",
      tipo: "numero",
      valorDe: (p) => custoPorLead(resultadoDe(p)),
    },
    { id: "vendas", titulo: "Vendas", tipo: "numero", valorDe: (p) => resultadoDe(p).vendas },
    {
      id: "faturamento",
      titulo: "Faturamento",
      tipo: "numero",
      valorDe: (p) => resultadoDe(p).recebido,
    },
  ];

  const status = (p: PaginaDaLista) => {
    const o = OPCOES_DE_STATUS_DA_PAGINA.find((x) => x.id === p.status)!;
    return (
      <SeletorDeOpcao
        opcoes={OPCOES_DE_STATUS_DA_PAGINA}
        valorId={p.status}
        podeEditar={podeEditar}
        rotulo="Status da landing page"
        aoEscolher={(id) => {
          if (id !== p.status) mudar(p.id, { status: id as StatusDaPagina });
        }}
      >
        <Etiqueta ponto cor={o.cor}>
          {o.rotulo}
        </Etiqueta>
      </SeletorDeOpcao>
    );
  };

  const colunas: ColunaDoMotor<PaginaDaLista>[] = [
    {
      id: "nome",
      titulo: "Landing page",
      largura: 320,
      semOcultar: true,
      celula: (p) => (
        <div className="flex min-w-0 items-center gap-1">
          <div className="min-w-0 flex-1">
            <CelulaDeTexto
              valor={p.name}
              rotulo="Nome da landing page"
              podeEditar={podeEditar}
              aoSalvar={(name) => mudar(p.id, { name })}
            />
          </div>
          <Link
            href={enderecoDaLp(p.id)}
            className="inline-flex h-7 shrink-0 items-center rounded-md border bg-card px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase hover:bg-secondary hover:text-foreground max-md:h-11 max-md:px-3"
          >
            Abrir
          </Link>
        </div>
      ),
    },
    {
      id: "codigo",
      titulo: "Código",
      largura: 120,
      celula: (p) => (
        <CelulaDeTexto
          valor={p.code}
          rotulo="Código da landing page"
          vazioRotulo="—"
          permitirVazio
          podeEditar={podeEditar}
          aoSalvar={(code) => mudar(p.id, { code })}
        />
      ),
    },
    { id: "status", titulo: "Status", largura: 160, celula: status },
    {
      id: "estilo",
      titulo: "Estilo",
      largura: 190,
      celula: (p) => (
        <span className="block truncate px-2 text-sm">{estiloDe(p.estilo)?.rotulo ?? "—"}</span>
      ),
    },
    {
      id: "url",
      titulo: "Link",
      largura: 300,
      celula: (p) => (
        <LinkComVer url={p.url}>
          <CelulaDeTexto
            valor={p.url}
            exibir={p.url ? linkCurto(p.url) : undefined}
            rotulo="Link da landing page"
            vazioRotulo="—"
            permitirVazio
            inputMode="url"
            podeEditar={podeEditar}
            aoSalvar={(url) => mudar(p.id, { url: linkComProtocolo(url) })}
          />
        </LinkComVer>
      ),
    },
    {
      id: "campanhas",
      titulo: "Campanhas",
      largura: 220,
      celula: (p) => (
        <span className="block truncate px-2 text-sm">
          {p.campanhas.map((c) => c.name).join(", ") || "—"}
        </span>
      ),
    },
    {
      id: "visitas",
      titulo: "Visitas",
      largura: 100,
      celula: conta((p) => inteiro(resultadoDe(p).visitas)),
    },
    {
      id: "leads",
      titulo: "Leads",
      largura: 90,
      celula: conta((p) => inteiro(resultadoDe(p).leads)),
    },
    {
      id: "conversao",
      titulo: "Conversão",
      largura: 110,
      celula: conta((p) => pct(conversaoDaPagina(resultadoDe(p)))),
    },
    {
      id: "cpl",
      titulo: "Custo por lead",
      largura: 130,
      celula: conta((p) => reais(custoPorLead(resultadoDe(p)))),
    },
    {
      id: "vendas",
      titulo: "Vendas",
      largura: 90,
      celula: conta((p) => inteiro(resultadoDe(p).vendas)),
    },
    {
      id: "faturamento",
      titulo: "Faturamento",
      largura: 140,
      celula: conta((p) => reais(resultadoDe(p).recebido)),
    },
  ];

  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="mr-auto text-base font-semibold">
          {paginas.length === 1 ? "1 landing page" : `${paginas.length} landing pages`}
        </h2>
        {comCampanhas ? <PeriodoDasLps periodo={periodo} setPeriodo={setPeriodo} /> : null}
        {podeEditar ? (
          <button
            type="button"
            onClick={() => setCriando(true)}
            className={cn(BOTAO_PRINCIPAL, "max-sm:w-full")}
          >
            <Plus size={16} weight="bold" aria-hidden />
            Nova landing page
          </button>
        ) : null}
      </div>
      {resultadosOk ? null : (
        <p role="status" className="rounded-xl bg-warning-bg px-3 py-2 text-sm text-warning-fg">
          Não deu para calcular os resultados agora. As páginas estão todas aqui.
        </p>
      )}
      {paginas.length === 0 ? (
        <CartaoVazio titulo="Nenhuma landing page ainda">
          Crie a primeira, mesmo que seja só uma ideia.
          {comCampanhas ? " As que você cadastrar numa campanha aparecem aqui sozinhas." : null}
        </CartaoVazio>
      ) : (
        <ColecaoDaCampanha
          tela="central-lps"
          itens={paginas}
          carregando={false}
          podeEditar={podeEditar}
          vazio="Nenhuma landing page com esses filtros."
          rotuloDaTabela="Landing pages"
          campos={campos.filter((c) => comCampanhas || !DAS_CAMPANHAS.has(c.id))}
          colunas={colunas.filter((c) => comCampanhas || !DAS_CAMPANHAS.has(c.id))}
          semAbrir
          textoDaBusca={(p) =>
            `${p.name} ${p.code} ${p.url} ${p.campanhas.map((c) => c.name).join(" ")}`
          }
          gradeDosCartoes="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3"
          aoMudarPosicao={(id, position) => mudar(id, { position })}
          acoesEmMassa={(ids, limpar) => (
            <AcoesDaColecao
              ids={ids}
              limpar={limpar}
              nomeDoItem="landing pages"
              grupos={[
                {
                  rotulo: "Status",
                  opcoes: OPCOES_DE_STATUS_DA_PAGINA,
                  aplicar: (alvo, s) =>
                    agruparDesfazer("Status", async () => {
                      await Promise.all(
                        alvo.map((id) => editar(id, { status: s as StatusDaPagina })),
                      );
                    }),
                },
              ]}
              apagar={async (alvo) => {
                await Promise.all(alvo.map((id) => apagar(id)));
              }}
            />
          )}
          cartao={(p, propriedades) => (
            <CartaoDaLp pagina={p} status={status(p)} propriedades={propriedades} />
          )}
        />
      )}
      <NovaLandingPage aberto={criando} aoFechar={() => setCriando(false)} />
    </section>
  );
}

/** O título e o que a visão mostra. Sem propriedades na visão, os números principais. */
function CartaoDaLp({
  pagina,
  status,
  propriedades,
}: {
  pagina: PaginaDaLista;
  status: React.ReactNode;
  propriedades: React.ReactNode;
}) {
  const r = resultadoDe(pagina);
  const comCampanhas = useComCampanhas();
  return (
    <article className="grid h-full grid-cols-1 content-start gap-3 rounded-2xl border bg-background p-4">
      {/* O canto direito é das setas de ordem do cartão. */}
      <Link
        href={enderecoDaLp(pagina.id)}
        className="mr-16 text-base font-semibold [overflow-wrap:anywhere] hover:text-primary hover:underline"
      >
        {pagina.name}
      </Link>
      {propriedades ?? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {status}
            <span className="truncate text-sm text-muted-foreground">
              {[
                estiloDe(pagina.estilo)?.rotulo,
                pagina.url ? linkCurto(pagina.url) : "Ainda sem link",
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </div>
          {comCampanhas ? (
            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-secondary/50 p-3 sm:grid-cols-4">
              <Numero rotulo="Leads" valor={inteiro(r.leads)} />
              <Numero rotulo="Conversão" valor={pct(conversaoDaPagina(r))} />
              <Numero rotulo="Vendas" valor={inteiro(r.vendas)} />
              <Numero rotulo="Faturamento" valor={reais(r.recebido)} />
            </dl>
          ) : null}
        </>
      )}
      <Link href={enderecoDaLp(pagina.id)} className={cn(BOTAO, "mt-auto")}>
        Abrir a ficha
        <ArrowRight size={16} aria-hidden />
      </Link>
    </article>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="truncate text-sm text-muted-foreground">{rotulo}</dt>
      <dd className="truncate text-base font-semibold tabular-nums">{valor}</dd>
    </div>
  );
}

function NovaLandingPage({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  const { criar } = useAcoesDasLandingPages();
  const comCampanhas = useComCampanhas();
  const router = useRouter();
  const [ocupado, setOcupado] = useState(false);
  const [estilo, setEstilo] = useState<EstiloDaPagina>("");
  const [campanha, setCampanha] = useState("");

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const dados = new FormData(e.currentTarget);
    const url = linkComProtocolo(String(dados.get("url") ?? ""));
    setOcupado(true);
    const nova = await criar({
      name: String(dados.get("name") ?? "").trim(),
      code: String(dados.get("code") ?? "").trim(),
      url,
      status: url ? "no_ar" : "ideia",
      estilo,
      ...(campanha ? { campanha_id: campanha } : {}),
    });
    setOcupado(false);
    if (!nova) return;
    toast.success("Landing page criada.");
    setEstilo("");
    setCampanha("");
    aoFechar();
    router.push(enderecoDaLp(nova.id));
  }

  return (
    <Dialog open={aberto} onOpenChange={(a) => (a ? undefined : aoFechar())}>
      <DialogContent>
        <DialogTitle>Nova landing page</DialogTitle>
        <DialogDescription>
          Só o nome é obrigatório. O webhook que leva os leads desta página ao CRM é criado junto.
          Se ela já está no ar, cole o link.
        </DialogDescription>
        <form onSubmit={(e) => void enviar(e)} className="grid grid-cols-1 gap-4">
          <label className="grid gap-1.5 text-sm font-medium">
            Nome
            <input name="name" required maxLength={160} autoFocus className={CAMPO} />
          </label>
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Estilo do site</span>
            <SelectDoApp
              aria-label="Estilo do site"
              value={estilo}
              onChange={(e) => setEstilo(e.target.value as EstiloDaPagina)}
              className={CAMPO}
            >
              <option value="">Escolher depois</option>
              {ESTILOS.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.rotulo}
                </option>
              ))}
            </SelectDoApp>
          </div>
          {comCampanhas ? (
            <div className="grid gap-1.5">
              <span className="text-sm font-medium">Campanha</span>
              <SeletorDeCampanha
                valor={campanha}
                vazio="Nenhuma por enquanto"
                aoMudar={setCampanha}
              />
            </div>
          ) : null}
          <label className="grid gap-1.5 text-sm font-medium">
            Link
            <input
              name="url"
              inputMode="url"
              maxLength={990}
              placeholder="Cole o endereço da página"
              className={CAMPO}
            />
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Código
            <input
              name="code"
              maxLength={40}
              placeholder="Em branco, o app dá o próximo (LP-001)"
              className={CAMPO}
            />
          </label>
          <button type="submit" disabled={ocupado} className={BOTAO_PRINCIPAL}>
            {ocupado ? "Criando…" : "Criar landing page"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
