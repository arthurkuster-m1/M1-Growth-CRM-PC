"use client";

import { useState, type ReactNode } from "react";

import { BOTAO, BOTAO_PRINCIPAL, BotaoDaBarra, CAMPO, CARTAO } from "@/components/conteudo/Pecas";
import { AcoesDaColecao } from "@/components/marketing/campanhas/AcoesDaColecao";
import {
  ColecaoDaCampanha,
  type CampoDaColecao,
} from "@/components/marketing/campanhas/ColecaoDaCampanha";
import { CelulaDeTexto } from "@/components/motor/CelulaDeTexto";
import { Etiqueta } from "@/components/motor/Etiqueta";
import { LinhaDeCriacaoRapida } from "@/components/motor/LinhaDeCriacaoRapida";
import { SeletorDeOpcao, type OpcaoDoSeletor } from "@/components/motor/SeletorDeOpcao";
import { SeletorMultiplo } from "@/components/motor/SeletorMultiplo";
import type { ColunaDoMotor } from "@/components/motor/TabelaDoMotor";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SelectDoApp } from "@/components/ui/SelectDoApp";
import { agruparDesfazer } from "@/lib/motor/desfazer";
import { lacunaAcabou, renumerar } from "@/lib/motor/ordem";
import { ArrowSquareOut, Plus } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

/** Um campo fixo do cadastro: vira coluna da tabela, filtro e campo da ficha. */
export interface CampoDoCadastro {
  id: string;
  titulo: string;
  tipo: "texto" | "longo" | "link" | "opcao" | "opcoes";
  largura: number;
  opcoes?: readonly OpcaoDoSeletor[];
  ajuda?: string;
  maximo?: number;
  /** Aparece na tabela sem a pessoa pedir. */
  padrao?: boolean;
  /** Uma opção que não pode ficar em branco. */
  semVazio?: boolean;
}
export interface ItemDoCadastro {
  id: string;
  position: number;
}
type Valores = Record<string, unknown>;

const valorDe = (item: object, campo: string): unknown => (item as Valores)[campo];
const textoDe = (v: unknown): string => (typeof v === "string" ? v : "");
const idsDe = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : []);
const linkValido = (v: string) => v === "" || /^https:\/\/[^\s.]+\.\S+$/i.test(v);

interface Props<T extends ItemDoCadastro> {
  tela: string;
  /** "gancho", "linha editorial": para os botões e as confirmações. */
  um: string;
  novo: string;
  itens: readonly T[];
  /** O primeiro é o principal: é ele que a criação rápida preenche. */
  campos: readonly CampoDoCadastro[];
  /** Colunas logo depois da principal (a ação mais usada) e no fim (os números). */
  acoes?: ColunaDoMotor<T>[];
  extras?: ColunaDoMotor<T>[];
  filtrosExtras?: CampoDaColecao<T>[];
  vazio: string;
  podeEditar: boolean;
  /** Valores de um item novo na ficha. */
  inicial?: Valores;
  aoCriar: (valores: Valores) => Promise<boolean>;
  aoEditar: (id: string, patch: Valores) => Promise<boolean>;
  aoApagar: (id: string) => Promise<boolean>;
  /** Botões a mais na ficha de um item que já existe. */
  naFicha?: (item: T, fechar: () => void) => ReactNode;
}

/**
 * UM CADASTRO DO PLAYBOOK: tabela com campos fixos, edição na célula, ficha completa ao abrir,
 * filtros, edição em massa, ordem manual e Ctrl+Z. Serve aos ganchos e às linhas editoriais.
 */
