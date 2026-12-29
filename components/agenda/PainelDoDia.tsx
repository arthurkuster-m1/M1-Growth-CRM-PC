"use client";

import { usePlanoAbre } from "@/hooks/auth/usePlano";
import Link from "next/link";
import * as React from "react";

import { toast } from "sonner";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { showApiError } from "@/components/feedback/ApiErrorToast";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { apiClient } from "@/lib/api/client";
import { useDetalhesDosCompromissos } from "@/hooks/agenda/useDetalhesDosCompromissos";
import { usePalavrasDaAgenda } from "@/hooks/agenda/usePalavrasDaAgenda";
import { useT } from "@/hooks/i18n/useT";
import {
  PROPRIEDADES_DO_COMPROMISSO,
  PROPRIEDADES_PADRAO,
  ROTULO_DA_CATEGORIA,
  ROTULO_DA_VENDA_NA_AGENDA,
  ROTULO_DO_LINK,
  ROTULO_DO_LOCAL,
  precisaDeDetalhe,
  propriedadesValidas,
  type DetalheDoCompromisso,
  type IdDePropriedade,
} from "@/lib/agenda/propriedades-do-compromisso";
import { formatCents } from "@/lib/money";
import { Gear } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

import { useAcoesDoCompromisso } from "./AcoesDoCompromisso";
import { MenuDeOpcoes } from "./CamposDoCompromisso";
import { corDaTrilha, fundoDaTrilha } from "./paleta";
import type { Agendamento, Pessoa } from "./tipos";

const CHAVE = "m1.agenda.propriedades";
const VENDIDAS = new Set([
  "comprometida",
  "concluida",
  "recorrencia_ativa",
  "recorrencia_encerrada",
]);

/** A escolha de propriedades fica neste navegador (o calendário das Tarefas guarda na visualização). */
export function usePropriedades(): [IdDePropriedade[], (x: IdDePropriedade[]) => void] {
  const [ids, setIds] = React.useState<IdDePropriedade[]>([...PROPRIEDADES_PADRAO]);
  React.useEffect(() => {
    try {
      const bruto = window.localStorage.getItem(CHAVE);
      if (bruto) setIds(propriedadesValidas(JSON.parse(bruto)));
    } catch {
      /* sem armazenamento: segue com o padrão */
    }
  }, []);
  const gravar = (novo: IdDePropriedade[]) => {
    setIds(novo);
    try {
      window.localStorage.setItem(CHAVE, JSON.stringify(novo));
    } catch {
      /* o navegador pode bloquear: vale só nesta sessão */
    }
  };
  return [ids, gravar];
}

const COR_DA_SITUACAO: Record<string, string> = {
  pending: "border-yellow-500/70 bg-yellow-500/10 text-yellow-800 dark:text-yellow-300",
  confirmed: "border-blue-500/60 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  completed: "border-green-500/60 bg-green-500/10 text-green-700 dark:text-green-300",
  no_show: "border-red-500/60 bg-red-500/10 text-red-700 dark:text-red-300",
  cancelled: "border-gray-400/70 bg-gray-500/10 text-muted-foreground",
};
const COR_DA_VENDA: Record<string, string> = {
  interesse: "border-blue-500/60 bg-blue-500/10 text-blue-700 dark:text-blue-300",
  comprometida: "border-yellow-500/70 bg-yellow-500/10 text-yellow-800 dark:text-yellow-300",
  concluida: "border-green-500/60 bg-green-500/10 text-green-700 dark:text-green-300",
  cancelada: "border-gray-400/70 bg-gray-500/10 text-muted-foreground",
};

/** A categoria é vocabulário FIXO do produto (não nome dado pelo operador): só ela passa por `t()`. */
function rotuloDaCategoria(categoria: string, t: (s: string) => string): string {
  const conhecido = ROTULO_DA_CATEGORIA[categoria];
  return conhecido ? t(conhecido) : categoria;
}

function Etiqueta({ children, classe }: { children: React.ReactNode; classe?: string }) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        classe ?? "border-border bg-secondary/60 text-foreground",
      )}
    >
      {children}
    </span>
  );
}

const hora = (iso: string, fuso: string, tag: string) =>
  new Intl.DateTimeFormat(tag, { hour: "2-digit", minute: "2-digit", timeZone: fuso }).format(
    new Date(iso),
  );
const diaHora = (iso: string, fuso: string, tag: string) =>
  new Intl.DateTimeFormat(tag, {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: fuso,
  }).format(new Date(iso));

