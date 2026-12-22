"use client";

import { useEffect, useState } from "react";

import { TRIGGER_LABELS, type TriggerEvent } from "@/app/app/webhooks/_components/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { etapasPorFunil, useEtapasDeGatilho } from "@/hooks/followup/useEtapasDeGatilho";
import { useUpdateTriggerConfig } from "@/hooks/followup/useFollowupFlow";
import { useT } from "@/hooks/i18n/useT";
import { usePipelines } from "@/hooks/webhooks/useWebhookSources";
import { CAMPOS_POR_GATILHO, type CampoDoGatilho } from "@/lib/automation/campos-por-gatilho";
import {
  GATILHO_DE_DATA_DO_FUNIL,
  configDoGatilhoDeData,
} from "@/lib/automation/gatilho-de-data-do-funil";
import {
  DIRECOES_DO_SILENCIO,
  GATILHO_ETAPA_PARADA,
  GATILHO_SILENCIO,
  configDaEtapaParada,
  configDoSilencio,
  type DirecaoDoSilencio,
} from "@/lib/automation/gatilhos-de-tempo";
import { OPERADORES_DAS_CONDICOES } from "@/lib/automation/passos-da-regra";
import { triggerConfigSchema } from "@/lib/followup/api-schemas";
import { camposDoFunil } from "@/lib/leads/campos-do-funil";
import { Plus, Trash } from "@/lib/ui/icons";

type Op = "eq" | "neq" | "contains";
type Condicao = { field: string; op: Op; value: string };

const DIRECOES: Record<DirecaoDoSilencio, string> = {
  da_equipe: "A equipe não escreve",
  do_cliente: "O cliente não responde",
  qualquer: "Ninguém escreve",
  sem_atendimento: "O cliente escreveu e a equipe não respondeu",
};

interface Forma {
  evento: TriggerEvent;
  condicoes: Condicao[];
  dias: number;
  unidade: "dias" | "horas";
  direcao: DirecaoDoSilencio;
  /** Só do gatilho de data do funil. */
  funil: string;
  campo: string;
  /** O evento gravado e os parâmetros dele: o que esta tela não edita volta intacto. */
  original: { evento: TriggerEvent; config: Record<string, unknown> } | null;
}

const PADRAO: Forma = {
  evento: "lead.created",
  condicoes: [],
  dias: 3,
  unidade: "dias",
  direcao: "do_cliente",
  funil: "",
  campo: "",
  original: null,
};

export function ler(triggerConfig: Record<string, unknown>): { forma: Forma; definido: boolean } {
  const lido = triggerConfigSchema.safeParse(triggerConfig);
  if (!lido.success || lido.data.kind !== "event") return { forma: PADRAO, definido: false };
  const { event_type, conditions, config } = lido.data.params;
  const silencio = event_type === GATILHO_SILENCIO ? configDoSilencio(config) : null;
  const parada = event_type === GATILHO_ETAPA_PARADA ? configDaEtapaParada(config) : null;
  const data = event_type === GATILHO_DE_DATA_DO_FUNIL ? configDoGatilhoDeData(config) : null;
  return {
    definido: true,
    forma: {
      evento: event_type,
      condicoes: conditions as Condicao[],
      dias: silencio?.dias ?? parada?.dias ?? data?.dias ?? PADRAO.dias,
      unidade: silencio?.unidade ?? "dias",
      direcao: silencio?.direcao ?? PADRAO.direcao,
      funil: data?.pipeline_id ?? "",
      campo: data?.campo ?? "",
      original: config ? { evento: event_type, config } : null,
    },
  };
}

/** Trocar de evento: condição que o novo evento não conhece sai (ficaria falsa para sempre). */
export function trocarEvento(f: Forma, evento: TriggerEvent): Forma {
  const validos = new Set(CAMPOS_POR_GATILHO[evento].map((c) => c.value));
  return { ...f, evento, condicoes: f.condicoes.filter((c) => validos.has(c.field)) };
}

