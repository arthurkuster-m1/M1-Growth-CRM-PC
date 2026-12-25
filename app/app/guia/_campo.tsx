"use client";

import { useState } from "react";
import { toast } from "sonner";

import { SelectDoApp } from "@/components/ui/SelectDoApp";
import type { EntradaDeResposta } from "@/hooks/guia/useTrilhaDoGuia";
import { apiClient } from "@/lib/api/client";
import { parseReaisToCents } from "@/lib/money";
import {
  MAXIMO_DE_PRODUTOS,
  arrumarLink,
  partesDe,
  produtosDasRespostas,
  produtosParaCadastro,
  respondida,
  valorValido,
  type PerguntaDaFase0,
  type ProdutoDaFase0,
  type RespostaDaFase0,
  type RespostasDaFase0,
} from "@/lib/guia/onboarding";
import { nomeDaPergunta } from "@/lib/guia/respostas-em-texto";
import { ArrowSquareOut, Plus, Star, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";
import { CampoDeMoeda } from "@/components/ui/CampoDeMoeda";
import { normalizarMoeda } from "@/lib/moeda-digitada";

export type Salvar = (id: string, e: EntradaDeResposta) => void;

// 16px no celular: evita o zoom do navegador e é legível; campo alto e de largura total.
const CAMPO =
  "block w-full min-h-12 rounded-xl border bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50 aria-invalid:border-destructive";
const OPCAO =
  "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-left text-base font-medium transition-colors disabled:opacity-50";
const MARCADA = "border-primary bg-accent-soft text-primary";
const LIVRE = "bg-card hover:border-accent-200";

const reais = (cents: number) =>
  (cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 });

/** O valor guardado → o texto que aparece no campo. */
function textoDoValor(p: PerguntaDaFase0, r: RespostaDaFase0 | undefined): string {
  if (!respondida(r)) return "";
  if (p.tipo === "dinheiro" && typeof r?.valor === "number") return reais(r.valor);
  return String(r?.valor ?? "").replace(p.tipo === "percentual" ? "." : /$^/, ",");
}

const inteiro = (t: string): number | undefined => {
  const limpo = t.trim().replace(/\.(?=\d{3}\b)/g, "");
  return /^\d+$/.test(limpo) ? Number(limpo) : undefined;
};
const decimal = (t: string): number | undefined => {
  const n = Number(t.trim().replace("%", "").replace(",", "."));
  return t.trim() !== "" && Number.isFinite(n) ? n : undefined;
};

/** O texto digitado → o valor para gravar; `undefined` se não deu para ler (não grava). */
function valorDoTexto(p: PerguntaDaFase0, texto: string): unknown {
  const t = texto.trim();
  const valor =
    p.tipo === "dinheiro"
      ? (parseReaisToCents(t.replace(/R\$/i, "")) ?? undefined)
      : p.tipo === "numero"
        ? inteiro(t)
        : p.tipo === "percentual"
          ? decimal(t)
          : p.tipo === "link"
            ? arrumarLink(p.id, t)
            : t;
  return valorValido(p, valor) ? valor : undefined;
}

/** Marca (ou limpa) o campo como ilegível na hora; quem navega com Enter lê isto antes de avançar. */
function marcarInvalido(el: HTMLElement, invalido: boolean) {
  if (invalido) el.setAttribute("aria-invalid", "true");
  else el.removeAttribute("aria-invalid");
}

/** Dinheiro: formata enquanto se digita e grava ao sair, como os outros campos. */
function CampoDeDinheiro({
  inicial,
  ...resto
}: { inicial: string } & Omit<React.ComponentProps<typeof CampoDeMoeda>, "valor" | "aoMudar">) {
  const [valor, setValor] = useState(inicial);
  return <CampoDeMoeda {...resto} valor={valor} aoMudar={setValor} />;
}