/**
 * O PAINEL DO DIA, igual ao do calendário das Tarefas: tocou no dia, os compromissos dele
 * aparecem embaixo, cada um com as propriedades que a pessoa escolheu.
 */
type PropsDoPainel = {
  rotuloDoDia: string;
  chaveDoDia: string;
  compromissos: Agendamento[];
  pessoas: Pessoa[];
  fuso: string;
  tag: string;
  onAbrir?: (id: string) => void;
  onNovo?: () => void;
};

export function PainelDoDia(props: PropsDoPainel) {
  const [escolhidas, gravar] = usePropriedades();
  // A busca dos detalhes mora num filho: o gancho de consulta só existe quando alguma propriedade
  // que dependa dela foi escolhida (o padrão não depende de nada).
  return precisaDeDetalhe(escolhidas) ? (
    <PainelComDetalhes {...props} escolhidas={escolhidas} gravar={gravar} />
  ) : (
    <PainelVisual {...props} escolhidas={escolhidas} gravar={gravar} />
  );
}

type PropsComEscolha = PropsDoPainel & {
  escolhidas: IdDePropriedade[];
  gravar: (x: IdDePropriedade[]) => void;
};

/** O botão "Propriedades": a lista de caixas para escolher o que aparece sob cada compromisso. */
export function SeletorDePropriedades({
  escolhidas,
  gravar,
}: {
  escolhidas: IdDePropriedade[];
  gravar: (x: IdDePropriedade[]) => void;
}) {
  const t = useT();
  const tem = (id: IdDePropriedade) => escolhidas.includes(id);
  const alternar = (id: IdDePropriedade) =>
    gravar(
      PROPRIEDADES_DO_COMPROMISSO.map((p) => p.id).filter((x) => (x === id ? !tem(id) : tem(x))),
    );
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="escolher-propriedades"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium whitespace-nowrap text-muted-foreground hover:bg-secondary hover:text-foreground lg:min-h-8"
        >
          <Gear size={15} aria-hidden />
          {t("Propriedades")}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-80 w-64 overflow-y-auto p-1.5">
        {PROPRIEDADES_DO_COMPROMISSO.map((p) => (
          <label
            key={p.id}
            className="flex min-h-9 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-secondary"
          >
            <input type="checkbox" checked={tem(p.id)} onChange={() => alternar(p.id)} />
            {t(p.rotulo)}
          </label>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function PainelComDetalhes(props: PropsComEscolha) {
  const nossos = props.compromissos.filter((c) => c.origem !== "google_sync");
  const consulta = useDetalhesDosCompromissos(
    nossos.map((c) => c.id),
    true,
  );
  return <PainelVisual {...props} detalhes={consulta.data} carregando={consulta.isLoading} />;
}

function PainelVisual({
  escolhidas,
  gravar,
  detalhes,
  carregando = false,
  rotuloDoDia,
  chaveDoDia,
  compromissos,
  pessoas,
  fuso,
  tag,
  onAbrir,
  onNovo,
}: PropsComEscolha & {
  detalhes?: Map<string, DetalheDoCompromisso>;
  carregando?: boolean;
}) {
  const t = useT();
  return (
    <section
      data-testid="painel-do-dia"
      data-dia={chaveDoDia}
      aria-label={rotuloDoDia}
      className="border-t border-border/70 p-4 sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 className="truncate text-base font-bold tracking-tight whitespace-nowrap first-letter:uppercase">
          {rotuloDoDia}
        </h3>
        <div className="flex items-center gap-1">
          <SeletorDePropriedades escolhidas={escolhidas} gravar={gravar} />
          {onNovo ? (
            <button
              type="button"
              onClick={onNovo}
              data-testid="novo-no-dia"
              className="min-h-11 rounded-full px-3 text-sm font-semibold whitespace-nowrap text-primary hover:bg-secondary lg:min-h-8"
            >
              {t("Novo agendamento")}
            </button>
          ) : null}
        </div>
      </div>

      {compromissos.length === 0 ? (
        <p className="rounded-2xl bg-secondary/60 px-4 py-6 text-center text-sm text-muted-foreground">
          {t("Nenhum compromisso neste dia.")}
        </p>
      ) : (
        <ul className="grid gap-2 lg:grid-cols-2">
          {compromissos.map((c) => {
            const trilha = pessoas.find((p) => p.id === c.responsavelId)?.trilha ?? 1;
            const abre = onAbrir !== undefined && c.origem !== "google_sync";
            const d = detalhes?.get(c.id);
            return (
              <li
                key={c.id}
                data-testid={`item-do-dia-${c.id}`}
                className="relative min-w-0 overflow-hidden rounded-2xl border border-border bg-card py-1 pl-2"
              >
                <span
                  aria-hidden
                  className="absolute inset-y-3 left-0 w-1 rounded-r-full"
                  style={{ backgroundColor: corDaTrilha(trilha) }}
                />
                <button
                  type="button"
                  disabled={!abre}
                  onClick={() => onAbrir?.(c.id)}
                  className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-base font-semibold [overflow-wrap:anywhere] enabled:hover:bg-secondary/60"
                >
                  <span
                    className="shrink-0 rounded-md px-2 py-0.5 text-sm tabular-nums"
                    style={{ background: fundoDaTrilha(trilha, 16) }}
                  >
                    {hora(c.comeca, fuso, tag)}
                  </span>
                  <span className="min-w-0">{c.titulo}</span>
                </button>
                {c.origem === "google_sync" ? null : (
                  <div className="flex flex-col gap-1.5 px-3 pb-3 text-sm">
                    <Propriedades
                      c={c}
                      d={d}
                      carregando={carregando}
                      escolhidas={escolhidas}
                      pessoas={pessoas}
                      fuso={fuso}
                      tag={tag}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Linha({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      <span className="text-muted-foreground">{rotulo}</span>
      <span className="min-w-0 [overflow-wrap:anywhere]">{children}</span>
    </div>
  );
}

/** O status do compromisso no painel: tocar nele abre as mesmas opções da página do compromisso. */
function StatusEditavel({ c }: { c: Agendamento }) {
  const t = useT();
  const qc = useQueryClient();
  const palavras = usePalavrasDaAgenda();
  const acoes = useAcoesDoCompromisso();
  const mudar = useMutation({
    mutationFn: async (status: "pending" | "confirmed") => {
      // Volta para um status em aberto a partir de outro estado: lê a revisão atual antes de gravar.
      const atual = await apiClient.get<{ data: { revision: number } }>(
        `/api/v1/agenda/agendamentos/${c.id}`,
      );
      await apiClient.patch("/api/v1/agenda/agendamentos", {
        id: c.id,
        revision: atual.data.revision,
        status,
      });
    },
    onSuccess: () => {
      toast.success(t("Status atualizado."));
      void qc.invalidateQueries({ queryKey: ["agenda"] });
    },
    onError: showApiError,
  });
  const [agora] = React.useState(() => Date.now());
  const comecou = Date.parse(c.comeca) <= agora;
  const ocupado = acoes.resultado.isPending || acoes.confirmar.isPending || mudar.isPending;
  return (
    <MenuDeOpcoes
      gatilho={
        <span data-testid={`status-do-dia-${c.id}`}>
          <Etiqueta classe={COR_DA_SITUACAO[c.situacao]}>
            {t(palavras.situacao(c.situacao))}
          </Etiqueta>
        </span>
      }
      opcoes={(palavras.essencial
        ? ([
            ["pending", "Marcado", false],
            ["confirmed", "Confirmado", false],
            ["compareceu", "Compareceu", true],
            ["no_show", "Faltou", true],
          ] as const)
        : ([
            ["confirmed", "Confirmado", false],
            ["comprou", "Compareceu e Comprou", true],
            ["nao_comprou", "Compareceu e Não comprou", true],
            ["no_show", "Não compareceu", true],
          ] as const)
      ).map(([opcao, rotulo, soDepois]) => ({
        id: opcao,
        rotulo: t(rotulo),
        desabilitado: ocupado || (soDepois && !comecou),
        dica: soDepois && !comecou ? t(palavras.depoisDeComecar) : undefined,
        aoEscolher: () =>
          opcao === "pending"
            ? mudar.mutate("pending")
            : opcao === "confirmed"
              ? c.situacao === "pending"
                ? acoes.confirmar.mutate(c.id)
                : mudar.mutate("confirmed")
              : acoes.resultado.mutate({ id: c.id, opcao }),
      }))}
    />
  );
}

/** O responsável no painel: tocar nele abre a equipe; escolher troca (e move o evento do Google). */
function ResponsavelEditavel({
  c,
  pessoas,
  nome,
}: {
  c: Agendamento;
  pessoas: Pessoa[];
  nome: React.ReactNode;
}) {
  const t = useT();
  const qc = useQueryClient();
  const trocar = useMutation({
    mutationFn: async (userId: string) =>
      apiClient.patch<{ data: { google?: string } }>(
        `/api/v1/agenda/agendamentos/${c.id}/responsavel`,
        { user_id: userId },
      ),
    onSuccess: (r) => {
      const g = r.data?.google;
      toast.success(
        g === "so_no_app"
          ? t(
              "Responsável trocado. Ele não conectou o Google: o compromisso fica só na agenda do app.",
            )
          : g === "remocao_pendente"
            ? t(
                "Responsável trocado. Não consegui remover o evento da agenda do Google anterior: apague lá à mão.",
              )
            : t("Responsável do compromisso trocado."),
      );
      void qc.invalidateQueries({ queryKey: ["agenda"] });
    },
    onError: showApiError,
  });
  return (
    <MenuDeOpcoes
      gatilho={
        <span
          data-testid={`responsavel-do-dia-${c.id}`}
          className="inline-flex items-center rounded-full border border-border bg-secondary/60 px-2 py-0.5 text-xs font-medium"
        >
          {nome}
        </span>
      }
      opcoes={pessoas.map((p) => ({
        id: p.id,
        rotulo: p.nome,
        desabilitado: trocar.isPending,
        aoEscolher: () => {
          if (p.id !== c.responsavelId) trocar.mutate(p.id);
        },
      }))}
    />
  );
}

export function Propriedades({
  c,
  d,
  carregando,
  escolhidas,
  pessoas,
  fuso,
  tag,
  soTexto = false,
}: {
  /** Dentro de um bloco clicável (visão Dia): nada de link nem botão aninhado, só o texto. */
  soTexto?: boolean;
  c: Agendamento;
  d: DetalheDoCompromisso | undefined;
  carregando: boolean;
  escolhidas: IdDePropriedade[];
  pessoas: Pessoa[];
  fuso: string;
  tag: string;
}) {
  const temInbox = usePlanoAbre("/app/inbox");
  const palavras = usePalavrasDaAgenda();
  const t = useT();
  const tem = (id: IdDePropriedade) => escolhidas.includes(id);
  const vazio = <span className="text-muted-foreground">—</span>;
  const duracao = Math.round((Date.parse(c.termina) - Date.parse(c.comeca)) / 60_000);
  const botao =
    "inline-flex h-7 items-center rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap hover:bg-secondary";
  const linhas: React.ReactNode[] = [];
  const add = (id: IdDePropriedade, rotulo: string, conteudo: React.ReactNode) => {
    if (tem(id))
      linhas.push(
        <Linha key={id} rotulo={t(rotulo)}>
          {conteudo}
        </Linha>,
      );
  };

  add(
    "data",
    "Data",
    new Intl.DateTimeFormat(tag, { dateStyle: "medium", timeZone: fuso }).format(
      new Date(c.comeca),
    ),
  );
  add(
    "horario",
    "Horário",
    `${hora(c.comeca, fuso, tag)} – ${hora(c.termina, fuso, tag)} · ${duracao} min`,
  );
  add(
    "status",
    "Status",
    soTexto || c.situacao === "cancelled" || c.origem === "google_sync" ? (
      <Etiqueta classe={COR_DA_SITUACAO[c.situacao]}>{t(palavras.situacao(c.situacao))}</Etiqueta>
    ) : (
      <StatusEditavel c={c} />
    ),
  );
  const nomeDoResponsavel = pessoas.find((p) => p.id === c.responsavelId)?.nome ?? vazio;
  add(
    "responsavel",
    palavras.responsavel,
    soTexto || c.situacao === "cancelled" || c.origem === "google_sync" || pessoas.length < 2 ? (
      nomeDoResponsavel
    ) : (
      <ResponsavelEditavel c={c} pessoas={pessoas} nome={nomeDoResponsavel} />
    ),
  );
  add("cliente", "Cliente", c.quemSeraAtendido ?? vazio);

  // As propriedades que dependem da busca: enquanto ela não volta, uma linha só diz isso.
  const pedeDetalhe = PROPRIEDADES_DO_COMPROMISSO.some((p) => p.detalhe && tem(p.id));
  if (pedeDetalhe && !d) {
    linhas.push(
      <span key="aguarde" className="text-muted-foreground">
        {carregando ? t("Carregando propriedades…") : t("Propriedades indisponíveis.")}
      </span>,
    );
  } else if (d) {
    add(
      "tipo",
      palavras.essencial ? "Serviço" : "Tipo",
      d.tipo ? (
        <Etiqueta>
          {d.tipo.cor ? (
            <span
              aria-hidden
              className="mr-1.5 h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: d.tipo.cor }}
            />
          ) : null}
          {d.tipo.nome}
        </Etiqueta>
      ) : (
        vazio
      ),
    );
    add(
      "categoria",
      "Categoria",
      d.tipo ? <Etiqueta>{rotuloDaCategoria(d.tipo.categoria, t)}</Etiqueta> : vazio,
    );
    add("observacoes", "Observações", d.observacoes ?? vazio);
    add(
      "link_reuniao",
      "Reunião",
      d.link_reuniao ? (
        soTexto ? (
          <span className="truncate">{d.link_reuniao}</span>
        ) : (
          <a href={d.link_reuniao} target="_blank" rel="noopener noreferrer" className={botao}>
            {t("Abrir link")}
          </a>
        )
      ) : (
        vazio
      ),
    );
    add(
      "tipo_de_local",
      "Local",
      d.tipo_de_local ? t(ROTULO_DO_LOCAL[d.tipo_de_local] ?? d.tipo_de_local) : vazio,
    );
    add("local", "Endereço", d.local ?? vazio);
    add(
      "status_do_link",
      "Status do link",
      d.status_do_link ? (
        <Etiqueta>{t(ROTULO_DO_LINK[d.status_do_link] ?? d.status_do_link)}</Etiqueta>
      ) : (
        vazio
      ),
    );
    add(
      "ligar",
      "Telefone",
      d.telefone ? (
        soTexto ? (
          <span>{d.telefone}</span>
        ) : (
          <a href={`tel:${d.telefone}`} className={botao}>
            {t("Ligar")}
          </a>
        )
      ) : (
        vazio
      ),
    );
    add("email", "E-mail", d.email ?? vazio);
    add(
      "conversa",
      "Conversa",
      d.conversa_id && temInbox ? (
        soTexto ? (
          <span>{t("Conversa no Inbox")}</span>
        ) : (
          <Link href={`/app/inbox?id=${d.conversa_id}`} className={botao}>
            {t("Abrir no Inbox")}
          </Link>
        )
      ) : (
        vazio
      ),
    );
    add("funil", "Funil", d.funil ?? vazio);
    add("status_do_funil", "Status do funil", d.etapa ? <Etiqueta>{d.etapa}</Etiqueta> : vazio);
    add(
      "status_da_venda",
      "Status da venda",
      d.venda ? (
        <Etiqueta classe={COR_DA_VENDA[d.venda.status]}>
          {t(ROTULO_DA_VENDA_NA_AGENDA[d.venda.status] ?? d.venda.status)}
        </Etiqueta>
      ) : (
        vazio
      ),
    );
    add("valor", "Valor", d.venda ? formatCents(d.venda.valor_cents, d.venda.moeda) : vazio);
    add(
      "resultado",
      "Resultado",
      c.situacao === "no_show" ? (
        <>
          {t("Não compareceu")}
          {d.resultado_registrado_em ? ` · ${diaHora(d.resultado_registrado_em, fuso, tag)}` : ""}
        </>
      ) : c.situacao === "completed" ? (
        <>
          {d.venda && VENDIDAS.has(d.venda.status)
            ? t("Compareceu e vendeu")
            : t("Compareceu e não vendeu")}
          {d.resultado_registrado_em ? ` · ${diaHora(d.resultado_registrado_em, fuso, tag)}` : ""}
        </>
      ) : (
        vazio
      ),
    );
    add(
      "cancelamento",
      "Cancelamento",
      d.cancelado_em ? (
        <>
          {diaHora(d.cancelado_em, fuso, tag)}
          {d.motivo_do_cancelamento ? ` · ${d.motivo_do_cancelamento}` : ""}
        </>
      ) : (
        vazio
      ),
    );
    add(
      "remarcado_de",
      "Remarcado de",
      d.remarcado_de ? diaHora(d.remarcado_de, fuso, tag) : vazio,
    );
    add(
      "lembrete",
      "Lembrete",
      d.lembrete_enviado_em
        ? `${t("Enviado")} · ${diaHora(d.lembrete_enviado_em, fuso, tag)}`
        : t("Não enviado"),
    );
    add(
      "google",
      "Google",
      d.google_erro ? (
        <Etiqueta classe={COR_DA_SITUACAO.no_show}>{t("Erro na sincronização")}</Etiqueta>
      ) : d.google_sincronizado_em ? (
        `${t("Sincronizado")} · ${diaHora(d.google_sincronizado_em, fuso, tag)}`
      ) : (
        t("Não sincronizado")
      ),
    );
  }

  return <>{linhas}</>;
}
