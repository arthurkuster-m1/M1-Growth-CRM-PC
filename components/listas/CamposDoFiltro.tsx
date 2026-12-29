"use client";

import { useQuery } from "@tanstack/react-query";

import { ConstrutorDeRegras, GRUPO_VAZIO } from "@/components/listas/ConstrutorDeRegras";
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
import { MAX_DIAS, paraRegras, type Filtro } from "@/lib/listas/filtro";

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
  // Filtros antigos abrem já como regras.
  const atual = paraRegras(filtro, semSumido);
  const mudar = (patch: Partial<Filtro>) => onChange({ ...atual, ...patch });
  const campanhas = useQuery({
    queryKey: ["demand-campaigns", "nomes"],
    enabled: !!atual.campanha_id,
    queryFn: async () =>
      (
        await apiClient.get<{ data: { campanhas: Array<{ id: string; name: string }> } }>(
          "/api/v1/demand-campaigns",
        )
      ).data.campanhas,
    staleTime: 60_000,
  });

  return (
    <div className="space-y-3">
      {atual.campanha_id && (
        <div className="grid gap-3 rounded-xl border border-border p-2 sm:grid-cols-2">
          <Escolha
            id={`${id}-campanha`}
            rotulo="Só os leads da campanha"
            valor={atual.campanha_id}
            onChange={(v) =>
              mudar(
                v === "todas" ? { campanha_id: null, abordagem: "qualquer" } : { campanha_id: v },
              )
            }
            opcoes={[
              ["todas", "Todos os clientes"],
              ...(campanhas.data ?? []).map((c) => [c.id, c.name] as const),
            ]}
          />
          <Escolha
            id={`${id}-abordagem`}
            rotulo="Situação da abordagem"
            valor={atual.abordagem}
            onChange={(v) => mudar({ abordagem: v as Filtro["abordagem"] })}
            opcoes={[
              ["qualquer", "Todos"],
              ["nao_abordado", "Ainda não abordados"],
              ["sem_resposta", "Abordados que não responderam"],
              ["respondeu", "Quem respondeu"],
            ]}
          />
        </div>
      )}
      <ConstrutorDeRegras
        grupo={atual.regras ?? GRUPO_VAZIO}
        onChange={(regras) => mudar({ regras })}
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
