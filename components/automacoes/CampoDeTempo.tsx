"use client";

import { useState } from "react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const UNIDADES = [
  { id: "min", rotulo: "minutos", minutos: 1 },
  { id: "h", rotulo: "horas", minutos: 60 },
  { id: "d", rotulo: "dias", minutos: 1440 },
] as const;
type Unidade = (typeof UNIDADES)[number]["id"];

const minutosDe = (u: Unidade) => UNIDADES.find((x) => x.id === u)!.minutos;

function maiorUnidade(minutos: number): Unidade {
  if (minutos > 0 && minutos % 1440 === 0) return "d";
  if (minutos > 0 && minutos % 60 === 0) return "h";
  return "min";
}

/** Um tempo em número + unidade. Quem guarda, guarda minutos; quem lê, lê «2 dias». */
export function CampoDeTempo({
  id,
  rotulo,
  minutos,
  onChange,
  ajuda,
}: {
  id: string;
  rotulo: string;
  minutos: number;
  onChange: (minutos: number) => void;
  ajuda?: string;
}) {
  const [unidade, setUnidade] = useState<Unidade>(() => maiorUnidade(minutos));
  const [valor, setValor] = useState(() => String(minutos / minutosDe(maiorUnidade(minutos))));

  const mudar = (v: string, u: Unidade) => {
    setValor(v);
    setUnidade(u);
    onChange(Math.round(Number(v) * minutosDe(u)));
  };

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{rotulo}</Label>
      <div className="flex gap-2">
        <Input
          id={id}
          type="number"
          inputMode="numeric"
          min={1}
          value={valor}
          className="flex-1"
          onChange={(e) => mudar(e.target.value, unidade)}
        />
        <Select value={unidade} onValueChange={(u) => mudar(valor, u as Unidade)}>
          <SelectTrigger className="w-36" aria-label="Unidade de tempo">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {UNIDADES.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.rotulo}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {ajuda && <p className="text-sm text-muted-foreground">{ajuda}</p>}
    </div>
  );
}