/** O `trigger_config` que esta forma grava, ou o motivo de ainda não poder gravar. */
export function montarGatilho(
  f: Forma,
): { ok: true; config: Record<string, unknown> } | { ok: false; erro: string } {
  // Condição pela metade NÃO é descartada: descartar faria a automação valer para todo mundo.
  if (f.condicoes.some((c) => c.value.trim() === "")) {
    return { ok: false, erro: "Preencha ou remova a condição sem valor." };
  }
  // O que esta tela não edita (funil, etapa, proteção pela agenda) volta como estava — se o evento é o mesmo.
  const intacto = f.original?.evento === f.evento ? f.original.config : {};
  let config: Record<string, unknown> | undefined;
  if (f.evento === GATILHO_SILENCIO) {
    config = { ...intacto, dias: f.dias, unidade: f.unidade, direcao: f.direcao };
    if (!configDoSilencio(config)) return { ok: false, erro: "Informe um tempo válido." };
  } else if (f.evento === GATILHO_ETAPA_PARADA) {
    config = { ...intacto, dias: f.dias };
    if (!configDaEtapaParada(config))
      return { ok: false, erro: "Informe um número de dias válido." };
  } else if (f.evento === GATILHO_DE_DATA_DO_FUNIL) {
    config = { ...intacto, pipeline_id: f.funil, campo: f.campo, dias: f.dias };
    if (!configDoGatilhoDeData(config)) {
      return { ok: false, erro: "Escolha o funil, o campo de data e os dias." };
    }
  }
  const gatilho = triggerConfigSchema.safeParse({
    kind: "event",
    params: { event_type: f.evento, conditions: f.condicoes, ...(config ? { config } : {}) },
  });
  return gatilho.success
    ? { ok: true, config: gatilho.data as unknown as Record<string, unknown> }
    : { ok: false, erro: gatilho.error.issues[0]?.message ?? "Gatilho inválido." };
}

/** Aviso (não bloqueia) quando o gatilho vale para muito mais casos do que o nome sugere. */
export function avisoDoGatilho(f: Forma): string | null {
  const tem = (campo: string) => f.condicoes.some((c) => c.field === campo);
  if (f.evento === "lead.stage_changed" && !tem("event.to_stage_id")) {
    return "Sem a condição «Etapa de destino», dispara a cada mudança de etapa.";
  }
  if (
    (f.evento === "lead.tag_added" || f.evento === "contact.tag_added") &&
    !tem("event.added_tags")
  ) {
    return "Sem a condição «Tag adicionada», dispara com qualquer tag.";
  }
  return null;
}

interface Props {
  flowId: string;
  triggerConfig: Record<string, unknown>;
}

/**
 * «Quando» da automação de CRM: o evento que a dispara, as condições e, nos gatilhos por tempo ou data, os
 * parâmetros. As condições de cada evento são as MESMAS do editor de regras (`campos-por-gatilho.ts`).
 */
