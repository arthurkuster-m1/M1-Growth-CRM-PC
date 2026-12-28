"use client";

import { format } from "date-fns";

import { CampoDeTags } from "@/components/automacoes/CampoDeTags";
import { CampoDeTempo } from "@/components/automacoes/CampoDeTempo";
import { CamposDoFiltro, Dias as CampoDeDias } from "@/components/listas/CamposDoFiltro";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useEtapasDoFluxo } from "@/app/app/ai/followups/[id]/_components/EtapasDoFluxo";
import { etapasPorFunil } from "@/hooks/followup/useEtapasDeGatilho";
import { useListas, usePreviaDoFiltro } from "@/hooks/automacoes/useListas";
import { usePipelines } from "@/hooks/webhooks/useWebhookSources";
import {
  CAMPOS_DA_ROTINA,
  CAMPOS_POR_GATILHO,
  type CampoDoGatilho,
} from "@/lib/automation/campos-por-gatilho";
import { GATILHO_DE_DATA_DO_FUNIL } from "@/lib/automation/gatilho-de-data-do-funil";
import {
  DIRECOES_DO_SILENCIO,
  GATILHO_ETAPA_PARADA,
  GATILHO_SILENCIO,
} from "@/lib/automation/gatilhos-de-tempo";
import {
  gravarGatilhoDeEvento,
  lerGatilhoDeEvento,
  lerRotina,
  type Condicao,
  type GatilhoDeEvento,
} from "@/lib/automation/gatilho-do-fluxo";
import { OPERADORES_DAS_CONDICOES } from "@/lib/automation/passos-da-regra";
import { FREQUENCIAS, type Rotina } from "@/lib/automation/rotina";
import { MAX_ATRASO_MINUTOS } from "@/lib/followup/api-schemas";
import { FREQUENCIAS_DA_ROTINA } from "@/lib/followup/vocabulario";
import { camposDoFunil } from "@/lib/leads/campos-do-funil";
import { GATILHO_CHEGANDO, lerGatilhoChegando } from "@/lib/agenda/horario-chegando";
import {
  GATILHO_DA_LISTA,
  GATILHO_SUMIDO,
  filtroEstaVazio,
  gatilhoDeClientesSchema,
  type Filtro,
  type GatilhoDeClientes,
} from "@/lib/listas/filtro";
import { Plus, Trash } from "@/lib/ui/icons";
import { cn } from "@/lib/utils";

const DIRECOES: Record<(typeof DIRECOES_DO_SILENCIO)[number], string> = {
  sem_atendimento: "O cliente escreveu e a equipe não respondeu",
  do_cliente: "O cliente não responde",
  da_equipe: "A equipe não escreve",
  qualquer: "Ninguém escreve",
};

type Config = Record<string, unknown>;
interface Props {
  config: Config;
  onChange: (c: Config) => void;
}

export function FormularioDoGatilho({ config, onChange }: Props) {
  const rotina = lerRotina(config);
  if (rotina) {
    return (
      <DaRotina
        r={rotina}
        onChange={(params) =>
          onChange({ ...config, kind: "rotina", params: params as unknown as Config })
        }
      />
    );
  }
  const g = lerGatilhoDeEvento(config);
  if (g) return <DoEvento g={g} onChange={(n) => onChange(gravarGatilhoDeEvento(n))} />;
  return <DaConversa config={config} onChange={onChange} />;
}

// ─── gatilhos por evento do CRM ──────────────────────────────────────────────