function CampoDeTexto({
  p,
  r,
  salvar,
  rotuladoPor,
}: {
  p: PerguntaDaFase0;
  r: RespostaDaFase0 | undefined;
  salvar: Salvar;
  rotuladoPor: string;
}) {
  const atual = p.tipo === "dinheiro" ? normalizarMoeda(textoDoValor(p, r)) : textoDoValor(p, r);
  const comum = {
    id: `f0-${p.id}`,
    className: CAMPO,
    "aria-labelledby": rotuladoPor,
    "data-campo": p.id,
    disabled: r?.naoSei === true,
    defaultValue: atual,
    onBlur: (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const bruto = e.currentTarget.value.trim();
      marcarInvalido(e.currentTarget, false);
      if (bruto === atual.trim()) return;
      if (bruto === "") return salvar(p.id, null);
      const valor = valorDoTexto(p, bruto);
      if (valor === undefined) {
        marcarInvalido(e.currentTarget, true);
        toast.error(
          p.tipo === "link"
            ? "Este link não parece certo. Exemplo: aurora.com.br"
            : "Não consegui ler este valor. Confira o que foi digitado.",
        );
        return;
      }
      salvar(p.id, { valor });
    },
  };
  // A `key` troca o campo quando a resposta muda por fora (Desfazer, outra pessoa).
  if (p.tipo === "dinheiro") {
    const { defaultValue, ...resto } = comum;
    return <CampoDeDinheiro key={atual} inicial={defaultValue} {...resto} enterKeyHint="next" />;
  }
  if (p.tipo === "longo") return <textarea key={atual} rows={3} {...comum} />;
  return (
    <input
      key={atual}
      {...comum}
      inputMode={
        p.tipo === "link"
          ? "url"
          : p.tipo === "texto"
            ? "text"
            : p.tipo === "numero"
              ? "numeric"
              : "decimal"
      }
      enterKeyHint="next"
      placeholder={
        p.tipo === "percentual"
          ? "0%"
          : p.id === "A4a"
            ? "@empresa"
            : p.tipo === "link"
              ? "empresa.com.br"
              : undefined
      }
    />
  );
}

/** Uma opção só: vira botões; várias: caixas de marcar. `numerar` mostra o atalho do teclado. */
function CampoDeOpcoes({
  p,
  r,
  salvar,
  rotuladoPor,
  numerar,
  aoEscolher,
}: {
  p: PerguntaDaFase0;
  r: RespostaDaFase0 | undefined;
  salvar: Salvar;
  rotuladoPor: string;
  numerar: boolean;
  aoEscolher?: () => void;
}) {
  const naoSei = r?.naoSei === true;
  const lista =
    p.tipo === "sim_nao"
      ? [
          { valor: true, rotulo: "Sim" },
          { valor: false, rotulo: "Não" },
        ]
      : (p.opcoes ?? []);
  const numero = (i: number) =>
    numerar && i < 9 ? (
      <span
        aria-hidden
        className="hidden size-6 shrink-0 place-items-center rounded-md border bg-background text-xs text-muted-foreground sm:grid"
      >
        {i + 1}
      </span>
    ) : null;

  if (p.tipo === "multipla") {
    const marcados = Array.isArray(r?.valor) && !naoSei ? (r.valor as string[]) : [];
    return (
      <div role="group" aria-labelledby={rotuladoPor} className="flex flex-wrap gap-2.5">
        {(p.opcoes ?? []).map((o, i) => {
          const ligado = marcados.includes(o.valor);
          return (
            <label
              key={o.valor}
              className={cn(OPCAO, ligado ? MARCADA : LIVRE, naoSei && "opacity-50")}
            >
              {numero(i)}
              <input
                type="checkbox"
                className="size-4 accent-primary"
                data-campo={p.id}
                data-opcao={numerar ? i + 1 : undefined}
                checked={ligado}
                disabled={naoSei}
                onChange={(e) => {
                  const novos = e.target.checked
                    ? // "Nenhum" não convive com as outras.
                      o.valor === "nenhum"
                      ? ["nenhum"]
                      : [...marcados.filter((x) => x !== "nenhum"), o.valor]
                    : marcados.filter((x) => x !== o.valor);
                  salvar(p.id, novos.length === 0 ? null : { valor: novos });
                }}
              />
              {o.rotulo}
            </label>
          );
        })}
      </div>
    );
  }
  return (
    <div role="radiogroup" aria-labelledby={rotuladoPor} className="flex flex-wrap gap-2.5">
      {lista.map((o, i) => {
        const ligado = !naoSei && r?.valor === o.valor;
        return (
          <button
            key={String(o.valor)}
            type="button"
            role="radio"
            aria-checked={ligado}
            data-campo={p.id}
            data-opcao={numerar ? i + 1 : undefined}
            disabled={naoSei}
            onClick={() => {
              if (!ligado) salvar(p.id, { valor: o.valor });
              aoEscolher?.();
            }}
            className={cn(OPCAO, ligado ? MARCADA : LIVRE)}
          >
            {numero(i)}
            {o.rotulo}
          </button>
        );
      })}
    </div>
  );
}