export function GatilhoDaAutomacao({ flowId, triggerConfig }: Props) {
  const t = useT();
  const update = useUpdateTriggerConfig(flowId);
  const [open, setOpen] = useState(false);
  const salvo = ler(triggerConfig);
  const [forma, setForma] = useState<Forma>(salvo.forma);
  const { etapas, carregando } = useEtapasDeGatilho(open);
  const funis = usePipelines();

  // Re-sincroniza com o valor gravado quando o popover está FECHADO (nunca no meio de uma edição).
  useEffect(() => {
    if (!open) setForma(ler(triggerConfig).forma);
  }, [triggerConfig, open]);

  const montado = montarGatilho(forma);
  const aviso = avisoDoGatilho(forma);
  const porTempo = forma.evento === GATILHO_SILENCIO || forma.evento === GATILHO_ETAPA_PARADA;
  const campos = CAMPOS_POR_GATILHO[forma.evento];
  const camposDeData = camposDoFunil(
    (funis.data?.data ?? []).find((p) => p.id === forma.funil)?.settings ?? null,
  ).filter((c) => c.type === "date");
  const resumo = salvo.definido
    ? t(TRIGGER_LABELS[salvo.forma.evento])
    : t("Escolha o que dispara");

  const mudarCondicao = (i: number, patch: Partial<Condicao>) =>
    setForma((f) => ({
      ...f,
      condicoes: f.condicoes.map((c, j) => (j === i ? { ...c, ...patch } : c)),
    }));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm" data-testid="gatilho-da-automacao">
          {t("Quando")}: {resumo}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        className="max-h-[70vh] w-[30rem] max-w-[95vw] space-y-4 overflow-y-auto"
        align="start"
      >
        <div className="space-y-2">
          <Label htmlFor="gatilho-evento">{t("Quando isto acontecer")}</Label>
          <Select
            value={forma.evento}
            onValueChange={(v) => setForma((f) => trocarEvento(f, v as TriggerEvent))}
          >
            <SelectTrigger id="gatilho-evento" data-testid="gatilho-evento">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(TRIGGER_LABELS) as TriggerEvent[]).map((e) => (
                <SelectItem key={e} value={e}>
                  {t(TRIGGER_LABELS[e])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {porTempo && (
          <div className="space-y-3 rounded-md border border-border p-3">
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1">
                <Label htmlFor="gatilho-dias">{t("Tempo")}</Label>
                <Input
                  id="gatilho-dias"
                  type="number"
                  min={1}
                  value={forma.dias}
                  onChange={(e) => setForma((f) => ({ ...f, dias: Number(e.target.value) }))}
                />
              </div>
              {forma.evento === GATILHO_SILENCIO ? (
                <Select
                  value={forma.unidade}
                  onValueChange={(v) => setForma((f) => ({ ...f, unidade: v as "dias" | "horas" }))}
                >
                  <SelectTrigger className="w-28" aria-label={t("Unidade")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="dias">{t("dias")}</SelectItem>
                    <SelectItem value="horas">{t("horas")}</SelectItem>
                  </SelectContent>
                </Select>
              ) : (
                <span className="pb-2 text-sm text-text-muted">{t("dias")}</span>
              )}
            </div>
            {forma.evento === GATILHO_SILENCIO && (
              <div className="space-y-1">
                <Label htmlFor="gatilho-direcao">{t("Silêncio de quem")}</Label>
                <Select
                  value={forma.direcao}
                  onValueChange={(v) =>
                    setForma((f) => ({ ...f, direcao: v as DirecaoDoSilencio }))
                  }
                >
                  <SelectTrigger id="gatilho-direcao">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DIRECOES_DO_SILENCIO.map((d) => (
                      <SelectItem key={d} value={d}>
                        {t(DIRECOES[d])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
        )}

        {forma.evento === GATILHO_DE_DATA_DO_FUNIL && (
          <div className="space-y-3 rounded-md border border-border p-3">
            <p className="text-xs text-text-muted">
              {t(
                "Sai no dia em que faltarem N dias para a data, uma vez por negócio. Para depois da data, use N negativo (-60 = 60 dias depois).",
              )}
            </p>
            <div className="space-y-1">
              <Label>{t("Funil do campo")}</Label>
              <Select
                value={forma.funil}
                // Trocar de funil zera o campo: a chave de um funil não existe no outro.
                onValueChange={(v) => setForma((f) => ({ ...f, funil: v, campo: "" }))}
              >
                <SelectTrigger aria-label={t("Funil do campo")}>
                  <SelectValue placeholder={t("Escolha o funil")} />
                </SelectTrigger>
                <SelectContent>
                  {(funis.data?.data ?? []).map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end gap-2">
              <div className="flex-1 space-y-1">
                <Label>{t("Campo de data")}</Label>
                <Select
                  value={forma.campo}
                  onValueChange={(v) => setForma((f) => ({ ...f, campo: v }))}
                  disabled={camposDeData.length === 0}
                >
                  <SelectTrigger aria-label={t("Campo de data")}>
                    <SelectValue placeholder={t("Escolha o campo")} />
                  </SelectTrigger>
                  <SelectContent>
                    {camposDeData.map((c) => (
                      <SelectItem key={c.key} value={c.key}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="w-32 space-y-1">
                <Label htmlFor="gatilho-dias-data">{t("Faltam N dias")}</Label>
                <Input
                  id="gatilho-dias-data"
                  type="number"
                  value={forma.dias}
                  onChange={(e) => setForma((f) => ({ ...f, dias: Number(e.target.value) }))}
                />
              </div>
            </div>
            {forma.funil && camposDeData.length === 0 && (
              <p className="text-xs text-text-muted">
                {t(
                  "Este funil ainda não tem campo de data. Cadastre um em Funis → Campos personalizados.",
                )}
              </p>
            )}
          </div>
        )}

        <div className="space-y-2">
          <Label>{t("Só se (todas valem)")}</Label>
          {forma.condicoes.map((c, i) => {
            const curado: CampoDoGatilho | undefined = campos.find((x) => x.value === c.field);
            const operadores: Op[] =
              curado?.kind === "stage"
                ? ["eq", "neq"]
                : (Object.keys(OPERADORES_DAS_CONDICOES) as Op[]);
            return (
              <div key={i} className="flex items-center gap-1">
                <Select
                  value={c.field}
                  onValueChange={(v) =>
                    // Trocar de campo zera o valor: uma tag não é uma etapa.
                    mudarCondicao(i, {
                      field: v,
                      op: campos.find((x) => x.value === v)?.op ?? "eq",
                      value: "",
                    })
                  }
                >
                  <SelectTrigger className="w-40" aria-label={t("Campo")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {campos.map((x) => (
                      <SelectItem key={x.value} value={x.value}>
                        {t(x.label)}
                      </SelectItem>
                    ))}
                    {/* Campo que veio de uma regra montada à mão: aparece pelo caminho, sem se perder. */}
                    {!curado && <SelectItem value={c.field}>{c.field}</SelectItem>}
                  </SelectContent>
                </Select>
                <Select value={c.op} onValueChange={(v) => mudarCondicao(i, { op: v as Op })}>
                  <SelectTrigger className="w-28" aria-label={t("Operador")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {operadores.map((o) => (
                      <SelectItem key={o} value={o}>
                        {o === "contains" && curado?.lista
                          ? t("tem a tag")
                          : t(OPERADORES_DAS_CONDICOES[o])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {curado?.kind === "stage" ? (
                  <Select value={c.value} onValueChange={(v) => mudarCondicao(i, { value: v })}>
                    <SelectTrigger className="min-w-0 flex-1" aria-label={t("Valor")}>
                      <SelectValue
                        placeholder={carregando ? t("Carregando...") : t("Escolha a etapa")}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {etapasPorFunil(etapas).map((funil) => (
                        <SelectGroup key={funil.id}>
                          <SelectLabel>{funil.nome}</SelectLabel>
                          {funil.etapas.map((e) => (
                            <SelectItem key={e.stageId} value={e.stageId}>
                              {e.stageName} · {e.pipelineName}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Input
                    value={c.value}
                    aria-label={t("Valor")}
                    onChange={(e) => mudarCondicao(i, { value: e.target.value })}
                  />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={t("Remover condição")}
                  onClick={() =>
                    setForma((f) => ({ ...f, condicoes: f.condicoes.filter((_, j) => j !== i) }))
                  }
                >
                  <Trash size={14} aria-hidden />
                </Button>
              </div>
            );
          })}
          {forma.condicoes.length < 10 && campos.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              data-testid="gatilho-adicionar-condicao"
              onClick={() =>
                setForma((f) => {
                  // A primeira condição sugerida é a que o gatilho pede (etapa, tag), senão a primeira da lista.
                  const sugerido =
                    campos.find(
                      (x) => x.value === "event.to_stage_id" || x.value === "event.added_tags",
                    ) ?? campos[0]!;
                  return {
                    ...f,
                    condicoes: [
                      ...f.condicoes,
                      { field: sugerido.value, op: sugerido.op, value: "" },
                    ],
                  };
                })
              }
            >
              <Plus size={14} aria-hidden className="mr-1" />
              {t("Adicionar condição")}
            </Button>
          )}
        </div>

        {aviso && (
          <p
            role="status"
            data-testid="gatilho-aviso"
            className="rounded-md border border-warning/40 bg-warning-bg p-2 text-xs text-warning-fg"
          >
            {t(aviso)}
          </p>
        )}
        {!montado.ok && <p className="text-xs text-error-fg">{t(montado.erro)}</p>}
        <Button
          type="button"
          size="sm"
          className="w-full"
          disabled={!montado.ok || update.isPending}
          data-testid="gatilho-salvar"
          onClick={() => {
            if (!montado.ok) return;
            update.mutate(montado.config, { onSuccess: () => setOpen(false) });
          }}
        >
          {t("Salvar gatilho")}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