export function Cadastro<T extends ItemDoCadastro>({
  tela,
  um,
  novo,
  itens,
  campos,
  acoes = [],
  extras = [],
  filtrosExtras = [],
  vazio,
  podeEditar,
  inicial = {},
  aoCriar,
  aoEditar,
  aoApagar,
  naFicha,
}: Props<T>) {
  const [ficha, setFicha] = useState<{ id: string | null } | null>(null);
  const principal = campos[0]!;
  const aberto = ficha?.id ? itens.find((i) => i.id === ficha.id) : undefined;

  /** Grava a posição; quando não cabe mais nada entre as vizinhas, reespaça a lista inteira. */
  function mudarPosicao(id: string, position: number) {
    const ordem = itens
      .map((i) => (i.id === id ? { id, position } : { id: i.id, position: i.position }))
      .sort((a, b) => a.position - b.position);
    const onde = ordem.findIndex((i) => i.id === id);
    const apertou =
      lacunaAcabou(ordem[onde - 1]?.position, position) ||
      lacunaAcabou(position, ordem[onde + 1]?.position);
    if (!apertou) return void aoEditar(id, { position });
    const novas = renumerar(ordem.map((i) => i.position));
    void agruparDesfazer("Ordem", () =>
      Promise.all(ordem.map((i, k) => aoEditar(i.id, { position: novas[k]! }))),
    );
  }

  const celula = (c: CampoDoCadastro, item: T): ReactNode => {
    const v = valorDe(item, c.id);
    const mudar = (novoValor: unknown) => void aoEditar(item.id, { [c.id]: novoValor });
    if (c.tipo === "opcao") {
      const o = c.opcoes?.find((x) => x.id === v);
      return (
        <SeletorDeOpcao
          opcoes={c.opcoes ?? []}
          valorId={o?.id}
          podeEditar={podeEditar}
          rotulo={c.titulo}
          aoEscolher={mudar}
          aoLimpar={c.semVazio ? undefined : () => mudar(null)}
        >
          {o ? (
            <Etiqueta cor={o.cor}>{o.rotulo}</Etiqueta>
          ) : (
            <span className="text-sm text-muted-foreground">—</span>
          )}
        </SeletorDeOpcao>
      );
    }
    if (c.tipo === "opcoes") {
      return (
        <SeletorMultiplo
          opcoes={c.opcoes ?? []}
          valorIds={idsDe(v)}
          podeEditar={podeEditar}
          rotulo={c.titulo}
          aoMudar={mudar}
        />
      );
    }
    if (c.tipo === "link") {
      const url = textoDe(v);
      return url ? (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-8 items-center gap-1 px-2 text-sm text-primary underline max-md:min-h-11"
        >
          Abrir link
          <ArrowSquareOut size={14} aria-hidden />
        </a>
      ) : (
        <span className="px-2 text-sm text-muted-foreground">—</span>
      );
    }
    return (
      <CelulaDeTexto
        valor={textoDe(v)}
        rotulo={c.titulo}
        podeEditar={podeEditar}
        caixaGrande
        permitirVazio={c !== principal}
        vazioRotulo="—"
        // no celular a frase inteira aparece, em vez de cortada
        className={
          c === principal
            ? "max-md:my-1.5 max-md:line-clamp-4 max-md:py-0 max-md:whitespace-normal"
            : undefined
        }
        aoSalvar={(texto) => mudar(texto.slice(0, c.maximo ?? 255))}
      />
    );
  };

  const colunas: ColunaDoMotor<T>[] = campos.map((c, i) => ({
    id: c.id,
    titulo: c.titulo,
    largura: c.largura,
    padrao: i === 0 || c.padrao !== false,
    semOcultar: i === 0,
    celula: (item) =>
      i > 0 || !podeEditar ? (
        celula(c, item)
      ) : (
        <div className="flex min-w-0 items-center gap-1">
          <div className="min-w-0 flex-1">{celula(c, item)}</div>
          <button
            type="button"
            onClick={() => setFicha({ id: item.id })}
            className="inline-flex h-7 shrink-0 items-center rounded-md border bg-card px-2 text-[11px] font-medium tracking-wide text-muted-foreground uppercase hover:bg-secondary hover:text-foreground max-md:h-11 max-md:px-3"
          >
            Abrir
          </button>
        </div>
      ),
  }));
  const filtros: CampoDaColecao<T>[] = campos.flatMap((c): CampoDaColecao<T>[] =>
    c.tipo === "opcao"
      ? [
          {
            id: c.id,
            titulo: c.titulo,
            tipo: "opcao",
            valorDe: (i) => textoDe(valorDe(i, c.id)) || null,
            opcoes: [...(c.opcoes ?? [])],
            ordemDoValor: (v) => (c.opcoes ?? []).findIndex((o) => o.id === v),
          },
        ]
      : c.tipo === "texto" || c.tipo === "longo"
        ? [
            {
              id: c.id,
              titulo: c.titulo,
              tipo: "texto",
              valorDe: (i) => textoDe(valorDe(i, c.id)) || null,
            },
          ]
        : [],
  );

  return (
    <section className={cn(CARTAO, "grid grid-cols-1 gap-4")}>
      <ColecaoDaCampanha
        tela={tela}
        tabelaComAbas={{}}
        acoesDaBarra={
          podeEditar ? (
            <BotaoDaBarra
              principal
              icone={<Plus size={16} weight="bold" aria-hidden />}
              rotulo={novo}
              aoClicar={() => setFicha({ id: null })}
            />
          ) : null
        }
        semAbrir
        itens={itens}
        carregando={false}
        podeEditar={podeEditar}
        vazio={vazio}
        rotuloDaTabela={novo}
        campos={[...filtros, ...filtrosExtras]}
        colunas={[colunas[0]!, ...acoes, ...colunas.slice(1), ...extras]}
        textoDaBusca={(i) =>
          campos
            .map((c) => {
              const v = valorDe(i, c.id);
              return c.opcoes?.find((o) => o.id === v)?.rotulo ?? textoDe(v);
            })
            .join(" ")
        }
        cartao={() => null}
        aoMudarPosicao={mudarPosicao}
        acoesEmMassa={(ids, limpar) => (
          <AcoesDaColecao
            ids={ids}
            limpar={limpar}
            nomeDoItem={`item(ns) de ${um}`}
            grupos={campos
              .filter((c) => c.tipo === "opcao" && (c.opcoes?.length ?? 0) > 0)
              .map((c) => ({
                rotulo: c.titulo,
                opcoes: [...c.opcoes!],
                aplicar: async (alvo: string[], valor: string) => {
                  await agruparDesfazer(c.titulo, () =>
                    Promise.all(alvo.map((id) => aoEditar(id, { [c.id]: valor }))),
                  );
                },
              }))}
            apagar={async (alvo) => {
              await Promise.all(alvo.map((id) => aoApagar(id)));
            }}
          />
        )}
      />
      {podeEditar ? (
        <div className="overflow-hidden rounded-xl border">
          <LinhaDeCriacaoRapida
            rotulo={`Escreva e aperte Enter: ${novo.toLowerCase()}`}
            aoCriar={async (texto) => {
              const valores = {
                ...inicial,
                [principal.id]: texto.slice(0, principal.maximo ?? 255),
              };
              // a promessa que falha devolve o texto ao campo
              if (!(await aoCriar(valores))) throw new Error("não criou");
            }}
          />
        </div>
      ) : null}

      <Dialog open={ficha !== null} onOpenChange={(a) => (a ? null : setFicha(null))}>
        <DialogContent className="p-4 sm:max-w-xl sm:p-6">
          <DialogTitle>{aberto ? `Ficha: ${um}` : novo}</DialogTitle>
          <DialogDescription className="sr-only">Preencha os campos e salve.</DialogDescription>
          {ficha && (aberto || ficha.id === null) ? (
            <Ficha
              key={ficha.id ?? "novo"}
              campos={campos}
              valores={aberto ? (aberto as object as Valores) : inicial}
              rotuloDeSalvar={aberto ? "Salvar" : "Adicionar"}
              aoSalvar={async (v) => {
                const deu = aberto ? await aoEditar(aberto.id, v) : await aoCriar(v);
                if (deu) setFicha(null);
              }}
              aoCancelar={() => setFicha(null)}
            >
              {aberto && naFicha ? naFicha(aberto, () => setFicha(null)) : null}
            </Ficha>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function Ficha({
  campos,
  valores,
  rotuloDeSalvar,
  aoSalvar,
  aoCancelar,
  children,
}: {
  campos: readonly CampoDoCadastro[];
  valores: Valores;
  rotuloDeSalvar: string;
  aoSalvar: (mudou: Valores) => Promise<void>;
  aoCancelar: () => void;
  children?: ReactNode;
}) {
  const [v, setV] = useState<Valores>(() =>
    Object.fromEntries(
      campos.map((c) => [c.id, valores[c.id] ?? (c.tipo === "opcoes" ? [] : null)]),
    ),
  );
  const [salvando, setSalvando] = useState(false);
  const por = (id: string, valor: unknown) => setV((a) => ({ ...a, [id]: valor }));
  const linkRuim = campos.some((c) => c.tipo === "link" && !linkValido(textoDe(v[c.id]).trim()));
  const pronto = textoDe(v[campos[0]!.id]).trim() !== "" && !linkRuim;
  // Só vai o que mudou: salvar a ficha não atropela o que outra pessoa acabou de editar.
  const mudou = Object.fromEntries(
    Object.entries(v).filter(
      ([id, valor]) => JSON.stringify(valor ?? null) !== JSON.stringify(valores[id] ?? null),
    ),
  );

  return (
    <form
      className="grid grid-cols-1 gap-4 sm:grid-cols-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!pronto || salvando) return;
        if (rotuloDeSalvar === "Salvar" && Object.keys(mudou).length === 0) return aoCancelar();
        setSalvando(true);
        await aoSalvar(rotuloDeSalvar === "Salvar" ? mudou : v);
        setSalvando(false);
      }}
    >
      {campos.map((c, i) => (
        <div
          key={c.id}
          className={cn("grid content-start gap-1.5", c.tipo !== "opcao" && "sm:col-span-2")}
        >
          <span id={`campo-${c.id}`} className="text-sm font-medium">
            {c.titulo}
            {i === 0 ? " (obrigatório)" : ""}
          </span>
          {c.tipo === "opcao" ? (
            <SelectDoApp
              aria-label={c.titulo}
              value={textoDe(v[c.id])}
              onChange={(e) => por(c.id, e.target.value || null)}
              className="min-h-11 w-full"
            >
              {c.semVazio ? null : <option value="">Não definido</option>}
              {(c.opcoes ?? []).map((o) => (
                <option key={o.id} value={o.id}>
                  {o.rotulo}
                </option>
              ))}
            </SelectDoApp>
          ) : c.tipo === "opcoes" ? (
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby={`campo-${c.id}`}>
              {(c.opcoes ?? []).map((o) => {
                const marcado = idsDe(v[c.id]).includes(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    aria-pressed={marcado}
                    onClick={() =>
                      por(
                        c.id,
                        marcado
                          ? idsDe(v[c.id]).filter((x) => x !== o.id)
                          : [...idsDe(v[c.id]), o.id],
                      )
                    }
                    className={cn(BOTAO, marcado && "border-primary bg-primary/10 text-foreground")}
                  >
                    {o.rotulo}
                  </button>
                );
              })}
            </div>
          ) : c.tipo === "link" ? (
            <input
              type="text"
              inputMode="url"
              value={textoDe(v[c.id])}
              maxLength={1000}
              aria-labelledby={`campo-${c.id}`}
              placeholder="https://"
              onChange={(e) => por(c.id, e.target.value)}
              className={CAMPO}
            />
          ) : (
            <textarea
              value={textoDe(v[c.id])}
              rows={c.tipo === "longo" ? 3 : 2}
              maxLength={c.maximo ?? 255}
              aria-labelledby={`campo-${c.id}`}
              autoFocus={i === 0 && !textoDe(valores[c.id])}
              onChange={(e) =>
                por(c.id, i === 0 ? e.target.value.replace(/\n/g, " ") : e.target.value)
              }
              className={cn(CAMPO, "py-2.5 leading-relaxed")}
            />
          )}
          {c.tipo === "link" && linkRuim ? (
            <p className="text-sm text-error-fg">O link precisa começar com https://</p>
          ) : c.ajuda ? (
            <p className="text-sm text-muted-foreground">{c.ajuda}</p>
          ) : null}
        </div>
      ))}
      {children ? <div className="sm:col-span-2">{children}</div> : null}
      <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:flex sm:justify-end">
        <button type="button" onClick={aoCancelar} className={BOTAO}>
          Cancelar
        </button>
        <button type="submit" disabled={!pronto || salvando} className={BOTAO_PRINCIPAL}>
          {rotuloDeSalvar}
        </button>
      </div>
    </form>
  );
}