const NAO_TEMOS = [
  { valor: "quer", rotulo: "Não temos, mas queremos" },
  { valor: "nao", rotulo: "Não é interesse" },
] as const;

/** Um canal: o link, ou por que não há link. As duas respostas valem para a estratégia. */
function CampoDeCanal(props: {
  p: PerguntaDaFase0;
  r: RespostaDaFase0 | undefined;
  salvar: Salvar;
  rotuladoPor: string;
}) {
  const { p, r, salvar } = props;
  return (
    <div className="grid gap-2">
      {r?.naoTem ? null : <CampoDeTexto {...props} />}
      {respondida(r) ? null : (
        <div
          role="group"
          aria-label={`${nomeDaPergunta(p)}: não temos`}
          className="flex flex-wrap gap-2"
        >
          {NAO_TEMOS.map((o) => {
            const ligado = r?.naoTem === o.valor;
            return (
              <button
                key={o.valor}
                type="button"
                aria-pressed={ligado}
                onClick={() => salvar(p.id, ligado ? null : { naoTem: o.valor })}
                className={cn(
                  "min-h-11 rounded-full border px-3.5 py-1.5 text-sm font-medium",
                  ligado ? MARCADA : "bg-card text-muted-foreground hover:border-accent-200",
                )}
              >
                {o.rotulo}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── os produtos ──────────────────────────────────────────────────────────────────────────────

interface LinhaDeProduto {
  nome: string;
  cobranca: ProdutoDaFase0["cobranca"];
  preco: string;
  margem: string;
  vendas: string;
  chefe: boolean;
}
const LINHA_VAZIA: LinhaDeProduto = {
  nome: "",
  cobranca: "unico",
  preco: "",
  margem: "",
  vendas: "",
  chefe: false,
};
const linhasDe = (produtos: readonly ProdutoDaFase0[]): LinhaDeProduto[] => {
  const linhas = produtos.map((x) => ({
    nome: x.nome,
    cobranca: x.cobranca,
    preco: x.precoCents === null ? "" : reais(x.precoCents),
    margem: x.margem === null ? "" : String(x.margem).replace(".", ","),
    vendas: x.vendasMes === null ? "" : String(x.vendasMes),
    chefe: x.chefe,
  }));
  // Abre sempre com pelo menos 3 linhas: são os 3 que mais vendem.
  while (linhas.length < 3) linhas.push({ ...LINHA_VAZIA });
  return linhas;
};

/** As linhas da tela → os produtos; `null` quando algum número não dá para ler. */
function produtosDe(linhas: readonly LinhaDeProduto[]): ProdutoDaFase0[] | null {
  const saida: ProdutoDaFase0[] = [];
  for (const l of linhas) {
    if (l.nome.trim() === "") continue;
    const preco = l.preco.trim() === "" ? null : parseReaisToCents(l.preco.replace(/R\$/i, ""));
    const margem = l.margem.trim() === "" ? null : decimal(l.margem);
    const vendas = l.vendas.trim() === "" ? null : inteiro(l.vendas);
    if (
      (l.preco.trim() !== "" && preco === null) ||
      margem === undefined ||
      (margem !== null && (margem < 0 || margem > 100)) ||
      vendas === undefined
    )
      return null;
    saida.push({
      nome: l.nome.trim(),
      cobranca: l.cobranca,
      precoCents: preco,
      margem,
      vendasMes: vendas,
      chefe: l.chefe,
    });
  }
  return saida;
}

function CampoDeProdutos({
  p,
  respostas,
  salvar,
}: {
  p: PerguntaDaFase0;
  respostas: RespostasDaFase0;
  salvar: Salvar;
}) {
  const guardados = produtosDasRespostas(respostas);
  const externo = JSON.stringify(guardados);
  const [linhas, setLinhas] = useState(() => linhasDe(guardados));
  const [visto, setVisto] = useState(externo);
  /** A última lista que saiu daqui: quando ela volta da gravação, não é mudança de fora. */
  const [enviado, setEnviado] = useState(externo);
  const [cadastrando, setCadastrando] = useState(false);
  // A lista mudou por fora (Desfazer, outra pessoa): a tela acompanha. Comparar com o que FOI ENVIADO,
  // e não com o que está na tela: a pessoa já está digitando o campo seguinte quando a gravação volta.
  if (externo !== visto) {
    setVisto(externo);
    if (externo !== enviado) {
      setEnviado(externo);
      setLinhas(linhasDe(guardados));
    }
  }

  /** Grava a lista; `false` = há um número que não dá para ler. */
  function gravar(novas: LinhaDeProduto[]): boolean {
    const produtos = produtosDe(novas);
    if (!produtos) return false;
    const texto = JSON.stringify(produtos);
    if (texto !== externo) {
      setEnviado(texto);
      salvar(p.id, produtos.length === 0 ? null : { valor: produtos });
    }
    return true;
  }
  const mudar = (i: number, m: Partial<LinhaDeProduto>) =>
    linhas.map((l, j) => (j === i ? { ...l, ...m } : l));
  const aoSair = (e: React.FocusEvent<HTMLInputElement>) => {
    const valeu = gravar(linhas);
    marcarInvalido(e.currentTarget, !valeu);
    if (!valeu) toast.error("Não consegui ler um dos números. Confira preço, margem e vendas.");
  };

  async function cadastrar() {
    setCadastrando(true);
    try {
      const r = await apiClient.post<{
        data: { criados: number; pulados: unknown[]; problemas: Array<{ erro: string }> };
      }>("/api/v1/marketing/ofertas/importar", {
        linhas: produtosParaCadastro(respostas),
        publicar: false,
      });
      const { criados, pulados, problemas } = r.data;
      if (problemas.length > 0) toast.error(problemas[0]!.erro);
      else
        toast.success(
          criados === 0
            ? "Todos já estavam cadastrados."
            : `${criados === 1 ? "1 produto cadastrado" : `${criados} produtos cadastrados`} como rascunho em Produtos e Ofertas.${pulados.length > 0 ? ` ${pulados.length} já existiam.` : ""}`,
        );
    } catch {
      toast.error("Não foi possível cadastrar os produtos agora.");
    } finally {
      setCadastrando(false);
    }
  }

  const campo = (
    i: number,
    chave: "nome" | "margem" | "vendas",
    rotulo: string,
    extra: React.InputHTMLAttributes<HTMLInputElement>,
  ) => (
    <label className="grid gap-1 text-sm text-muted-foreground">
      {rotulo}
      <input
        className={cn(CAMPO, "text-foreground")}
        data-campo={p.id}
        aria-label={`${rotulo} do produto ${i + 1}`}
        enterKeyHint="next"
        value={linhas[i]![chave]}
        onChange={(e) => setLinhas(mudar(i, { [chave]: e.target.value }))}
        onBlur={aoSair}
        {...extra}
      />
    </label>
  );

  return (
    <div className="grid gap-3">
      <ul className="grid gap-3">
        {linhas.map((l, i) => (
          <li key={i} className="grid gap-3 rounded-xl border p-3">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                {campo(i, "nome", `Produto ou serviço ${i + 1}`, { maxLength: 200 })}
              </div>
              <button
                type="button"
                aria-pressed={l.chefe}
                aria-label={`Carro-chefe: produto ${i + 1}`}
                title="Carro-chefe"
                disabled={l.nome.trim() === ""}
                onClick={() => {
                  const novas = linhas.map((x, j) => ({ ...x, chefe: j === i && !l.chefe }));
                  setLinhas(novas);
                  gravar(novas);
                }}
                className={cn(
                  "grid size-12 shrink-0 place-items-center rounded-xl border disabled:opacity-40",
                  l.chefe ? MARCADA : LIVRE,
                )}
              >
                <Star size={20} weight={l.chefe ? "fill" : "regular"} aria-hidden />
              </button>
              <button
                type="button"
                aria-label={`Tirar o produto ${i + 1}`}
                title="Tirar"
                onClick={() => {
                  const novas = linhas.filter((_, j) => j !== i);
                  setLinhas(novas.length > 0 ? novas : [{ ...LINHA_VAZIA }]);
                  gravar(novas);
                }}
                className="grid size-12 shrink-0 place-items-center rounded-xl border bg-card text-muted-foreground hover:text-foreground"
              >
                <Trash size={18} aria-hidden />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <label className="grid gap-1 text-sm text-muted-foreground">
                Preço
                <CampoDeMoeda
                  className={cn(CAMPO, "text-foreground")}
                  data-campo={p.id}
                  aria-label={`Preço do produto ${i + 1}`}
                  enterKeyHint="next"
                  valor={l.preco}
                  aoMudar={(preco) => setLinhas(mudar(i, { preco }))}
                  onBlur={aoSair}
                />
              </label>
              <label className="grid gap-1 text-sm text-muted-foreground">
                Cobrança
                <SelectDoApp
                  className={cn(CAMPO, "text-foreground")}
                  aria-label={`Cobrança do produto ${i + 1}`}
                  value={l.cobranca}
                  onChange={(e) => {
                    const novas = mudar(i, {
                      cobranca: e.target.value as ProdutoDaFase0["cobranca"],
                    });
                    setLinhas(novas);
                    gravar(novas);
                  }}
                >
                  <option value="unico">Única</option>
                  <option value="mensal">Mensal</option>
                  <option value="sob-consulta">Sob consulta</option>
                </SelectDoApp>
              </label>
              {campo(i, "margem", "Margem (%)", { inputMode: "decimal", placeholder: "0%" })}
              {campo(i, "vendas", "Vendas por mês", { inputMode: "numeric", placeholder: "0" })}
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          disabled={linhas.length >= MAXIMO_DE_PRODUTOS}
          onClick={() => setLinhas([...linhas, { ...LINHA_VAZIA }])}
          className={cn(OPCAO, LIVRE)}
        >
          <Plus size={16} aria-hidden /> Adicionar produto
        </button>
        {guardados.length > 0 ? (
          <button
            type="button"
            disabled={cadastrando}
            onClick={() => void cadastrar()}
            className={cn(OPCAO, "border-primary bg-card text-primary")}
          >
            {cadastrando ? "Cadastrando…" : "Cadastrar no app"}
          </button>
        ) : null}
      </div>
      {guardados.length > 0 ? (
        <p className="text-sm text-muted-foreground">
          "Cadastrar no app" cria um rascunho de cada um em Produtos e Ofertas. Quem já existe pelo
          nome é pulado.
        </p>
      ) : null}
    </div>
  );
}

// ─── a pergunta inteira ───────────────────────────────────────────────────────────────────────

/** Uma pergunta com todos os campos dela. O modo guia usa a mesma peça, com letra maior. */
export function PerguntaCompleta({
  p,
  respostas,
  salvar,
  guia = false,
  aoEscolher,
}: {
  p: PerguntaDaFase0;
  respostas: RespostasDaFase0;
  salvar: Salvar;
  guia?: boolean;
  /** Modo guia: escolheu uma opção numa pergunta de um campo só. */
  aoEscolher?: () => void;
}) {
  const partes = partesDe(p.id);
  const varios = partes.length > 0;
  const titulo = `f0-${p.id}-t`;
  const r = respostas[p.id];
  const comNaoSei = !p.obrigatoria && !p.aceitaNaoTem && p.bloco !== "caminho";

  const controle = (x: PerguntaDaFase0, rotuladoPor: string) => {
    const props = { p: x, r: respostas[x.id], salvar, rotuladoPor };
    if (x.tipo === "produtos")
      return <CampoDeProdutos p={x} respostas={respostas} salvar={salvar} />;
    if (x.aceitaNaoTem) return <CampoDeCanal {...props} />;
    if (x.opcoes || x.tipo === "sim_nao")
      return (
        <CampoDeOpcoes
          {...props}
          numerar={guia && x.id === p.id}
          aoEscolher={varios ? undefined : aoEscolher}
        />
      );
    return <CampoDeTexto {...props} />;
  };

  return (
    <div className={cn("grid", guia ? "gap-6" : "gap-3")}>
      <div className="grid gap-1.5">
        <h3
          id={titulo}
          className={cn(
            "font-semibold text-balance",
            guia ? "text-2xl leading-tight sm:text-3xl" : "text-base leading-snug",
          )}
        >
          {p.rotulo}
          {p.obrigatoria ? (
            <span className="ml-2 align-middle text-sm font-normal whitespace-nowrap text-primary">
              obrigatória
            </span>
          ) : null}
        </h3>
        {p.ajuda ? (
          <p
            className={cn(
              "leading-relaxed text-muted-foreground",
              guia ? "text-base sm:text-lg" : "text-sm",
            )}
          >
            {p.ajuda}
          </p>
        ) : null}
      </div>

      {varios ? (
        <div className={cn("grid gap-4", p.aceitaNaoTem && "sm:grid-cols-2")}>
          {[p, ...partes].map((x) => (
            <div key={x.id} className="grid content-start gap-1.5">
              <span id={`f0-${x.id}-r`} className="text-sm font-medium text-muted-foreground">
                {nomeDaPergunta(x)}
              </span>
              {controle(x, `f0-${x.id}-r`)}
            </div>
          ))}
        </div>
      ) : (
        controle(p, titulo)
      )}

      {comNaoSei || p.atalhos ? (
        <div className="flex flex-wrap items-center gap-2.5">
          {(p.atalhos ?? []).map((a) => (
            <a
              key={a.href}
              href={a.href}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-primary bg-card px-4 py-2 text-base font-medium text-primary hover:bg-accent-soft"
            >
              {a.rotulo}
              <ArrowSquareOut size={16} aria-hidden />
              <span className="sr-only">(abre em outra aba)</span>
            </a>
          ))}
          {comNaoSei ? (
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                className="size-4 accent-primary"
                checked={r?.naoSei === true}
                onChange={(e) => salvar(p.id, e.target.checked ? { naoSei: true } : null)}
              />
              Não sei
            </label>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// ─── o teclado ────────────────────────────────────────────────────────────────────────────────

const SELETOR = "[data-campo]:not(:disabled)";

/** O campo onde se digita, ou nada quando a pergunta é de escolher (focar um botão faria o Enter escolher). */
export function primeiroCampoDeTexto(raiz: HTMLElement | null): HTMLElement | null {
  return (
    raiz?.querySelector<HTMLElement>(`input${SELETOR}:not([type=checkbox]), textarea${SELETOR}`) ??
    null
  );
}

/**
 * Enter: guarda o que foi digitado e vai ao próximo campo de `raiz`; no último, chama `aoAcabar`.
 * Valor ilegível segura a pessoa no campo. Num texto longo, Shift+Enter quebra a linha; com o dedo
 * (sem Shift no teclado) o Enter quebra a linha e quem avança é o botão.
 */
export function aoApertarEnter(
  e: React.KeyboardEvent<HTMLElement>,
  opcoes: { textoLongoAvanca: boolean; aoAcabar?: () => void },
): void {
  if (e.key !== "Enter" || e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
  const alvo = e.target as HTMLElement;
  if (alvo.closest("button, a, select, summary")) return;
  if (alvo instanceof HTMLTextAreaElement) {
    const noDedo = window.matchMedia?.("(pointer: coarse)").matches === true;
    if (e.shiftKey || !opcoes.textoLongoAvanca || noDedo) return;
  }
  e.preventDefault();
  const campos = [
    ...e.currentTarget.querySelectorAll<HTMLElement>(
      `input${SELETOR}:not([type=checkbox]), textarea${SELETOR}`,
    ),
  ];
  const i = campos.indexOf(alvo);
  if (i >= 0) {
    alvo.blur(); // sair do campo é o que grava
    if (alvo.getAttribute("aria-invalid") === "true") return alvo.focus();
    const proximo = campos[i + 1];
    if (proximo) {
      proximo.focus({ preventScroll: true });
      proximo.scrollIntoView?.({ behavior: "smooth", block: "center" });
      return;
    }
  }
  opcoes.aoAcabar?.();
}