function DoEvento({ g, onChange }: { g: GatilhoDeEvento; onChange: (g: GatilhoDeEvento) => void }) {
  const funis = usePipelines();
  const mudarConfig = (patch: Config) => onChange({ ...g, config: { ...g.config, ...patch } });
  const numero = (v: unknown) => (typeof v === "number" ? String(v) : "");
  const camposDeData = camposDoFunil(
    (funis.data?.data ?? []).find((p) => p.id === g.config.pipeline_id)?.settings ?? null,
  ).filter((c) => c.type === "date");
  const dias = typeof g.config.dias === "number" ? g.config.dias : 0;

  return (
    <div className="space-y-5">
      {(g.evento === GATILHO_SILENCIO || g.evento === GATILHO_ETAPA_PARADA) && (
        <div className="space-y-2">
          <Label htmlFor="gatilho-tempo">Depois de quanto tempo</Label>
          <div className="flex items-center gap-2">
            <Input
              id="gatilho-tempo"
              type="number"
              inputMode="numeric"
              min={1}
              value={numero(g.config.dias)}
              onChange={(e) => mudarConfig({ dias: Number(e.target.value) })}
            />
            {g.evento === GATILHO_SILENCIO ? (
              <Select
                value={g.config.unidade === "horas" ? "horas" : "dias"}
                onValueChange={(v) => mudarConfig({ unidade: v })}
              >
                <SelectTrigger className="w-36" aria-label="Unidade de tempo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="horas">horas</SelectItem>
                  <SelectItem value="dias">dias</SelectItem>
                </SelectContent>
              </Select>
            ) : (
              <span className="text-sm">dias parado</span>
            )}
          </div>
        </div>
      )}

      {g.evento === GATILHO_SILENCIO && (
        <div className="space-y-2">
          <Label htmlFor="gatilho-direcao">Silêncio de quem</Label>
          <Select
            value={typeof g.config.direcao === "string" ? g.config.direcao : ""}
            onValueChange={(v) => mudarConfig({ direcao: v })}
          >
            <SelectTrigger id="gatilho-direcao">
              <SelectValue placeholder="Escolha" />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(DIRECOES) as Array<keyof typeof DIRECOES>).map((d) => (
                <SelectItem key={d} value={d}>
                  {DIRECOES[d]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {g.evento === GATILHO_DE_DATA_DO_FUNIL && (
        <>
          <div className="space-y-2">
            <Label htmlFor="gatilho-funil">Funil</Label>
            <Select
              value={typeof g.config.pipeline_id === "string" ? g.config.pipeline_id : ""}
              onValueChange={(v) => mudarConfig({ pipeline_id: v, campo: "" })}
            >
              <SelectTrigger id="gatilho-funil">
                <SelectValue placeholder="Escolha o funil" />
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
          <div className="space-y-2">
            <Label htmlFor="gatilho-campo">Campo de data</Label>
            <Select
              value={typeof g.config.campo === "string" ? g.config.campo : ""}
              onValueChange={(v) => mudarConfig({ campo: v })}
              disabled={camposDeData.length === 0}
            >
              <SelectTrigger id="gatilho-campo">
                <SelectValue placeholder="Escolha o campo" />
              </SelectTrigger>
              <SelectContent>
                {camposDeData.map((c) => (
                  <SelectItem key={c.key} value={c.key}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!!g.config.pipeline_id && !funis.isLoading && camposDeData.length === 0 && (
              <p className="text-sm text-warning-fg">
                Este funil ainda não tem campo de data. Crie um em Funis › Campos personalizados.
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="gatilho-dias">Quando</Label>
            <div className="flex gap-2">
              <Input
                id="gatilho-dias"
                type="number"
                inputMode="numeric"
                min={0}
                value={Math.abs(dias)}
                onChange={(e) =>
                  mudarConfig({ dias: (dias < 0 ? -1 : 1) * Math.abs(Number(e.target.value)) })
                }
              />
              <Select
                value={dias < 0 ? "depois" : "antes"}
                onValueChange={(v) =>
                  // Zero não tem sinal: «depois» começa em 1 dia.
                  mudarConfig({ dias: v === "depois" ? -(Math.abs(dias) || 1) : Math.abs(dias) })
                }
              >
                <SelectTrigger className="w-44" aria-label="Antes ou depois da data">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="antes">dias antes</SelectItem>
                  <SelectItem value="depois">dias depois</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-sm text-muted-foreground">
              Use 0 para o próprio dia. Dispara uma vez por negócio.
            </p>
          </div>
        </>
      )}

      {(g.evento === GATILHO_SUMIDO || g.evento === GATILHO_DA_LISTA) && (
        <DeClientes
          evento={g.evento}
          config={g.config}
          onChange={(config) => onChange({ ...g, config })}
        />
      )}

      {g.evento === GATILHO_CHEGANDO && (
        <Chegando config={g.config} onChange={(config) => onChange({ ...g, config })} />
      )}

      <Condicoes
        campos={CAMPOS_POR_GATILHO[g.evento]}
        condicoes={g.condicoes}
        semCondicao="Sem condição: vale para todos os casos."
        onChange={(condicoes) => onChange({ ...g, condicoes })}
      />
      <QuandoComecar
        minutos={g.atrasoMinutos ?? 0}
        onChange={(m) => {
          const { atrasoMinutos: _antes, ...resto } = g;
          onChange(m > 0 ? { ...resto, atrasoMinutos: m } : resto);
        }}
      />
    </div>
  );
}

/** «Horário chegando»: quantas horas antes, e se é só para quem não confirmou. */
function Chegando({ config, onChange }: { config: Config; onChange: (c: Config) => void }) {
  const g = lerGatilhoChegando(config);
  const gravar = (horas: number, soSemConfirmacao: boolean) =>
    onChange({ horas, so_sem_confirmacao: soSemConfirmacao });
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="gatilho-horas">Quantas horas antes</Label>
        <Input
          id="gatilho-horas"
          type="number"
          inputMode="numeric"
          min={1}
          max={168}
          value={g.horas}
          onChange={(e) => gravar(Number(e.target.value), g.soSemConfirmacao)}
        />
      </div>
      <label className="flex min-h-11 items-center gap-3 text-sm">
        <Switch
          checked={g.soSemConfirmacao}
          onCheckedChange={(v) => gravar(g.horas, v)}
          aria-label="Só quem não confirmou"
        />
        Só quem não confirmou
      </label>
      <Explicacao>Confere de 10 em 10 minutos, uma vez por horário marcado.</Explicacao>
    </div>
  );
}

/** «Cliente sumido» e «Clientes de uma lista»: quem entra e de quanto em quanto tempo repete. */
function DeClientes({
  evento,
  config,
  onChange,
}: {
  evento: string;
  config: Config;
  onChange: (c: Config) => void;
}) {
  const sumido = evento === GATILHO_SUMIDO;
  const listas = useListas(!sumido);
  const lido = gatilhoDeClientesSchema.safeParse(config);
  const g: GatilhoDeClientes = lido.success ? lido.data : gatilhoDeClientesSchema.parse({});
  const gravar = (patch: Partial<GatilhoDeClientes>) => onChange({ ...g, ...patch });
  const mudarFiltro = (filtro: Filtro) => gravar({ filtro });
  const usaLista = !sumido && g.lista_id !== null;
  const previa = usePreviaDoFiltro(!usaLista && !filtroEstaVazio(g.filtro) ? g.filtro : null);
  const escolhida = listas.data?.find((l) => l.id === g.lista_id);

  return (
    <div className="space-y-4">
      {sumido && (
        <CampoDeDias
          id="gatilho-sumido"
          rotulo="Sumido há quantos dias"
          ajuda="Sem mensagem dele, visita nem compra. 30 = um mês, 150 = cinco meses."
          valor={g.filtro.sumido_ha_dias}
          onChange={(v) => mudarFiltro({ ...g.filtro, sumido_ha_dias: v })}
        />
      )}
      {!sumido && (
        <div className="space-y-2">
          <Label htmlFor="gatilho-lista">Qual lista</Label>
          <Select
            value={g.lista_id ?? "filtro"}
            onValueChange={(v) => gravar({ lista_id: v === "filtro" ? null : v })}
          >
            <SelectTrigger id="gatilho-lista">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="filtro">Filtrar aqui mesmo</SelectItem>
              {(listas.data ?? []).map((l) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.nome}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {escolhida && (
            <p className="text-sm text-muted-foreground">{escolhida.total} na lista agora.</p>
          )}
        </div>
      )}
      {!usaLista && (
        <>
          <CamposDoFiltro
            id="gatilho-filtro"
            filtro={g.filtro}
            onChange={mudarFiltro}
            semSumido={sumido}
          />
          {previa.data && (
            <Explicacao>
              {previa.data.total === 1
                ? "1 cliente se encaixa agora."
                : `${previa.data.total} clientes se encaixam agora.`}
            </Explicacao>
          )}
        </>
      )}
      <div className="space-y-2">
        <Label htmlFor="gatilho-por-dia">Quantas pessoas por dia (opcional)</Label>
        <Input
          id="gatilho-por-dia"
          type="number"
          inputMode="numeric"
          min={1}
          max={1000}
          placeholder="Sem limite"
          value={g.por_dia ?? ""}
          onChange={(e) => {
            const n = Math.floor(Number(e.target.value));
            gravar({ por_dia: n > 0 ? Math.min(n, 1000) : null });
          }}
        />
        <p className="text-sm text-muted-foreground">Espalhadas das 9h às 18h.</p>
      </div>
      <CampoDeDias
        id="gatilho-repetir"
        rotulo="Repetir para a mesma pessoa a cada (dias)"
        ajuda={
          sumido
            ? "Vazio: uma vez, e de novo só se ela voltar e sumir outra vez."
            : "Vazio: uma vez só por pessoa."
        }
        valor={g.repetir_dias || null}
        onChange={(v) => gravar({ repetir_dias: v ?? 0 })}
      />
      <Explicacao>
        Confere de hora em hora, até 200 pessoas por vez. Ao ligar, já começa com quem se encaixa
        hoje: confira o limite por dia em «Ajustes».
      </Explicacao>
    </div>
  );
}

/** O prazo do próprio gatilho: na hora, ou um tempo depois de acontecer. */
function QuandoComecar({
  minutos,
  onChange,
}: {
  minutos: number;
  onChange: (minutos: number) => void;
}) {
  return (
    <div className="space-y-3 border-t border-border pt-5">
      <Label htmlFor="gatilho-prazo">Quando começar</Label>
      <Select
        value={minutos > 0 ? "depois" : "na_hora"}
        onValueChange={(v) => onChange(v === "depois" ? 5 : 0)}
      >
        <SelectTrigger id="gatilho-prazo">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="na_hora">Imediatamente</SelectItem>
          <SelectItem value="depois">Um tempo depois</SelectItem>
        </SelectContent>
      </Select>
      {minutos > 0 && (
        <CampoDeTempo
          id="gatilho-atraso"
          rotulo="Quanto tempo depois"
          minutos={minutos}
          onChange={(m) => onChange(Math.min(Math.max(m, 1), MAX_ATRASO_MINUTOS))}
          ajuda="De 1 minuto a 90 dias. As condições são conferidas na hora em que acontece."
        />
      )}
    </div>
  );
}

const DIAS_DA_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** «A cada 2 horas», «todo dia às 9h», «segunda e quinta», «dias 5 e 20». */
function DaRotina({ r, onChange }: { r: Rotina; onChange: (r: Rotina) => void }) {
  const alternar = (lista: number[] | undefined, n: number) =>
    (lista ?? []).includes(n)
      ? (lista ?? []).filter((x) => x !== n)
      : [...(lista ?? []), n].sort((a, b) => a - b);
  const deTempo = r.frequencia === "horas" || r.frequencia === "dias";

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label htmlFor="rotina-frequencia">De quanto em quanto tempo</Label>
        <Select
          value={r.frequencia}
          onValueChange={(v) => {
            const frequencia = v as Rotina["frequencia"];
            onChange({
              frequencia,
              conditions: r.conditions,
              ...(frequencia === "horas" || frequencia === "dias" ? { a_cada: 1 } : {}),
              ...(frequencia === "horas" ? {} : { hora: r.hora ?? "09:00" }),
              ...(frequencia === "semana" ? { dias_semana: [1] } : {}),
              ...(frequencia === "mes" ? { dias_mes: [1] } : {}),
            });
          }}
        >
          <SelectTrigger id="rotina-frequencia">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FREQUENCIAS.map((f) => (
              <SelectItem key={f} value={f}>
                {FREQUENCIAS_DA_ROTINA[f]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap gap-4">
        {deTempo && (
          <div className="min-w-36 flex-1 space-y-2">
            <Label htmlFor="rotina-cada">
              {r.frequencia === "horas" ? "A cada quantas horas" : "A cada quantos dias"}
            </Label>
            <Input
              id="rotina-cada"
              type="number"
              inputMode="numeric"
              min={1}
              max={365}
              value={r.a_cada ? String(r.a_cada) : ""}
              onChange={(e) => {
                const n = Math.min(365, Math.floor(Number(e.target.value)));
                const { a_cada: _antes, desde: _desde, ...resto } = r;
                onChange({
                  ...resto,
                  ...(n > 0 ? { a_cada: n } : {}),
                  // Conta a partir de hoje: «a cada 3 dias» começa no dia em que foi montada.
                  ...(n > 1 && r.frequencia === "dias"
                    ? { desde: format(new Date(), "yyyy-MM-dd") }
                    : {}),
                });
              }}
            />
          </div>
        )}
        {r.frequencia !== "horas" && (
          <div className="min-w-36 flex-1 space-y-2">
            <Label htmlFor="rotina-hora">Hora</Label>
            <Input
              id="rotina-hora"
              type="time"
              value={r.hora ?? ""}
              onChange={(e) => {
                const { hora: _antes, ...resto } = r;
                onChange(e.target.value ? { ...resto, hora: e.target.value.slice(0, 5) } : resto);
              }}
            />
          </div>
        )}
      </div>

      {r.frequencia === "semana" && (
        <Dias
          titulo="Dias da semana"
          opcoes={DIAS_DA_SEMANA.map((rotulo, valor) => ({ valor, rotulo }))}
          marcados={r.dias_semana ?? []}
          onAlternar={(n) => onChange({ ...r, dias_semana: alternar(r.dias_semana, n) })}
          colunas="grid-cols-4 sm:grid-cols-7"
        />
      )}
      {r.frequencia === "mes" && (
        <Dias
          titulo="Dias do mês"
          ajuda="No mês que não tem o dia escolhido, vale o último dia dele."
          opcoes={Array.from({ length: 31 }, (_, i) => ({ valor: i + 1, rotulo: String(i + 1) }))}
          marcados={r.dias_mes ?? []}
          onAlternar={(n) => onChange({ ...r, dias_mes: alternar(r.dias_mes, n) })}
          colunas="grid-cols-7"
        />
      )}

      <Condicoes
        campos={CAMPOS_DA_ROTINA}
        condicoes={r.conditions}
        semCondicao="Sem condição: vale para todos os leads em aberto."
        onChange={(conditions) => onChange({ ...r, conditions })}
      />
    </div>
  );
}

function Dias({
  titulo,
  ajuda,
  opcoes,
  marcados,
  onAlternar,
  colunas,
}: {
  titulo: string;
  ajuda?: string;
  opcoes: Array<{ valor: number; rotulo: string }>;
  marcados: readonly number[];
  onAlternar: (valor: number) => void;
  colunas: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{titulo}</legend>
      <div className={cn("grid gap-1.5", colunas)}>
        {opcoes.map((o) => (
          <button
            key={o.valor}
            type="button"
            aria-pressed={marcados.includes(o.valor)}
            onClick={() => onAlternar(o.valor)}
            className={cn(
              "h-11 rounded-lg border text-sm font-medium transition-colors",
              marcados.includes(o.valor)
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border hover:border-primary",
            )}
          >
            {o.rotulo}
          </button>
        ))}
      </div>
      {ajuda && <p className="text-sm text-muted-foreground">{ajuda}</p>}
    </fieldset>
  );
}

function Condicoes({
  campos,
  condicoes,
  semCondicao,
  onChange,
}: {
  campos: readonly CampoDoGatilho[];
  condicoes: Condicao[];
  semCondicao: string;
  onChange: (c: Condicao[]) => void;
}) {
  const { etapas, carregando } = useEtapasDoFluxo();
  const mudar = (i: number, patch: Partial<Condicao>) =>
    onChange(condicoes.map((c, j) => (j === i ? { ...c, ...patch } : c)));

  return (
    <div className="space-y-3">
      <div>
        <p className="font-medium">Só se</p>
        <p className="text-sm text-muted-foreground">
          {condicoes.length === 0 ? semCondicao : "Todas as condições precisam valer."}
        </p>
      </div>
      {condicoes.map((c, i) => {
        const campo = campos.find((x) => x.value === c.field);
        const operadores = (
          campo?.kind === "stage" ? ["eq", "neq"] : ["eq", "neq", "contains"]
        ) as Condicao["op"][];
        return (
          <div key={i} className="space-y-2 rounded-xl border border-border p-3">
            <div className="flex items-center gap-2">
              <Select
                value={c.field}
                onValueChange={(v) =>
                  // Outro campo, outro valor: uma tag não é uma etapa.
                  mudar(i, {
                    field: v,
                    op: campos.find((x) => x.value === v)?.op ?? "eq",
                    value: "",
                    values: undefined,
                  })
                }
              >
                <SelectTrigger className="min-w-0 flex-1" aria-label="Campo">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {campos.map((x) => (
                    <SelectItem key={x.value} value={x.value}>
                      {x.label}
                    </SelectItem>
                  ))}
                  {!campo && <SelectItem value={c.field}>{c.field}</SelectItem>}
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Remover condição"
                onClick={() => onChange(condicoes.filter((_, j) => j !== i))}
              >
                <Trash size={16} aria-hidden />
              </Button>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select value={c.op} onValueChange={(v) => mudar(i, { op: v as Condicao["op"] })}>
                <SelectTrigger className="sm:w-36" aria-label="Comparação">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {operadores.map((o) => (
                    <SelectItem key={o} value={o}>
                      {o === "contains" && campo?.lista ? "tem a tag" : OPERADORES_DAS_CONDICOES[o]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {campo?.kind === "stage" ? (
                <Select value={c.value} onValueChange={(v) => mudar(i, { value: v })}>
                  <SelectTrigger className="min-w-0 flex-1" aria-label="Etapa">
                    <SelectValue placeholder={carregando ? "Carregando…" : "Escolha a etapa"} />
                  </SelectTrigger>
                  <SelectContent>
                    {etapasPorFunil(etapas).map((f) => (
                      <SelectGroup key={f.id}>
                        <SelectLabel>{f.nome}</SelectLabel>
                        {f.etapas.map((e) => (
                          <SelectItem key={e.stageId} value={e.stageId}>
                            {e.stageName} · {e.pipelineName}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    ))}
                  </SelectContent>
                </Select>
              ) : campo?.lista ? null : (
                <Input
                  className="min-w-0 flex-1"
                  value={c.value}
                  aria-label="Valor"
                  placeholder="valor"
                  onChange={(e) => mudar(i, { value: e.target.value })}
                />
              )}
            </div>
            {campo?.lista && (
              <CampoDeTags
                id={`condicao-tags-${i}`}
                rotulo={c.op === "neq" ? "Nenhuma destas tags" : "Tags"}
                ajuda={
                  (c.values?.length ?? 0) > 1 && c.op !== "neq"
                    ? "Vale quando for qualquer uma delas."
                    : undefined
                }
                doSistema
                escolhidas={c.values ?? (c.value ? [c.value] : [])}
                onChange={(tags) =>
                  mudar(i, { value: tags[0] ?? "", values: tags.length > 1 ? tags : undefined })
                }
              />
            )}
          </div>
        );
      })}
      {campos.length > 0 && condicoes.length < 10 && (
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            onChange([...condicoes, { field: campos[0]!.value, op: campos[0]!.op, value: "" }])
          }
        >
          <Plus size={16} aria-hidden className="mr-1" />
          Adicionar condição
        </Button>
      )}
    </div>
  );
}

// ─── gatilhos da conversa ────────────────────────────────────────────────────

function DaConversa({ config, onChange }: Props) {
  const { etapas } = useEtapasDoFluxo();
  const kind = String(config.kind ?? "");
  const params = (config.params ?? {}) as Config;
  const mudar = (patch: Config) => {
    const novos = { ...params, ...patch };
    for (const k of Object.keys(novos)) if (novos[k] === undefined) delete novos[k];
    onChange({ ...config, params: novos });
  };
  const minutos = typeof params.threshold_minutes === "number" ? params.threshold_minutes : 60;
  const teto = typeof params.max_silence_minutes === "number" ? params.max_silence_minutes : null;
  const pausa =
    typeof params.reentry_pause_minutes === "number" ? params.reentry_pause_minutes : null;

  return (
    <div className="space-y-5">
      {kind === "silence" && (
        <>
          <CampoDeTempo
            id="silencio-minimo"
            rotulo="Depois de quanto tempo sem resposta"
            minutos={minutos}
            onChange={(v) => mudar({ threshold_minutes: v })}
            ajuda="De 5 minutos a 7 dias, contando da última mensagem do cliente."
          />
          <Opcional
            id="silencio-teto"
            titulo="Só silêncios recentes"
            texto="Sem isto, ao ligar a automação ela pega também conversas paradas há muito tempo."
            ligado={teto !== null}
            onLigar={(l) =>
              mudar({ max_silence_minutes: l ? Math.min(minutos * 2, 10_080) : undefined })
            }
          >
            <CampoDeTempo
              id="silencio-maximo"
              rotulo="No máximo há"
              minutos={teto ?? 0}
              onChange={(v) => mudar({ max_silence_minutes: v })}
            />
          </Opcional>
          <Opcional
            id="silencio-pausa"
            titulo="Não repetir para a mesma pessoa"
            texto="Depois que a automação termina, espera um tempo antes de poder recomeçar com ela."
            ligado={pausa !== null && pausa > 0}
            onLigar={(l) =>
              mudar({
                reentry_pause_minutes: l ? 10_080 : undefined,
                reentry_pause_basis: undefined,
              })
            }
          >
            <CampoDeTempo
              id="silencio-pausa-tempo"
              rotulo="Esperar"
              minutos={pausa ?? 0}
              onChange={(v) => mudar({ reentry_pause_minutes: v })}
            />
          </Opcional>
        </>
      )}
      {kind === "inbound_after_silence" && (
        <CampoDeTempo
          id="retorno-minimo"
          rotulo="Sumido há pelo menos"
          minutos={minutos}
          onChange={(v) => mudar({ threshold_minutes: v })}
          ajuda="De 1 hora a 90 dias."
        />
      )}
      {(kind === "silence" || kind === "inbound_after_silence") && (
        <CampoDeTags
          id="gatilho-tags"
          rotulo="Só quem tem uma destas tags (opcional)"
          doSistema
          escolhidas={Array.isArray(params.segments) ? (params.segments as string[]) : []}
          onChange={(tags) => mudar({ segments: tags.length > 0 ? tags : undefined })}
        />
      )}
      {kind === "case_opened" && (
        <Explicacao>
          Começa quando o agente de IA avisa que precisa de uma pessoa para continuar.
        </Explicacao>
      )}
      {kind === "webhook" && (
        <Explicacao>
          Não começa sozinha. Em outra automação, use o passo «Iniciar outra automação» e escolha
          esta.
        </Explicacao>
      )}
      {kind === "stage_change" && (
        <Explicacao>
          Começa quando o lead entra em «
          {etapas.find((e) => e.stageId === params.stage_id)?.stageName ?? "uma etapa do funil"}».
          Para mudar a etapa, troque o gatilho por «Lead mudou de etapa».
        </Explicacao>
      )}
      {kind === "lead_created" && <Explicacao>Começa quando um lead novo entra.</Explicacao>}
      {kind === "appointment_no_show" && (
        <Explicacao>Começa quando a equipe marca que a pessoa faltou.</Explicacao>
      )}
      {kind !== "webhook" && (
        <Opcional
          id="parar-na-resposta"
          titulo="Parar quando o cliente responder"
          texto="A automação termina assim que ele escrever, para ninguém insistir com quem já voltou."
          ligado={config.cancel_on_reply === true}
          onLigar={(l) => {
            const { cancel_on_reply: _antes, ...resto } = config;
            onChange(l ? { ...resto, cancel_on_reply: true } : resto);
          }}
        />
      )}
    </div>
  );
}

function Explicacao({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl bg-info-bg p-3 text-sm text-info-fg">{children}</p>;
}

export function Opcional({
  id,
  titulo,
  texto,
  ligado,
  onLigar,
  children,
}: {
  id: string;
  titulo: string;
  texto: string;
  ligado: boolean;
  onLigar: (ligado: boolean) => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="space-y-3 rounded-xl border border-border p-3">
      <div className="flex items-start justify-between gap-3">
        <label htmlFor={id} className="min-w-0 cursor-pointer">
          <span className="block font-medium">{titulo}</span>
          <span className="block text-sm text-muted-foreground">{texto}</span>
        </label>
        <Switch id={id} checked={ligado} onCheckedChange={onLigar} />
      </div>
      {ligado && children}
    </div>
  );
}
