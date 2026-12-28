"use client";

import { useQuery } from "@tanstack/react-query";

import { CampoDeTags } from "@/components/automacoes/CampoDeTags";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiClient } from "@/lib/api/client";
import { MAX_DIAS, type Filtro } from "@/lib/listas/filtro";

/** Os critérios de cliente: usados na lista automática e nos gatilhos «sumido» e «de uma lista». */
export function CamposDoFiltro({
  id,
  filtro,
  onChange,
  semSumido = false,
}: {
  id: string;
  filtro: Filtro;
  onChange: (f: Filtro) => void;
  /** O gatilho «Cliente sumido» já pergunta o tempo em cima. */
  semSumido?: boolean;
}) {
  const mudar = (patch: Partial<Filtro>) => onChange({ ...filtro, ...patch });
  const campanhas = useQuery({
    queryKey: ["demand-campaigns", "nomes"],
    queryFn: async () =>
      (
        await apiClient.get<{ data: { campanhas: Array<{ id: string; name: string }> } }>(
          "/api/v1/demand-campaigns",
        )
      ).data.campanhas,
    staleTime: 60_000,
  });

  return (
    <div className="space-y-4">
      <Escolha
        id={`${id}-campanha`}
        rotulo="Campanha"
        valor={filtro.campanha_id ?? "todas"}
        onChange={(v) =>
          mudar(v === "todas" ? { campanha_id: null, abordagem: "qualquer" } : { campanha_id: v })
        }
        opcoes={[
          ["todas", "Todos os clientes"],
          ...(campanhas.data ?? []).map((c) => [c.id, `Leads de: ${c.name}`] as const),
        ]}
      />
      {filtro.campanha_id && (
        <Escolha
          id={`${id}-abordagem`}
          rotulo="Situação da abordagem"
          valor={filtro.abordagem}
          onChange={(v) => mudar({ abordagem: v as Filtro["abordagem"] })}
          opcoes={[
            ["qualquer", "Todos"],
            ["nao_abordado", "Ainda não abordados"],
            ["sem_resposta", "Abordados que não responderam"],
            ["respondeu", "Quem respondeu"],
          ]}
        />
      )}
      <Escolha
        id={`${id}-compra`}
        rotulo="Compra"
        valor={filtro.compra}
        onChange={(compra) => mudar({ compra: compra as Filtro["compra"] })}
        opcoes={[
          ["qualquer", "Tanto faz"],
          ["ja_comprou", "Já comprou"],
          ["nunca_comprou", "Nunca comprou"],
        ]}
      />
      <Dias
        id={`${id}-comprou`}
        rotulo="Só quem comprou nos últimos (dias)"
        valor={filtro.comprou_ate_dias}
        onChange={(v) => mudar({ comprou_ate_dias: v })}
      />
      <Dias
        id={`${id}-sem-compra`}
        rotulo="Não incluir quem comprou nos últimos (dias)"
        valor={filtro.sem_compra_ha_dias}
        onChange={(v) => mudar({ sem_compra_ha_dias: v })}
      />
      {!semSumido && (
        <Dias
          id={`${id}-sumido`}
          rotulo="Sumido há pelo menos (dias)"
          ajuda="Sem mensagem dele, visita nem compra nesse tempo."
          valor={filtro.sumido_ha_dias}
          onChange={(v) => mudar({ sumido_ha_dias: v })}
        />
      )}
      <Dias
        id={`${id}-atraso`}
        rotulo="Parcela atrasada há pelo menos (dias)"
        ajuda="Use 1 para qualquer parcela vencida."
        valor={filtro.parcela_atrasada_ha_dias}
        onChange={(v) => mudar({ parcela_atrasada_ha_dias: v })}
      />
      <Escolha
        id={`${id}-agenda`}
        rotulo="Horário na agenda"
        valor={filtro.agendamento}
        onChange={(v) => mudar({ agendamento: v as Filtro["agendamento"] })}
        opcoes={[
          ["qualquer", "Tanto faz"],
          ["sem_marcado", "Só quem NÃO tem horário marcado"],
          ["com_marcado", "Só quem tem horário marcado"],
        ]}
      />
      <CampoDeTags
        id={`${id}-com-tag`}
        rotulo="Com uma destas tags"
        doSistema
        escolhidas={filtro.com_alguma_tag}
        onChange={(com_alguma_tag) => mudar({ com_alguma_tag })}
      />
      <CampoDeTags
        id={`${id}-sem-tag`}
        rotulo="Sem nenhuma destas tags"
        doSistema
        escolhidas={filtro.sem_tags}
        onChange={(sem_tags) => mudar({ sem_tags })}
      />
    </div>
  );
}

function Escolha({
  id,
  rotulo,
  valor,
  opcoes,
  onChange,
}: {
  id: string;
  rotulo: string;
  valor: string;
  opcoes: ReadonlyArray<readonly [string, string]>;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <Select value={valor} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-11 w-full text-base">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {opcoes.map(([v, t]) => (
            <SelectItem key={v} value={v}>
              {t}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Número de dias; vazio = o critério não vale. */
export function Dias({
  id,
  rotulo,
  ajuda,
  valor,
  onChange,
}: {
  id: string;
  rotulo: string;
  ajuda?: string;
  valor: number | null;
  onChange: (v: number | null) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_DIAS}
        placeholder="Não usar"
        className="h-11 text-base"
        value={valor ?? ""}
        onChange={(e) => {
          const n = Math.floor(Number(e.target.value));
          onChange(n > 0 ? Math.min(n, MAX_DIAS) : null);
        }}
      />
      {ajuda && <p className="text-sm text-muted-foreground">{ajuda}</p>}
    </div>
  );
}
